"""Exploratory checks motivated by the scored results. No model refit."""
import argparse
import json
import math
from pathlib import Path

from .evaluate import write
from .model import tie
from .prepare import ROOT
from .ties import compare, REPS, pct


def read_js(path):
    return json.loads(path.read_text(encoding="ascii").partition("=")[2].strip().removesuffix(";"))


def stats(rows):
    known = [r["outcome"]["late"] for r in rows if r["outcome"]]
    n, k = len(rows), len(known)
    hits = sum(v >= 25 for v in known)
    return dict(n=n, tracked=k, hits=hits, unknown=n-k, rate=pct(hits, k),
                bounds=[pct(hits, n), pct(hits+n-k, n)])


def audit_zero(rows):
    zero = [r for r in rows if r["history"][-1]["late"] == 0]
    prior = [r for r in zero if max(h["late"] for h in r["history"][:-1]) >= 25]
    no_prior = [r for r in zero if max(h["late"] for h in r["history"][:-1]) < 25]
    # Budget-neutral counterfactual. Keep the deterministic tie rule unchanged.
    latest = sorted(rows, key=lambda r: (-r["history"][-1]["late"], tie(r["id"])))
    flagged = {r["id"] for r in prior}
    checks = {}
    for p in (5, 10, 20):
        k = math.ceil(len(rows)*p/100)
        base = latest[:k]
        assert not flagged.intersection(r["id"] for r in base) and 0 < len(prior) < k
        removed = stats(base[-len(prior):])
        added = stats(prior)
        change = added["hits"] - removed["hits"]
        checks[str(p)] = dict(base=stats(base), adjusted=stats(prior+base[:-len(prior)]),
                              removed=removed, delta=change, bounds=[change-removed["unknown"], change+added["unknown"]])
    return dict(prior=stats(prior), other=stats(no_prior), swaps=checks)


def audit(folder):
    dest = ROOT / "web" if folder == ROOT / "results" else folder
    data = read_js(dest / "ties.js")
    old = read_js(dest / "report.js")
    lock = json.loads((folder / "locked.json").read_text(encoding="ascii"))
    result = data["result"]
    cards = data["cards"]
    y = {key: int(c["outcome"]["late"] >= 25) if c["outcome"] else None for key,c in cards.items()}
    by_rate = {i:[r for r in lock["rows"] if r["late"] == i] for i in range(25)}
    diagnostics = {}
    for label, rates in [("without_zero",range(1,25)), ("low",range(15)), ("high",range(15,25)),
                         ("boundary", [result["queue"]["10"]["boundary"]])]:
        cmp = compare({r:by_rate[r] for r in rates}, y, REPS)
        diagnostics[label] = dict(n=cmp["counts"]["informative"], wins=cmp["wins"]["pair"],
                                  percent=cmp["percent"]["pair"], interval=cmp["interval"])
    zero = {cut["date"]:audit_zero(cut["rows"]) for cut in old["cuts"]}
    zero[result["as_of"]] = audit_zero([dict(r,id=k) for k,r in cards.items()])
    # Use only pre-outcome features to determine both cutoff orders.
    lines = {}
    for p,q in result["queue"].items():
        band = by_rate[q["boundary"]]
        fixed = sorted(band, key=lambda r: tie(r["id"]))
        learned = sorted(fixed, key=lambda r: -r["scores"]["pair"])
        lines[p] = {k:[r["id"] for r in rows] for k,rows in (("fixed",fixed), ("learned",learned))}
    report = dict(zero=zero, bands=diagnostics, lines=lines)
    write(folder / "diagnostics.json", report)
    (dest / "diagnostics.js").write_text("window.DUEFOLD_CHECKS="+json.dumps(report, separators=(",",":"))+
                                        ";\n", encoding="ascii", newline="\n")
    print(diagnostics)
    for day, z in zero.items():
        print(day, z["prior"], z["other"], [a["delta"] for a in z["swaps"].values()])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=ROOT / "results")
    audit(parser.parse_args().output)
