"""Resolve as-of records first. Attach future outcomes only after eligibility."""
import csv
import gzip
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import date, timedelta

from .prepare import SNAPSHOT

WINDOW = timedelta(days=450)
SNAP_DATE = date(2026, 12, 26)
THRESHOLD = 25
CUTS = [date(y, m, d) for y in range(2018, 2026) for m, d in [(6, 30), (12, 31)]][1:-1]
DEV = CUTS[6:9]
TEST = CUTS[-3:]


@dataclass(frozen=True, slots=True)
class Report:
    report: int
    id: str
    name: str
    start: date
    end: date
    filed: date
    late: int | None
    days: int | None
    fast: int | None
    middle: int | None
    slow: int | None
    short: int | None
    long: int | None
    maximum: int | None
    electronic: bool
    finance: bool

    def valid(self):
        return (150 <= (self.end - self.start).days + 1 <= 210 and self.end <= self.filed
                and self.late is not None and 0 <= self.late <= 100
                and self.days is not None and 0 <= self.days <= 365
                and all(v is not None and 0 <= v <= 100 for v in (self.fast, self.middle, self.slow))
                and abs(self.fast + self.middle + self.slow - 100) <= 2)


def load():
    by_id = defaultdict(list)
    with gzip.open(SNAPSHOT, "rt", newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            for key in ("start", "end", "filed"):
                row[key] = date.fromisoformat(row[key])
            for key in ("report", "days", "late", "fast", "middle", "slow", "short", "long", "maximum"):
                row[key] = int(row[key]) if row[key] else None
            for key in ("electronic", "finance"):
                row[key] = row[key] == "True"
            by_id[row["id"]].append(Report(**row))
    return by_id


def known(records, cutoff):
    # Resolve repeated period ends using only versions already filed.
    seen = {}
    for r in records:
        if r.filed <= cutoff and r.end <= cutoff:
            old = seen.get(r.end)
            if not old or (r.filed, r.report) > (old.filed, old.report):
                seen[r.end] = r
    return sorted(seen.values(), key=lambda r: r.end)


def history(records, cutoff):
    available = known(records, cutoff)
    if not available or (cutoff - available[-1].end).days > 240:
        return (), "absent_or_stale"
    trail = []
    for r in reversed(available[-4:]):
        if not r.valid() or (trail and not 1 <= (trail[-1].start - r.end).days <= 31):
            break
        trail.append(r)
    if len(trail) < 2:
        return (), "short_or_irregular"
    if trail[0].late >= THRESHOLD:
        return (), "already_high"
    return tuple(reversed(trail)), "eligible"


def followup(records, cutoff):
    # Never silently skip a malformed first future report for a more convenient one.
    future = [r for r in known(records, cutoff + WINDOW)
              if 0 < (r.start - cutoff).days <= 200]
    first = min(future, key=lambda r: (r.start, r.end), default=None)
    return first if first and first.valid() else None


@dataclass(frozen=True, slots=True)
class Case:
    id: str
    trail: tuple
    outcome: Report | None

    @property
    def event(self):
        return None if self.outcome is None else int(self.outcome.late >= THRESHOLD)


def cohort(population, cutoff):
    assert cutoff + WINDOW <= SNAP_DATE
    cases = []
    exclusions = Counter()
    for key, records in sorted(population.items()):
        trail, status = history(records, cutoff)
        if not trail:
            if any(r.filed <= cutoff for r in records):
                exclusions[status] += 1
            continue
        cases.append(Case(key, trail, followup(records, cutoff)))
    return cases, dict(exclusions)
