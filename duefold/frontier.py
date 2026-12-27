"""Exact finite-list audit and a separate historical interaction ablation."""
import argparse
import json
from collections import defaultdict
from datetime import date
from math import ceil
from pathlib import Path

import numpy as np
from scipy.stats import hypergeom
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

from .cohorts import CUTS, WINDOW, Case, cohort, followup, history, load
from .diagnostics import read_js
from .evaluate import write
from .lock import digest, training_pairs, vector
from .model import SEED, tie
from .prepare import ROOT
from .ties import METHODS, PIN, REPS, interval, pct, wins

DATES = (date(2023, 6, 30), date(2023, 12, 31))


def distribution(m, hits):
    """Each row describes a draw of 1..m slots, without replacement."""
    slots = np.arange(1, m + 1)
    lo, hi = hypergeom.ppf(np.array([[.025], [.975]]), m, hits, slots).astype(int)
    return np.stack([np.maximum(0, slots + hits - m), lo, hi, np.minimum(hits, slots)], axis=1).tolist()


def frontier(rows, labels, methods=METHODS):
    by_rate = defaultdict(list)
    for row in rows:
        by_rate[row["late"]].append(row)
    bands, total, known, missing = [], 0, 0, 0
    for rate, group in sorted(by_rate.items(), reverse=True):
        group.sort(key=lambda r: tie(r["id"]))
        ids = [r["id"] for r in group]
        events = [labels[key] for key in ids]
        h, u = events.count(1), events.count(None)
        orders = {m: sorted(range(len(ids)), key=lambda i: -group[i]["scores"][m]) for m in methods}
        bands.append(dict(rate=rate, above=total, found=known, missing=missing, hits=h, unknown=u,
                          ids=ids, orders=orders, ranges=distribution(len(ids), h)))
        total += len(ids)
        known += h
        missing += u
    return bands


def audit_at(band, k, labels):
    """Compare selections with identical higher-priority firms and identical costs."""
    s = k - band["above"]
    ids = band["ids"]
    assert 0 < s <= len(ids)
    base = set(ids[:s])
    def count(keys, event):
        return sum(labels[i] == event for i in keys)
    methods = {}
    for m, order in band["orders"].items():
        chosen = {ids[i] for i in order[:s]}
        added, dropped = chosen - base, base - chosen
        h, u = count(chosen, 1), count(chosen, None)
        delta = count(added, 1) - count(dropped, 1)
        excluded_neg = len(ids) - band["hits"] - band["unknown"] - (s - h - u)
        methods[m] = dict(hits=band["found"]+h, unknown=band["missing"]+u, swaps=len(added),
                          added=count(added, 1), removed=count(dropped, 1),
                          bounds=[delta-count(dropped, None), delta+count(added, None)],
                          across=h*excluded_neg + (band["hits"]-h)*(s-h-u))
    return dict(k=k, rate=band["rate"], slots=s, tied=len(ids), methods=methods,
                expected=round(band["found"] + s*band["hits"]/len(ids), 6),
                limits=[x+band["found"] for x in band["ranges"][s-1]])


def capacities(bands, labels):
    tally = {m: dict(ahead=0, equal=0, behind=0) for m in METHODS}
    for b in bands:
        seq = np.array([labels[key] == 1 for key in b["ids"]], dtype=int)
        baseline = np.cumsum(seq)
        for m, order in b["orders"].items():
            diff = np.cumsum(seq[order]) - baseline
            tally[m]["ahead"] += int(sum(diff > 0))
            tally[m]["equal"] += int(sum(diff == 0))
            tally[m]["behind"] += int(sum(diff < 0))
    return tally


def interaction(x, rate):
    return np.hstack((x, x * ((np.asarray(rate)[:, None]-12) / 12)))


def historical_scores(train, cases, when):
    """No evaluation outcomes are passed in. The two fits see the same contrasts."""
    assert all(d+WINDOW <= when for d in train)
    assert all(c.outcome is None and c.trail[-1].filed <= when for c in cases)
    rng = np.random.default_rng(SEED)
    raw = {d: np.array([vector(c.trail, d) for c in rows]) for d, rows in train.items()}
    scaler = StandardScaler().fit(np.vstack([raw[d][[c.event is not None for c in train[d]]] for d in train]))
    diffs, rates = [], []
    for d, rows in train.items():
        z = scaler.transform(raw[d])
        for i, j in training_pairs(rows, rng):
            diffs.append(z[i] - z[j])
            rates.append(rows[i].trail[-1].late)
    matrix = np.array(diffs)
    z = scaler.transform([vector(c.trail, when) for c in cases])
    latest = [c.trail[-1].late for c in cases]
    def fit(x, test):
        clf = LogisticRegression(C=.01, fit_intercept=False, max_iter=1000)
        clf.fit(np.vstack((x, -x)), np.repeat([1, 0], len(x)))
        assert clf.n_iter_.max() < clf.max_iter
        return clf.decision_function(test)
    scores = dict(pair=fit(matrix, z), varying=fit(interaction(matrix, rates), interaction(z, latest)))
    return [dict(id=c.id, late=latest[i], scores=dict(last=latest[i], **{
        m: round(float(a[i]), 12) for m, a in scores.items()})) for i, c in enumerate(cases)], len(matrix)


def paired(rows, labels, boundary):
    """Resample companies once per rate and use the same multiplicities in both fits."""
    rng = np.random.default_rng(SEED)
    totals = {kind: np.zeros((3, REPS+1)) for kind in ("all", "high", "boundary")}
    for rate in sorted({r["late"] for r in rows}):
        group = [r for r in rows if r["late"] == rate]
        y = np.array([labels[r["id"]] for r in group])
        w = np.ones((REPS+1, len(y)), dtype=np.int32)
        w[1:] = rng.multinomial(len(y), np.full(len(y), 1/len(y)), size=REPS)
        counts = w[:, y == 1].sum(axis=1) * w[:, y == 0].sum(axis=1)
        stats = np.stack([counts] + [wins(np.array([r["scores"][m] for r in group]), y, w)
                                     for m in ("pair", "varying")])
        totals["all"] += stats
        if rate >= 15:
            totals["high"] += stats
        if rate == boundary:
            totals["boundary"] += stats
    results = {}
    for key, (n, a, b) in totals.items():
        assert n[0] > 0
        keep = (n > 0)
        keep[0] = False
        results[key] = dict(n=int(n[0]), pair=pct(a[0], n[0]), varying=pct(b[0], n[0]),
                            delta_pp=pct(b[0]-a[0], n[0]), valid=int(keep.sum()),
                            interval=interval(100*(b[keep]-a[keep])/n[keep]))
    return results


def ablation(pop, when):
    assert when in DATES
    visible = {i: [r for r in rs if r.filed <= when and r.end <= when] for i, rs in pop.items()}
    train = {d: cohort(visible, d)[0] for d in CUTS if d + WINDOW <= when}
    cases = [Case(i, trail, None) for i, rs in sorted(visible.items()) if (trail := history(rs, when)[0])]
    rows, pairs = historical_scores(train, cases, when)
    labels = {c.id: Case(c.id, c.trail, followup(pop[c.id], when)).event for c in cases}
    k = ceil(len(cases)/10)
    bands = frontier(rows, labels, ("last", "pair", "varying"))
    cut = audit_at(next(b for b in bands if b["above"] < k <= b["above"] + len(b["ids"])), k, labels)
    return dict(train_through=str(max(train)), contrasts=pairs, n=len(rows), unknown=list(labels.values()).count(None),
                cut=cut, comparisons=paired(rows, labels, cut["rate"]))


def run(folder):
    dest = ROOT / "web" if folder == ROOT / "results" else folder
    assert digest(folder / "locked.json") == PIN
    rows = json.loads((folder/"locked.json").read_text(encoding="ascii"))["rows"]
    data = read_js(dest / "ties.js")
    labels = {k: int(v["outcome"]["late"] >= 25) if v["outcome"] else None for k, v in data["cards"].items()}
    assert set(labels) == {r["id"] for r in rows}
    bands = frontier(rows, labels)
    cuts = {}
    for share, q in data["result"]["queue"].items():
        b = next(b for b in bands if b["rate"] == q["boundary"])
        out = audit_at(b, q["reviews"], labels)
        for m in ("last", "pair"):
            assert all(out["methods"][m][f] == q["methods"][m][f] for f in ("hits", "unknown"))
        assert out["methods"]["pair"]["bounds"] == q["unknown_bounds"]
        cuts[share] = out
    pop = load()
    with threadpool_limits(limits=1):
        historical = {str(d): ablation(pop, d) for d in DATES}
    result = dict(presets=cuts, capacities=capacities(bands, labels), historical=historical, lock=PIN)
    write(folder / "frontier.json", result)
    payload = json.dumps(dict(**result, bands=bands), separators=(",", ":"))
    (dest/"frontier.js").write_text("window.DUEFOLD_FRONTIER="+payload+";\n", encoding="ascii", newline="\n")
    print("Controlled audit complete.", cuts["10"]["limits"], "budgets", len(rows))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT / "results")
    run(parser.parse_args().output)
