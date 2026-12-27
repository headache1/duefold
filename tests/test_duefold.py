import json
import math
from dataclasses import replace
from datetime import date, timedelta
from hashlib import sha256

import numpy as np
import pytest
from hypothesis import given, strategies as st

from duefold.cohorts import Case, Report, TEST, THRESHOLD, WINDOW, followup, history, load, known
from duefold.evaluate import summary
from duefold.model import features, group, ranks
from duefold.prepare import ROOT, SNAPSHOT

D = date.fromisoformat
DAY = timedelta(days=1)
CUT = D('2024-06-30')


def sample():
    return Report(1, '00000001', 'Example', D('2023-07-01'), D('2023-12-31'),
                  D('2024-01-28'), 18, 22, 78, 18, 4, 7, 30, 60, True, False)


def before():
    return replace(sample(), report=2, start=D('2023-01-01'), end=D('2023-06-30'), filed=D('2023-07-28'))


def later():
    return replace(sample(), report=3, start=D('2024-07-01'), end=D('2024-12-31'),
                   filed=D('2025-01-30'), late=25)


@given(st.integers(0, 100), st.integers(1, 520))
def test_future_revision_cannot_change_eligibility_or_features(pct, delta):
    records = [sample(), before()]
    expected, _ = history(records, CUT)
    new = replace(sample(), report=77, late=pct, filed=CUT + delta*DAY)
    trail, status = history(records + [new, later()], CUT)
    assert status == 'eligible'
    assert trail == (before(), sample())
    assert features(trail, CUT) == features(expected, CUT)


@given(st.permutations([before(), sample(), replace(sample(), report=6, late=30)]))
def test_same_day_correction_and_input_order(records):
    assert known(records, CUT)[-1].report == 6
    assert history(records, CUT) == ((), 'already_high')


def test_eligibility_and_first_future_window():
    assert history([replace(sample(), late=24), before()], CUT)[1] == 'eligible'
    assert history([replace(sample(), late=25), before()], CUT)[1] == 'already_high'
    assert not history([sample()], CUT)[0]
    assert not history([before(), sample()], CUT + 80*DAY)[0]
    assert followup([later()], CUT) == later()
    assert followup([replace(later(), start=CUT)], CUT) is None
    assert followup([replace(later(), filed=CUT+WINDOW)], CUT) is not None
    assert followup([replace(later(), filed=CUT+WINDOW+DAY)], CUT) is None
    assert followup([replace(later(), late=None),
                     replace(later(), report=4, start=D("2025-01-01"),
                             end=D("2025-06-30"), filed=D("2025-07-30"))], CUT) is None


@pytest.mark.parametrize("change", [{"fast": 30}, {"days": 4323394}, {"end": D("2023-08-31")},
                                    {"slow": None}, {"filed": D("2023-10-31")}])
def test_unusable_records_are_not_clean_outcomes(change):
    assert not replace(sample(), **change).valid()


@given(st.lists(st.integers(0, 10), min_size=1, max_size=100))
def test_ties_are_deterministic_permutations(values):
    ids = [str(i) for i in range(len(values))]
    order = ranks(values, ids)
    assert sorted(order) == list(range(1, len(ids)+1))
    assert list(order) == list(reversed(ranks(values[::-1], ids[::-1])))
    assert [values[i] for i in np.argsort(order)] == sorted(values, reverse=True)


def test_missing_followup_consumes_slot():
    obs = [Case("A", (), None), Case("B", (), later()), Case("C", (), replace(later(), late=24))]
    m = summary(obs, [1, 2, 3], 10)
    assert m["reviews"] == m["review_unknown"] == m["missed"] == 1
    assert m["hits"] == m["without_crossing"] == 0


def test_snapshot_pin():
    assert sha256(SNAPSHOT.read_bytes()).hexdigest() == "ca7079d69d3dab77f61240af9752e8d3036d41ca45ab47277850adc5f8d7f80b"


@pytest.fixture(scope="module")
def replay():
    text = (ROOT / 'web/report.js').read_text('ascii')
    return json.loads(text.split('=', 1)[1].strip().removesuffix(';'))['cuts']


def test_asof_and_source_alignment(replay):
    pop = load()
    assert sum(map(len, pop.values())) == 117456
    assert len(pop) == 10351
    assert [D(c['date']) for c in replay] == TEST
    results = json.loads((ROOT/'results/test.json').read_text())
    assert max(map(D, results['training']['train_closes'])) + WINDOW <= TEST[0]
    for snap in replay:
        dt = D(snap['date'])
        assert snap['exclusions'] == results['cuts'][snap['date']]['exclusions']
        ids = set()
        for r in snap['rows']:
            assert r['id'] not in ids
            ids.add(r['id'])
            assert 0 <= r['score'] <= 1
            records = {item.report: item for item in pop[r['id']]}
            h = r['history']
            assert 2 <= len(h) <= 4 and h[-1]['late'] < THRESHOLD
            assert all(D(p['end']) <= D(p['filed']) <= dt for p in h)
            assert all(records[p['report']].late == p['late'] for p in h)
            assert all(a['end'] < b['end'] for a, b in zip(h, h[1:]))
            o = r['outcome']
            if o:
                assert dt < D(o['start']) <= dt + 200*DAY
                assert D(o['end']) <= D(o['filed']) <= dt + WINDOW
                assert records[o['report']].late == o['late']


def test_all_app_totals_against_study(replay):
    results = json.loads((ROOT/'results/test.json').read_text())
    for snap in replay:
        rows = snap['rows']
        for name in ('model', 'last', 'mean', 'trend', 'logit'):
            key = 'rank' if name == 'model' else name + 'Rank'
            assert sorted(r[key] for r in rows) == list(range(1, len(rows) + 1))
            for pct in (5, 10, 20):
                scores = results['cuts'][snap['date']]['budgets'][str(pct)][name]
                k = math.ceil(len(rows)*pct/100)
                selected = [r['outcome'] for r in rows if r[key] <= k]
                assert k == scores['reviews'] == len(selected)
                assert selected.count(None) == scores['review_unknown']
                assert sum(x['late'] >= 25 for x in selected if x) == scores['hits']
                assert scores['missed'] + scores['hits'] == scores['events']


def test_comparison_units(replay):
    test = json.loads((ROOT/'results/test.json').read_text())
    assert len({r['id'] for d in replay for r in d['rows']}) == test['model_vs_last']['companies']
    expected = sum(s['budgets']['10']['last']['reviews'] * s['budgets']['10']['last']['events']
                   / s['budgets']['10']['last']['n'] for s in test['cuts'].values())
    assert round(expected, 2) == 85.76
    assert all(x['reviews'] == 1000 for x in test['primary'].values())
    assert len({group(r['id']) for d in replay for r in d['rows']}) == 5
