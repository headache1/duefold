"""Post-test diagnostics. These never change the locked model, ranks or operating point."""
import json
import math
from collections import Counter
from datetime import date
from pathlib import Path

import numpy as np

from .cohorts import THRESHOLD, WINDOW, load
from .evaluate import write
from .model import SEED
from .prepare import ROOT
from .replay import METHODS


def exact_period(records, cutoff):
    versions = {}
    for r in records:
        if r.filed <= cutoff + WINDOW and r.end <= cutoff + WINDOW and 0 < (r.start-cutoff).days <= 200:
            key = (r.start, r.end)
            if key not in versions or (r.filed, r.report) > (versions[key].filed, versions[key].report):
                versions[key] = r
    first = versions[min(versions)] if versions else None
    return first if first and first.valid() else None


def audit(path):
    raw = path.read_text(encoding="ascii")
    data = json.loads(raw.removeprefix("window.DUEFOLD=").strip().removesuffix(";"))
    population = load()
    counts = Counter()
    unique = set()
    positive = set()
    hits = {key: set() for key in METHODS}
    tie_results = []
    rng = np.random.default_rng(SEED)
    simulations = np.zeros(10000)
    by_method = {m: Counter() for m in METHODS}
    for cut in data["cuts"]:
        d = date.fromisoformat(cut["date"])
        rows = cut["rows"]
        k = math.ceil(len(rows) / 10)
        boundary = sorted(rows, key=lambda r: r["lastRank"])[k-1]["history"][-1]["late"]
        fixed, tied, places, tied_hits = 0, 0, k, 0
        for row in rows:
            o = row["outcome"]
            event = bool(o and o["late"] >= THRESHOLD)
            alt = exact_period(population[row["id"]], d)
            counts["changed_followup"] += (alt.report if alt else None) != (o["report"] if o else None)
            if o:
                unique.add(o["report"])
                if event:
                    positive.add(o["report"])
            recent = row["history"][-1]["late"]
            if recent > boundary:
                fixed += event
                places -= 1
            elif recent == boundary:
                tied += 1
                tied_hits += event
            clean = max(r["late"] for r in row["history"]) < THRESHOLD
            counts["no_previous_crossing"] += clean
            counts["events_no_previous_crossing"] += clean and event
            for m in METHODS:
                if row["rank" if m == "model" else m + "Rank"] > k:
                    continue
                if event:
                    hits[m].add(o["report"])
                z = by_method[m]
                z["hits_exact_period_outcomes"] += bool(alt and alt.late >= THRESHOLD)
                z["unknown_exact_period_outcomes"] += alt is None
                z["reviews_no_previous_crossing"] += clean
                z["hits_no_previous_crossing"] += event and clean
                z["unknown_no_previous_crossing"] += clean and o is None
            a, b = row["rank"] <= k, row["lastRank"] <= k
            if a != b:
                tag = "model_only" if a else "last_only"
                counts[tag] += 1
                counts[tag + "_hits"] += event
                counts[tag + "_unknown"] += o is None
        simulations += fixed + rng.hypergeometric(tied_hits, tied - tied_hits, places, 10000)
        tie_results.append(dict(date=str(d), boundary=boundary, tied=tied, slots=places, tied_hits=tied_hits))
    for m in METHODS:
        by_method[m]["distinct_reports_found"] = len(hits[m])
    return dict(details=counts, methods=by_method, distinct_outcomes=len(unique),
                distinct_crossings=len(positive), ties=tie_results,
                simulated_last_quantiles=np.percentile(simulations, [2.5, 50, 97.5]).tolist())


if __name__ == "__main__":
    write(ROOT / "results" / "sensitivity.json", audit(ROOT / "web" / "report.js"))
