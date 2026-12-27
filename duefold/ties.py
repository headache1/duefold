"""Score a locked, within-rate experiment. Counts include all ties, not a sample."""
import argparse
import json
from collections import Counter, defaultdict
from datetime import timedelta
from math import ceil, comb
from pathlib import Path

import numpy as np

from .cohorts import SNAP_DATE, TEST, THRESHOLD, cohort, known, load
from .evaluate import write
from .lock import CLOSE, digest, eligible, match
from .model import SEED, tie
from .prepare import ROOT, SNAPSHOT

PIN = "5e377773ca2eecd95efcdcbcde117ecccd468fcc0956dd763eb9d62088a348de"
METHODS = ("pair", "last", "model", "logit", "mean", "trend")
REPS = 2000


def outcome(records, days, used):
    end = CLOSE + timedelta(days=days)
    assert end <= SNAP_DATE
    candidates = [r for r in known(records, end) if 1 <= (r.start - CLOSE).days <= 200]
    first = min(candidates, key=lambda r: (r.start, r.end), default=None)
    if not first:
        return None, "missing"
    if not first.valid():
        return None, "invalid"
    if first.report in used or (first.id, first.end) in used:
        return None, "reused"
    return first, "observed"


def counts(y):
    pos, neg = y.count(1), y.count(0)
    return Counter(pairs=comb(len(y), 2), unknown=comb(len(y), 2)-comb(pos+neg, 2),
                   both=comb(pos, 2), neither=comb(neg, 2), informative=pos*neg)


def wins(scores, labels, weights):
    """Weighted concordant pairs, using prefix counts for the negative class."""
    neg = np.flatnonzero(labels == 0)
    neg = neg[np.argsort(scores[neg])]
    pos = np.flatnonzero(labels == 1)
    lower = np.searchsorted(scores[neg], scores[pos], side="left")
    upper = np.searchsorted(scores[neg], scores[pos], side="right")
    prefix = np.pad(np.cumsum(weights[:, neg], axis=1), ((0, 0), (1, 0)))
    return ((prefix[:, lower] + prefix[:, upper]) * weights[:, pos]).sum(axis=1) / 2


def pct(a, b):
    return round(100 * a / b, 3) if b else None


def interval(arr):
    return np.percentile(arr, [2.5, 97.5]).round(3).tolist()


def compare(groups, y, reps=0):
    rng = np.random.default_rng(SEED)
    total = Counter()
    numer = {m: np.zeros(reps+1) for m in METHODS}
    denom = np.zeros(reps+1)
    by_rate, direction = {}, Counter()
    for rate, rows in sorted(groups.items()):
        events = [y[r["id"]] for r in rows]
        stat = counts(events)
        total.update(stat)
        labels = np.asarray([-1 if e is None else e for e in events])
        weights = np.ones((reps+1, len(rows)), dtype=np.int32)
        if reps:
            weights[1:] = rng.multinomial(len(rows), np.full(len(rows), 1/len(rows)), size=reps)
        denom += weights[:, labels == 1].sum(axis=1) * weights[:, labels == 0].sum(axis=1)
        rates = {}
        for method in METHODS:
            scores = np.array([r["scores"][method] for r in rows])
            n = wins(scores, labels, weights)
            numer[method] += n
            rates[method] = n[0].item()
        by_rate[str(rate)] = dict(n=len(rows), counts=stat, wins=rates)
        # Improving company and worsening company report the same latest figure.
        down, up = [Counter(event for r, event in zip(rows, events, strict=True)
                            if sign*(r["scores"]["trend"] - rate) > 0) for sign in (-1, 1)]
        direction.update(improving_only=down[1]*up[0], worsening_only=down[0]*up[1],
                         both=down[1]*up[1], neither=down[0]*up[0],
                         unknown=sum(down.values())*sum(up.values()) -
                         (down[0]+down[1])*(up[0]+up[1]))
    assert total["informative"] == denom[0] and np.all(denom > 0)
    rates = {m: numer[m] * 100 / denom for m in METHODS}
    out = {"counts": total, "by_rate": by_rate, "direction": direction,
           "wins": {m: float(numer[m][0]) for m in METHODS},
           "percent": {m: round(float(v[0]), 3) for m, v in rates.items()}}
    if reps:
        out["interval"] = interval(rates["pair"][1:])
        out["delta_pp"] = {m: {"estimate": round(float(rates["pair"][0]-rates[m][0]), 3),
                                "interval": interval(rates["pair"][1:] - rates[m][1:])}
                           for m in ("logit", "mean", "model")}
    return out


def shortlist(rows, y, percent):
    k = ceil(len(rows) * percent / 100)
    def order(m):
        return sorted(rows, key=lambda r: (-r["scores"][m], tie(r["id"])))
    latest = order("last")
    boundary = latest[k-1]["late"]
    above = [r for r in rows if r["late"] > boundary]
    tied = [r for r in rows if r["late"] == boundary]
    slots = k-len(above)
    def selected(rs):
        return {r["id"] for r in rs}
    def tally(ids):
        c = Counter(y[i] for i in ids)
        return {"hits": c[1], "unknown": c[None], "below": c[0]}
    base = selected(latest[:k])
    groups = {m: selected(order(m)[:k]) for m in METHODS if m != "pair"}
    groups["pair"] = selected(sorted(rows, key=lambda r: (-r["late"], -r["scores"]["pair"],
                                                          tie(r["id"])))[:k])
    assert all(len(ids) == k for ids in groups.values())
    plus, minus = groups["pair"]-base, base-groups["pair"]
    delta = tally(plus)["hits"]-tally(minus)["hits"]
    fixed = tally(selected(above))
    at_line = tally(selected(tied))
    return {"reviews": k, "boundary": boundary, "tied": len(tied), "slots": slots,
            "tie_hits": at_line["hits"], "swaps": len(plus), "added": tally(plus), "removed": tally(minus),
            "random_tie_hits": round(fixed["hits"] + slots * at_line["hits"]/len(tied), 3),
            "methods": {m: tally(ids) for m, ids in groups.items()},
            "unknown_bounds": [delta-tally(minus)["unknown"], delta+tally(plus)["unknown"]]}


def score(folder):
    path = folder / "locked.json"
    if digest(path) != PIN:
        raise ValueError("The frozen predictions changed. Check the environment and input.")
    lock = json.loads(path.read_text(encoding="ascii"))
    assert all(digest(ROOT/k) == v for k, v in lock["files"].items())
    assert lock["snapshot"] == digest(SNAPSHOT)
    rows = lock["rows"]
    pop = load()
    cases = eligible(pop)
    assert [(c.id, [p.report for p in c.trail]) for c in cases] == [(r["id"], r["trail"]) for r in rows]
    assert [list(x) for x in match(rows)] == lock["deck"]
    used = set()
    for d in TEST:
        for c in cohort(pop, d)[0]:
            if c.outcome:
                used.update([c.outcome.report, (c.id, c.outcome.end)])
    groups = defaultdict(list)
    for r in rows:
        groups[r["late"]].append(r)
    def resolved(days):
        return {c.id: outcome(pop[c.id], days, used) for c in cases}
    def labels(reports):
        return {k: None if f is None else int(f.late >= THRESHOLD) for k, (f, _) in reports.items()}
    reports = resolved(350)
    y = labels(reports)
    main = compare(groups, y, REPS)
    bands = [v["wins"]["pair"]/v["counts"]["informative"] for v in main["by_rate"].values()
             if v["counts"]["informative"]]
    early = labels(resolved(330))
    result = {"lock": PIN, "as_of": str(CLOSE), "n": len(rows), "train_pairs": lock["training_pairs"],
              "events": sum(e == 1 for e in y.values()), "status": Counter(s for _, s in reports.values()),
              "primary": main, "sensitivity": {"equal_bands": round(100*sum(bands)/len(bands), 3),
              "low": compare({k:v for k,v in groups.items() if k < 15}, y)["percent"],
              "high": compare({k:v for k,v in groups.items() if k >= 15}, y)["percent"],
              "day330": compare(groups, early)["percent"], "tracked330": len(rows)-list(early.values()).count(None)},
              "queue": {str(p): shortlist(rows, y, p) for p in (5, 10, 20)}}
    write(folder / "ties.json", result)
    cards = {}
    for c, row in zip(cases, rows, strict=True):
        o, status = reports[c.id]
        cards[c.id] = {"name": c.trail[-1].name, "history": [
            {"end":str(p.end), "filed":str(p.filed), "late":p.late, "days":p.days, "report":p.report}
            for p in c.trail], "outcome": None if o is None else
            {"start":str(o.start), "end":str(o.end), "filed":str(o.filed), "late":o.late, "report":o.report},
            "status":status, "value":row["scores"]["pair"]}
    target = ROOT / "web" if folder == ROOT / "results" else folder
    payload = json.dumps(dict(result=result, cards=cards, deck=lock["deck"]),
                         ensure_ascii=True, separators=(",", ":")).replace("<", r"\u003c")
    (target / "ties.js").write_text("window.DUEFOLD_TIES=" + payload + ";\n", encoding="ascii", newline="\n")
    print(json.dumps({**result, "primary": {k:v for k,v in main.items() if k != "by_rate"}}, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT / "results")
    score(parser.parse_args().output)
