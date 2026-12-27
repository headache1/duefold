import json
from itertools import combinations
from math import ceil

import numpy as np
import pytest
from hypothesis import given, settings, strategies as st
from threadpoolctl import threadpool_limits

from duefold.cohorts import Case, CUTS, WINDOW, cohort, history, load
from duefold.diagnostics import read_js
from duefold.frontier import DATES, audit_at, distribution, frontier, historical_scores, interaction
from duefold.lock import digest, train_ranker, vector
from duefold.model import tie
from duefold.prepare import ROOT
from duefold.receipt import count_draws, verify
from duefold.ties import METHODS, PIN


def test_exact_limits_match_exhaustive_draws():
    for m in range(1, 10):
        for h in range(m+1):
            for seats, actual in enumerate(distribution(m, h), 1):
                draws = sorted(sum(i<h for i in chosen) for chosen in combinations(range(m), seats))
                assert actual == [min(draws), draws[ceil(len(draws)/40)-1],
                                  draws[ceil(39*len(draws)/40)-1], max(draws)]


@given(st.lists(st.tuples(st.integers(0, 4), st.integers(-2, 2),
                          st.sampled_from([0, 1, None])), min_size=1, max_size=12))
@settings(max_examples=50, deadline=None)
def test_fixed_slots_are_sharp_under_all_missing_outcomes(entries):
    rows = [dict(id=str(i), late=rate, scores=dict(last=rate, pair=score))
            for i, (rate, score, _) in enumerate(entries)]
    labels = {str(i): y for i, (_, _, y) in enumerate(entries)}
    fixed = sorted(rows, key=lambda row: (-row["late"], tie(row["id"])))
    learned = sorted(fixed, key=lambda row: (-row["late"], -row["scores"]["pair"]))
    for band in frontier(rows, labels, ("last", "pair")):
        for s in range(1, len(band["ids"])+1):
            k = band["above"] + s
            q = audit_at(band, k, labels)
            a, b = ({r["id"] for r in order[:k]} for order in (fixed, learned))
            assert all(rows[int(i)]["late"] == q["rate"] for i in a ^ b)
            actual = q["methods"]["pair"]
            assert actual["swaps"] == len(a-b)
            assert actual["hits"] == sum(labels[i] == 1 for i in b)
            assert actual["unknown"] == sum(labels[i] is None for i in b)
            endpoints = [sum((labels[i] if labels[i] is not None else int((i in b)==favour))
                              * (1 if i in b else -1) for i in a ^ b) for favour in (False, True)]
            assert actual["bounds"] == endpoints
            outside = set(band["ids"]) - b
            assert actual["across"] == sum({labels[i], labels[j]} == {0, 1}
                                             for i in b & set(band["ids"])
                                             for j in outside)


def test_every_exported_capacity_and_method_against_global_sort():
    data = read_js(ROOT/"web/ties.js")
    out = read_js(ROOT/"web/frontier.js")
    assert digest(ROOT/"results/locked.json") == PIN == out["lock"]
    rows = json.loads((ROOT/"results/locked.json").read_text())["rows"]
    labels = {i: int(c["outcome"]["late"]>=25) if c["outcome"] else None for i,c in data["cards"].items()}
    assert all(len(b["ids"]) == len(b["ranges"]) for b in out["bands"])
    base = sorted(rows, key=lambda r: (-r["late"], tie(r["id"])))
    fixed = np.cumsum([labels[r["id"]]==1 for r in base])
    for m in METHODS:
        ref = sorted(rows, key=lambda r: (-r["late"], -r["scores"][m], tie(r["id"])))
        ids = [b["ids"][i] for b in out["bands"] for i in b["orders"][m]]
        assert ids == [r["id"] for r in ref]
        values = np.cumsum([labels[i]==1 for i in ids])
        assert out["capacities"][m] == dict(ahead=sum(values>fixed), equal=sum(values==fixed),
                                             behind=sum(values<fixed))
        for sample in out["presets"].values():
            assert values[sample["k"]-1] == sample["methods"][m]["hits"]
    q = out["presets"]["10"]
    assert q["limits"] == [75,80,88,100]
    assert q["methods"]["pair"]["across"] == 700
    assert {m:v["hits"] for m,v in q["methods"].items()} == dict(
        last=86, pair=85, mean=84, model=85, logit=86, trend=86)


def test_receipt_recomputation_and_tamper_detection():
    sample = json.loads((ROOT/"media/example.json").read_text())
    assert verify(sample)["straddling"] == 700
    assert verify(sample)["draws"] == count_draws(94,25,34,10)
    for changes in ({"found": 86}, {"checks": 0}, {"method": "other"}, {"dropped": []},
                    {"checks": True}, {"bounds": [0, 0]}, {"draws": {"at_least": "0"}}):
        with pytest.raises(ValueError):
            verify({**sample, **changes})


def test_exact_tail_counts_for_every_small_draw():
    for m in range(1, 8):
        for s in range(1, m+1):
            for h in range(m+1):
                actual = [sum(i<h for i in sample) for sample in combinations(range(m), s)]
                for x in range(min(s,h)+1):
                    assert count_draws(m,h,s,x) == {"all":str(len(actual)),
                                                    "at_least":str(sum(n>=x for n in actual))}


def test_interactions_change_slopes_but_preserve_within_rate_contrasts():
    x = np.array([[4., 0.], [2., 3.], [3., 2.], [2., -1.]])
    rates = np.repeat([0, 24], 2)
    a = interaction(x, rates)
    assert np.array_equal(a[::2]-a[1::2], interaction(x[::2]-x[1::2], rates[::2]))
    assert np.array_equal(a[:, 2:], np.vstack([-x[:2], x[2:]]))


def test_historical_control_reproduces_original_estimator_and_rejects_leakage():
    pop = load()
    for when in DATES:
        train = {d: cohort(pop, d)[0] for d in CUTS if d+WINDOW <= when}
        cases = [Case(i,t,None) for i,reports in sorted(pop.items()) if (t:=history(reports,when)[0])][:40]
        with threadpool_limits(limits=1):
            scaler, model, n = train_ranker(train)
            rows, sampled = historical_scores(train,cases,when)
        assert n == sampled
        expect = model.decision_function(scaler.transform([vector(c.trail,when) for c in cases]))
        np.testing.assert_allclose([r["scores"]["pair"] for r in rows],expect,rtol=0,atol=1e-10)
        with pytest.raises(AssertionError):
            historical_scores({**train, when: cases},cases,when)
        with pytest.raises(AssertionError):
            historical_scores(train,[Case(cases[0].id,cases[0].trail,cases[0].trail[-1])],when)
