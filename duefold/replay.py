"""Create a portable replay and an audit trail for all three untouched closes."""
import json
import math
from collections import Counter, defaultdict

import numpy as np

from .cohorts import SNAP_DATE, TEST
from .evaluate import loss, summary, write
from .model import SEED, fit, group, predict, ranks, references
from .prepare import ROOT

FROZEN = "anchor"
METHODS = ("model", "last", "mean", "trend", "logit")


def public_row(c, p, orders, i):
    o = c.outcome
    return {
        "id": c.id, "name": c.trail[-1].name, "rank": int(orders["model"][i]),
        **{k + "Rank": int(orders[k][i]) for k in METHODS[1:]},
        "score": round(float(p), 7),
        "history": [{"report": r.report, "filed": str(r.filed), "end": str(r.end),
                     "late": r.late, "days": r.days, "slow": r.slow} for r in c.trail],
        "outcome": None if o is None else {"report": o.report, "filed": str(o.filed),
                  "start": str(o.start), "end": str(o.end), "late": o.late}
    }


def paired(clusters):
    # Preserve all repeated appearances of each firm. Rankings and K stay fixed.
    x = np.array(list(clusters.values()), dtype=int)
    rng = np.random.default_rng(SEED)
    samples = []
    for _ in range(40):
        boot = x[rng.integers(len(x), size=(50, len(x)))].sum(axis=1)
        samples.extend(100 * boot[:, 1] / boot[:, 0])
    events, delta, left_unknown, right_unknown = x.sum(axis=0)
    return {"companies": len(x), "recall_gain_pp": round(100 * delta / events, 3),
            "fixed_queue_cluster_interval_pp": np.percentile(samples, [2.5, 97.5]).round(3).tolist(),
            "delta_hits": int(delta),
            "unknown_extremes_delta_hits": [int(delta - right_unknown), int(delta + left_unknown)]}


def evaluate(cohorts, matrices, exclusions, out):
    dev = json.loads((out / "development.json").read_text(encoding="utf8"))
    if dev["choice"] != FROZEN:
        raise ValueError("Unexpected development choice. Check snapshot, model and environment.")
    models, training = fit(cohorts, matrices, TEST[0])
    ps = {d: predict(models, matrices[d]) for d in TEST}
    # Each group is rescored by a model trained without that group's entire history.
    separate = {d: np.full(len(cohorts[d]), np.nan) for d in TEST}
    for fold in range(5):
        cold_models, _ = fit(cohorts, matrices, TEST[0], omit=fold)
        for d in TEST:
            idx = [i for i, c in enumerate(cohorts[d]) if group(c.id) == fold]
            separate[d][idx] = predict(cold_models, matrices[d][idx])[FROZEN]
    cuts, metrics = [], {}
    pooled = {k: Counter() for k in (*METHODS, "unseen")}
    clusters = defaultdict(lambda: np.zeros(4, dtype=int))
    for d in TEST:
        cases, p = cohorts[d], ps[d]
        ids = [c.id for c in cases]
        assert np.isfinite(separate[d]).all()
        scores = dict(model=p[FROZEN], logit=p["logit"], unseen=separate[d], **references(cases))
        orders = {m: ranks(v, ids) for m, v in scores.items()}
        rows = [public_row(c, p[FROZEN][i], orders, i) for i, c in enumerate(cases)]
        cuts.append({"date": str(d), "exclusions": exclusions[str(d)],
                     "rows": sorted(rows, key=lambda r: r["rank"])})
        entry = {"exclusions": exclusions[str(d)], "budgets": {}}
        for pct in [5, 10, 20]:
            entry["budgets"][str(pct)] = {key: summary(cases, values, pct)
                                            for key, values in orders.items()}
        for m in pooled:
            pooled[m].update(entry["budgets"]["10"][m])
        entry["brier"] = {}
        for key in ["model", "logit"]:
            total, n = loss(cases, scores[key])
            entry["brier"][key] = round(total / n, 6)
        k = math.ceil(len(cases) / 10)
        for i, c in enumerate(cases):
            diff = int(orders["model"][i] <= k) - int(orders["last"][i] <= k)
            clusters[c.id] += [int(c.event == 1), (c.event or 0) * diff,
                               int(c.event is None and diff == 1), int(c.event is None and diff == -1)]
        metrics[str(d)] = entry

    results = {"training": training, "cuts": metrics, "primary": pooled,
               "model_vs_last": paired(clusters), "choice": FROZEN}
    write(out / "test.json", results)
    target = ROOT / "web" if out == ROOT / "results" else out
    report = {"asOf": str(SNAP_DATE), "cuts": cuts, "comparison": results["model_vs_last"]}
    payload = json.dumps(report, ensure_ascii=True, separators=(",", ":")).replace("<", r"\u003c")
    (target / "report.js").write_text("window.DUEFOLD=" + payload + ";\n", encoding="ascii", newline="\n")
    print("Test:", json.dumps(pooled, indent=2))
    print(results["model_vs_last"])
