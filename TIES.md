# One call | locked follow-up plan

**Question.** Two customers report the exact same percentage of payments past agreed terms. Does their earlier history help decide which customer to review? One check per pair. We predict a later reported crossing of the 25% line, not a missed individual invoice.

## What was known

This local plan precedes scoring the 31 December 2025 cohort. There is no external registration. We already know the original three test results. We explored conditional ordering, high and low score bands and improving versus worsening histories on those three dates. That suggested this question. Those dates cannot confirm it. The full export was available and profiled earlier. This is a new retrospective decision date and a new set of target records from that snapshot, not a prospective trial or a new source.

## Lock the cases before scoring

- Keep the eligibility and history rules in PROTOCOL.md. Make a queue on 31 December 2025. Score firms and save predictions without outcomes. No change to the original queue experiment.
- Use the original first period starting 1–200 days later, shortened to filings by day 350 (16 December 2026). There are insufficient days for 450. Discard later information. Allow no outcome report or company/period end reused from the original test. Count any such overlap, missing or invalid first report as unknown and never substitute the next one. Report any difference at day 330 as a sensitivity check. No combining windows.
- Use the same training decisions and 450-day training outcomes as the original model, ending in December 2022. Within one training date and exact latest percentage, match each observed crossing to up to eight distinct observed non-crossings sampled uniformly without replacement (seed 2718). Regress on standardized feature differences, with mirrored labels, no intercept and L2 regularization (C=0.01). Use the original features plus earlier mean and frequency of prior crossings, count of prior reports, and the most recent year-on-year change if available. No test selection or tuning. Rank only within ties. No calibrated probabilities.
- Commit the local plan, code and prediction hashes in the output before resolving outcomes. Ranking and sampling must be independent of future reports. Rebuilding from the same snapshot after scoring is a replication.

## One primary comparison

For each exact latest percentage (0 to 24), form **all** pairs of different companies. Among pairs with both outcomes observed and exactly one crossing, count how often the pairwise ranker puts that firm first. Score a tied model as one half. Pool by number of such pairs. The latest percentage alone is tied by construction and scores 50%. Report counts of all pairs, pairs with missing outcomes, both below, both crossing and discordant. Do not treat pairs as independent trials.

Use the 2.5th and 97.5th percentiles of 2,000 company resamples with replacement within latest-percentage groups (seed 2718). Reconstruct pair weights within each sample. A lower endpoint above 50% supports a directional signal here. The interval conditions on this date, these band sizes and the trained ranking. It omits outcome censoring, correlated companies, shifts across dates and training uncertainty.

## Secondary diagnostics

- Compare recent mean (all visible reports, including the latest), trend, original blend and logistic on the same pairs. Report a paired difference to the mean and logistic. Report equal weight per informative band, latest 15–24 only, 0–14 only, and the early filing cutoff. Explore the choice of the improving versus worsening company among exact ties with one of each. No additional confirmatory claims.
- At 5%, 10% and 20%, run a practical check. Keep descending latest percentage across the entire book. Use the learned score **only** to fill the places in a tie at the boundary. Compare the deterministic hash, expected random tie break and the other rankings. Charge every unknown a place. Give the range of the difference against the hash under worst and best assignments of unknown outcomes in exchanged places. The whole-book results take priority for any operational claim.
- Display case studies separately from the estimate. Label any outcome-selected examples. Offer an unfiltered sequence of unique-firm pairs matched on latest percentage with membership and order fixed by hash before seeing outcomes. Never exclude an unknown from that exercise. No prevented-loss claims.
