"""Run development separately. The test command reads the frozen choice."""
import argparse
import json
import math
from collections import Counter
from pathlib import Path

import numpy as np
from threadpoolctl import threadpool_limits

from .cohorts import CUTS, DEV, TEST, SNAP_DATE, cohort, load
from .model import CANDIDATES, SEED, build, fit, group, predict, ranks, references
from .prepare import ROOT


def write(path, obj):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(json.dumps(obj, indent=2, sort_keys=True) + "\n", encoding="utf8", newline="\n")


def summary(cases, rank, pct):
    k = math.ceil(len(cases) * pct / 100)
    y = [c.event for c in cases]
    chosen = [a for a, r in zip(y, rank, strict=True) if r <= k]
    return {"n": len(y), "reviews": k, "events": y.count(1), "unknown": y.count(None),
            "hits": chosen.count(1), "review_unknown": chosen.count(None),
            "without_crossing": chosen.count(0), "missed": y.count(1) - chosen.count(1)}


def loss(cases, probabilities):
    errors = [(c.event - p)**2 for c, p in zip(cases, probabilities, strict=True)
              if c.event is not None]
    return sum(errors), len(errors)


def develop(cohorts, x, out):
    results = {}
    for date in DEV:
        cases = cohorts[date]
        ids = [c.id for c in cases]
        models, training = fit(cohorts, x, date)
        ps = predict(models, x[date])
        record = {"training": training, "methods": {}}
        for name, values in {**references(cases), **ps}.items():
            metrics = summary(cases, ranks(values, ids), 10)
            if name in ps:
                metrics["loss_sum"] = round(loss(cases, values)[0], 8)
            record["methods"][name] = metrics
        results[str(date)] = record
    def total(key, m):
        return sum(v["methods"][m][key] for v in results.values())
    choice = min(CANDIDATES, key=lambda m: (-total("hits", m), total("loss_sum", m)))
    print("Development hits:", {m: total("hits", m) for m in record["methods"]})
    print("Selected:", choice)
    write(out / "development.json", {"choice": choice, "cuts": results})


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("stage", choices=["dev", "test"])
    parser.add_argument("--output", type=Path, default=ROOT / "results")
    args = parser.parse_args()
    pop = load()
    dates = CUTS if args.stage == "test" else [d for d in CUTS if d <= DEV[-1]]
    pairs = {d: cohort(pop, d) for d in dates}
    cohorts = {d: pair[0] for d, pair in pairs.items()}
    matrices = build(cohorts)
    with threadpool_limits(limits=1):
        if args.stage == "dev":
            develop(cohorts, matrices, args.output)
        else:
            from .replay import evaluate
            evaluate(cohorts, matrices, {str(d): pairs[d][1] for d in TEST}, args.output)
