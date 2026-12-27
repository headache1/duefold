"""Temporal forecasting with interpretable reference rankings and a small tree ensemble."""
from hashlib import sha256

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from .cohorts import WINDOW

SEED = 2718
CANDIDATES = ("small", "wide", "mix", "smooth", "anchor", "stable", "constrained")


def tie(key):
    return sha256(("Duefold:" + key).encode()).hexdigest()


def ranks(values, ids):
    order = sorted(range(len(ids)), key=lambda i: (-values[i], tie(ids[i])))
    result = np.empty(len(ids), int)
    result[order] = np.arange(1, len(ids) + 1)
    return result


def features(h, cutoff):
    latest = h[-1]
    result = {"age": (cutoff - latest.end).days, "n": len(h),
              "filing_lag": (latest.filed - latest.end).days,
              "electronic": int(latest.electronic), "financing": int(latest.finance)}
    for key in ("late", "days", "fast", "slow", "short", "long", "maximum"):
        vals = [getattr(r, key) for r in h]
        xs = [min(v, 365) if v is not None else -1 for v in vals]
        result[key] = xs[-1]
        result[key + "_change"] = xs[-1] - xs[-2]
        if key in ("late", "days", "fast", "slow"):
            result[key + "_previous"] = xs[-2]
            result[key + "_mean"] = sum(xs) / len(xs)
            result[key + "_peak"] = max(xs)
            result[key + "_low"] = min(xs)
            result[key + "_annual"] = xs[-3] if len(xs) >= 3 else -1
    result["over_short"] = latest.days - result["short"]
    result["over_long"] = latest.days - (result["long"] if result["long"] >= 0 else result["short"])
    return result


def build(cohorts):
    return {cut: np.array([list(features(c.trail, cut).values()) for c in cases], dtype=float)
            for cut, cases in cohorts.items()}


def fit(cohorts, matrices, freeze, omit=None):
    train = [d for d in cohorts if d + WINDOW <= freeze]
    indices = {d: [i for i, c in enumerate(cohorts[d]) if c.event is not None
                   and (omit is None or group(c.id) != omit)] for d in train}
    x = np.vstack([matrices[d][indices[d]] for d in train])
    y = [cohorts[d][i].event for d in train for i in indices[d]]
    models = {"logit": make_pipeline(StandardScaler(), LogisticRegression(C=0.1, max_iter=1000))}
    for name, leaves, iters in [("small", 7, 95), ("wide", 15, 120)]:
        models[name] = HistGradientBoostingClassifier(max_iter=iters, max_leaf_nodes=leaves,
            min_samples_leaf=60, l2_regularization=5, learning_rate=0.06,
            early_stopping=False, random_state=SEED)
    # A restrained alternative: monotonicity in the most recent late percentage.
    models["constrained"] = HistGradientBoostingClassifier(max_iter=80, max_leaf_nodes=5,
        monotonic_cst=[0] * 5 + [1] + [0] * (x.shape[1] - 6),
        min_samples_leaf=100, l2_regularization=20, learning_rate=0.055,
        early_stopping=False, random_state=SEED)
    for model in models.values():
        model.fit(x, y)
    return models, {"train_closes": [d.isoformat() for d in train], "n": len(y), "events": sum(y)}


def predict(models, x):
    p = {name: m.predict_proba(x)[:, 1] for name, m in models.items()}
    p["mix"] = (p["small"] + p["wide"] + p["logit"]) / 3
    p["smooth"] = (p["small"] + p["logit"]) / 2
    p["stable"] = (p["constrained"] + p["mix"]) / 2
    # A fixed recency prior blended with the learned estimate.
    prior = 1 / (1 + np.exp(3.9 - 0.16 * x[:, 5]))
    p["anchor"] = 0.5 * prior + 0.5 * p["stable"]
    return p


def references(cases):
    last = np.array([c.trail[-1].late for c in cases])
    prev = np.array([c.trail[-2].late for c in cases])
    mean = np.array([sum(r.late for r in c.trail) / len(c.trail) for c in cases])
    return {"last": last, "mean": mean, "trend": last + 0.5 * (last - prev)}


def group(key):
    return int(tie(key), 16) % 5
