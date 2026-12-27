# Duefold | evaluation plan

Written locally before comparing models. This is an internal plan, not an external registration. The data dictionary, date coverage, counts, ranges and duplicates were inspected first.

**Question.** Among firms whose latest report was below 25% of payments overdue under agreed terms, does a ranking using several reports find more subsequent crossings than sorting by the latest percentage, for the same number of checks?

**Unit.** A company at a June or December close. Two recent usable half-year reports required. The next target period must start strictly after the decision and within 200 days. Follow-up closes 450 days after each decision. Count a crossing if at least 25% of payments due in the target period missed agreed terms. This round threshold means one payment in four. It is a scenario choice, not an official standard. It does not mean the company has never crossed before.

**Primary.** Review ceil(10% of eligible companies) at each close. Rank before checking availability of outcomes. Compare total documented crossings found and recall among observed crossings against the most recent percentage. Report unknowns, misses, reviewed cases without a crossing and bounds for unknown outcomes. No benefit or prevention claim. Secondary comparisons at 5% and 20%, four-report mean, two-period trend, regularised logistic regression. Use a deterministic company hash for ties. Paired firm-cluster bootstrap of recall difference at fixed selections (2,000 resamples, percentile interval). This interval does not capture future shocks or retraining.

**Separation.** Begin December 2018. Development decisions Dec 2021, Jun 2022, Dec 2022. Fit at each decision using only fully matured earlier cohorts. Compare logistic, shallow boosted trees and their probability blends on development only. Select by pooled documented hits at 10%, then Brier loss. Keep a nonzero tree contribution for the proposed model, benchmark standalone logistic separately. Freeze model choice before opening Jun 2024, Dec 2024 and Jun 2025. Freeze training at Jun 2024 for all three so that no test outcomes enter training. Repeat customers are intentional. No company IDs, names or report IDs in predictors. Report a separate company-disjoint sensitivity check. Report failures and do not tune on held-out results.

**Data.** Public UK payment practices reporting export. Accessed 26 Dec 2026 UTC. Filing dates approximate availability. This single export cannot establish the historical state of deleted, corrected or backfilled reports.

## Development amendment before opening the test

The initial models yielded 320 to 338 hits against 356 by last value on development. Retain these runs in the comparison. Add a shallower tree ensemble constrained to move monotonically with the latest overdue share, its average with the original mix, and a 50% shrinkage towards a recency prior (log odds -3.9 + 0.16 times last percentage, approximately 2% to 49% across 0 to 24, informed by development). Use the same selection rule. This is adaptive exploration on development. Final results use the untouched later dates.
