"""Make the December decision file without exposing its outcomes to the ranker."""
import argparse
import hashlib
import json
from collections import defaultdict
from datetime import date
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

from .cohorts import Case, CUTS, TEST, THRESHOLD, WINDOW, cohort, history, load
from .model import SEED, build, features, fit, predict, references, tie
from .prepare import ROOT, SNAPSHOT

CLOSE = date(2025, 12, 31)
TRAIN = [d for d in CUTS if d + WINDOW <= TEST[0]]
LOCK_FILES = ("TIES.md", "duefold/lock.py", "duefold/model.py", "duefold/cohorts.py")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def vector(trail, when):
    prev = [r.late for r in trail[:-1]]
    return [*features(trail, when).values(), np.mean(prev),
            sum(x >= THRESHOLD for x in prev) / len(prev), len(prev),
            trail[-1].late - trail[-3].late if len(prev) >= 2 else 0]


def training_pairs(cases, rng):
    # One date at a time. Do not compare firms with different latest percentages.
    groups = defaultdict(lambda: ([], []))
    for i, c in enumerate(cases):
        if c.event is not None:
            groups[c.trail[-1].late][c.event].append(i)
    for rate in sorted(groups):
        controls, events = groups[rate]
        for i in events:
            for j in rng.choice(controls, size=min(len(controls), 8), replace=False):
                yield i, int(j)


def train_ranker(train):
    rng = np.random.default_rng(SEED)
    vectors = {d: np.asarray([vector(c.trail, d) for c in rows]) for d, rows in train.items()}
    scaler = StandardScaler().fit(np.vstack([vectors[d][[c.event is not None for c in train[d]]]
                                             for d in train]))
    diffs = []
    for d, rows in train.items():
        x = scaler.transform(vectors[d])
        diffs.extend(x[i] - x[j] for i, j in training_pairs(rows, rng))
    matrix = np.array(diffs)
    clf = LogisticRegression(C=0.01, fit_intercept=False, max_iter=1000)
    clf.fit(np.vstack((matrix, -matrix)), np.repeat([1, 0], len(matrix)))
    if clf.n_iter_.max() >= clf.max_iter:
        raise RuntimeError("Pairwise fit did not converge")
    return scaler, clf, len(matrix)


def eligible(pop):
    cases = []
    for key, reports in sorted(pop.items()):
        trail, _ = history(reports, CLOSE)
        if trail:
            cases.append(Case(key, trail, None))
    return cases


def match(rows):
    groups = defaultdict(list)
    for r in rows:
        groups[r['late']].append(r['id'])
    deck = []
    for rate, ids in sorted(groups.items()):
        ordered = sorted(ids, key=lambda key: tie("draw:" + key))
        deck.extend(zip(ordered[::2], ordered[1::2]))
    return sorted(deck, key=lambda p: tie("order:" + p[0] + p[1]))


def freeze(out):
    pop = {key: [r for r in rs if r.filed <= CLOSE and r.end <= CLOSE]
           for key, rs in load().items()}
    cases = eligible(pop)
    train = {d: cohort(pop, d)[0] for d in TRAIN}
    x = build({**train, CLOSE: cases})
    models, meta = fit(train, x, TEST[0])
    p = predict(models, x[CLOSE])
    scaler, clf, n = train_ranker(train)
    scores = clf.decision_function(scaler.transform([vector(c.trail, CLOSE) for c in cases]))
    methods = {**references(cases), "model": p["anchor"], "logit": p["logit"], "pair": scores}
    assert all(np.isfinite(v).all() for v in methods.values())
    rows = [{"id": c.id, "late": c.trail[-1].late, "trail": [r.report for r in c.trail],
             "scores": {k: round(float(v[i]), 12) for k, v in methods.items()}}
            for i, c in enumerate(cases)]
    payload = {"as_of": str(CLOSE), "train": meta, "training_pairs": n, "rows": rows,
               "deck": match(rows), "snapshot": digest(SNAPSHOT),
               "files": {name: digest(ROOT / name) for name in LOCK_FILES}}
    out.mkdir(parents=True, exist_ok=True)
    target = out / "locked.json"
    target.write_text(json.dumps(payload, separators=(",", ":"), sort_keys=True) + "\n", encoding="ascii", newline="\n")
    print("Pre-outcome decision file", digest(target), "companies", len(cases), "training pairs", n)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT / "results")
    with threadpool_limits(limits=1):
        freeze(parser.parse_args().output)
