"""Independently reproduce a browser audit from frozen ranks and public outcomes."""
import argparse
import json
from math import comb
from pathlib import Path

from .diagnostics import read_js
from .lock import digest
from .model import tie
from .prepare import ROOT
from .ties import METHODS, PIN


def count_draws(m, h, s, observed):
    """Count exact subsets with at least the selected number of known crossings."""
    total = comb(m, s)
    reached = sum(comb(h, i)*comb(m-h, s-i) for i in range(max(0, observed, s-m+h), min(h,s)+1))
    return {"all": str(total), "at_least": str(reached)}


def reconstruct(k, method):
    path = ROOT / "results/locked.json"
    if digest(path) != PIN:
        raise ValueError("Changed decision file")
    rows = json.loads(path.read_text(encoding="ascii"))["rows"]
    if type(k) is not int or not 1 <= k <= len(rows) or method not in METHODS:
        raise ValueError("Invalid policy or budget")
    # Independently sort the full book. Do not use frontier.js or the displayed statistics.
    fixed = sorted(rows, key=lambda r: (-r["late"], tie(r["id"])))
    chosen = sorted(rows, key=lambda r: (-r["late"], -r["scores"][method], tie(r["id"])))
    rate = fixed[k-1]["late"]
    tied = {r["id"] for r in rows if r["late"] == rate}
    a, b = ({r["id"] for r in group[:k]} for group in (fixed, chosen))
    outcomes = read_js(ROOT/"web/ties.js")["cards"]
    def count(ids, target):
        def flag(i):
            r = outcomes[i]["outcome"]
            return int(r["late"] >= 25) if r else None
        return sum(flag(i) == target for i in ids)
    added, dropped = b-a, a-b
    diff = count(added, 1)-count(dropped, 1)
    slots = len(tied & b)
    hits = count(tied, 1)
    cross = count(tied & b, 1)*count(tied-b, 0) + count(tied & b, 0)*count(tied-b, 1)
    return dict(schema="duefold.cutoff.v1", lock=PIN, checks=k, method=method, rate=rate, slots=slots,
                tied=len(tied), found=count(b, 1), unknown=count(b, None), straddling=cross,
                added=sorted(added), dropped=sorted(dropped),
                bounds=[diff-count(dropped, None), diff+count(added, None)],
                draws=count_draws(len(tied), hits, slots, count(tied & b, 1)))


def verify(receipt):
    expected = reconstruct(receipt.get("checks"), receipt.get("method"))
    if json.dumps(expected, sort_keys=True) != json.dumps(receipt, sort_keys=True):
        raise ValueError("Receipt differs from recomputed selection or draw counts")
    return expected


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("receipt", type=Path)
    data = verify(json.loads(parser.parse_args().receipt.read_text(encoding="utf-8")))
    print("MATCH", data["method"], data["checks"], "checks,", data["found"], "found,",
          len(data["added"]), "swaps. Exact random-order counts verified.")
