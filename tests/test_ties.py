"""Independent oracles for the second study and its derived presentation data."""
import json
from collections import Counter
from datetime import timedelta
from itertools import combinations
from math import ceil
from dataclasses import replace

import numpy as np
import pytest
from hypothesis import given, strategies as st

from duefold.cohorts import cohort, TEST, load, history
from duefold.diagnostics import read_js
from duefold.lock import CLOSE, digest, match
from duefold.model import tie
from duefold.prepare import ROOT
from duefold.ties import PIN, counts, outcome, wins
from test_duefold import later


def saved(name):
    return json.loads((ROOT/"results"/(name+".json")).read_text("utf8"))


@pytest.fixture(scope="module")
def data():
    return read_js(ROOT/"web/ties.js")


@given(st.lists(st.tuples(st.integers(0, 3), st.integers(-1, 1), st.integers(0, 4)),
                min_size=1, max_size=30))
def test_weighted_prefix_against_exhaustive_pairs(items):
    s, y, w = np.array(items).T
    actual = wins(s, y, w[None,:])[0]
    expected = sum(m*n*((a>b)+0.5*(a==b)) for a,x,m in items if x == 1 for b,z,n in items if z == 0)
    assert actual == expected
    c = counts([None if t == -1 else t for t in y])
    assert sum(c[k] for k in ("unknown","both","neither","informative")) == c["pairs"]


@given(st.lists(st.integers(0, 24), min_size=1, max_size=100))
def test_draw_never_repeats_or_uses_future(vals):
    rows = [{"late": x, "id": str(i)} for i,x in enumerate(vals)]
    pairs = match(rows)
    assert pairs == match([dict(r, outcome=1) for r in reversed(rows)])
    assert len({k for x in pairs for k in x}) == 2*len(pairs)
    assert all(vals[int(a)] == vals[int(b)] for a,b in pairs)
    assert len(pairs) == sum(n//2 for n in Counter(vals).values())


def test_first_unusable_and_prior_targets_are_never_backfilled():
    d = timedelta(days=1)
    a = replace(later(), start=CLOSE+d, end=CLOSE+180*d, filed=CLOSE+350*d)
    b = replace(a, report=12, start=CLOSE+5*d, end=CLOSE+184*d)
    assert outcome([b,a],350,set())[0] == a
    assert outcome([b,a],349,set()) == (None,"missing")
    assert outcome([b,replace(a,late=None)],350,set()) == (None,"invalid")
    for forbidden in ({a.report},{(a.id,a.end)}):
        assert outcome([b,a],350,forbidden) == (None,"reused")


def test_independent_pair_enumeration(data):
    lock = saved("locked")
    assert digest(ROOT/"results/locked.json") == PIN
    assert lock["deck"] == data["deck"]
    assert data["result"] == saved("ties")
    c = Counter()
    score = Counter()
    cards = data["cards"]
    for p in range(25):
        members = [r for r in lock["rows"] if r["late"] == p]
        for left, right in combinations(members,2):
            c["pairs"] += 1
            a,b = (cards[x["id"]]["outcome"] for x in (left,right))
            if not a or not b:
                c["unknown"] += 1
            elif (a["late"] >= 25) == (b["late"] >= 25):
                c["both" if a["late"] >= 25 else "neither"] += 1
            else:
                c["informative"] += 1
                good, bad = (left,right) if a["late"] >= 25 else (right,left)
                for key, value in good["scores"].items():
                    ref = bad["scores"][key]
                    score[key] += (value > ref) + 0.5*(value == ref)
    assert c == data["result"]["primary"]["counts"]
    assert score == data["result"]["primary"]["wins"]


def test_prior_target_firewall_and_first_report(data):
    pop = load()
    past = {(c.id,c.outcome.end) for d in TEST for c in cohort(pop,d)[0] if c.outcome}
    by_id = {r["id"]:r for r in saved("locked")["rows"]}
    assert data["cards"].keys() == by_id.keys()
    for key, card in data["cards"].items():
        assert card["value"] == by_id[key]["scores"]["pair"]
        trail,_ = history(pop[key],CLOSE)
        assert [r.report for r in trail] == [h["report"] for h in card["history"]] == by_id[key]["trail"]
        assert trail[-1].late == by_id[key]["late"]
        assert [r.late for r in trail] == [h["late"] for h in card["history"]]
        future = sorted([r for r in pop[key] if 0 < (r.start-CLOSE).days <= 200 and
                         r.end <= CLOSE+timedelta(days=350) and (r.filed-CLOSE).days <= 350],
                        key=lambda r:(r.start,r.end,-r.filed.toordinal(),-r.report))
        if card["outcome"]:
            o = future[0]
            assert (key,o.end) not in past and o.valid()
            assert o.report == card["outcome"]["report"] and o.late == card["outcome"]["late"]
        else:
            assert not future or not future[0].valid() or (key, future[0].end) in past


def test_queue_and_zero_swaps(data):
    cards = data["cards"]
    diag = read_js(ROOT/"web/diagnostics.js")
    assert diag == saved("diagnostics")
    for cost,m in data["result"]["queue"].items():
        k = ceil(int(cost)*len(cards)/100)
        assert k == m["reviews"]
        for method, claims in m["methods"].items():
            order = sorted(saved("locked")["rows"],key=lambda r: (
                -r["late"] if method=="pair" else 0, -r["scores"][method], tie(r["id"])))
            rows = [cards[r["id"]] for r in order[:k]]
            assert claims["unknown"] == sum(not c["outcome"] for c in rows)
            assert claims["hits"] == sum(c["outcome"]["late"] >= 25 for c in rows if c["outcome"])
    snaps = read_js(ROOT/"web/report.js")["cuts"] + [{"date":str(CLOSE), "rows":[dict(c,id=i) for i,c in cards.items()]}]
    for snap in snaps:
        def flag(r):
            rates = [p["late"] for p in r["history"]]
            return rates[-1]==0 and max(rates)>=25
        order = sorted(snap["rows"],key=lambda r: (not flag(r),-r["history"][-1]["late"],tie(r["id"])))
        block = diag["zero"][snap["date"]]
        assert sum(flag(r) for r in order) == block["prior"]["n"]
        for p,z in block["swaps"].items():
            rows = order[:ceil(len(order)*int(p)/100)]
            assert len(rows) == z["base"]["n"] == z["adjusted"]["n"]
            assert sum(r["outcome"]["late"]>=25 for r in rows if r["outcome"]) == z["adjusted"]["hits"]
