# A controlled replay of the last places

This is a follow-up analysis designed after seeing the original results. It can diagnose a policy and its sensitivity. It cannot select a new winner. The original plan, model, frozen scores and outcomes stay intact.

## Same budget, same authority

For every integer capacity K from 1 to N on 31 December 2025, first order by latest rate. Suppose A companies are strictly above the cutoff. Keep all A. Draw the last s = K − A from the M firms tied there. Compare fixed hash, frozen pair score, earlier blend, logistic regression, recent mean and trend **only inside these ties**. Resolve equal scores with the same fixed hash. For the four ordinary comparators separately show the original whole-list policy. The pair score was trained within groups and has no validated between-group scale.

Count documented crossings and missing outcomes. The incremental change relative to hash can fall by the number of exclusive missing outcomes dropped, or rise by the exclusive missing outcomes added. For H documented crossings among the M, any tie order adds from max(0, s + H − M) through min(s, H). Random order adds a hypergeometric draw with mean sH/M. Calculate its exact, discrete central 95% reference limits. Unknown outcomes use a seat and supply no documented find. These are pointwise random-order limits conditional on this file, without a multiple-testing or future-performance interpretation.

Measure how much of the original pairwise excess over half credit is located inside the decision band. At a capacity where the entire group fits, no tie order can alter membership. Within each band, count the informative comparisons that actually straddle the model's selection. Also tally capacity-by-capacity gains, equality and losses relative to hash. Adjacent budgets share nearly their entire lists. They are neither independent trials nor implied preferences over budgets.

### Exact audit of a selected list

If the selected list finds x documented crossings inside the tie, the number of equally likely subsets that match or beat it is the sum of C(H, i) × C(M − H, s − i) from i = x through min(H, s), skipping impossible choices. The denominator is C(M, s). The browser uses integer arithmetic for both counts. The displayed percentage is rounded. The [receipt verifier](duefold/receipt.py) recomputes the counts in Python and checks the changed company numbers against an independent full sort. It uses the frozen scores and the same recorded outcomes. The original hash is a consistency check. No secret or digital signature is involved.

For straddling pairs let p and n count the selected positives and negatives inside the boundary group. Let P and N count their counterparts outside the list within that same group. The count pN + nP excludes every unknown outcome. A model defines its own partition, so this descriptive count is not a fresh accuracy measure.

## Can the latest percentage change the history weights?

Use two historical decision dates between the original development and test dates, 30 June and 31 December 2023. They share the snapshot and can share firms or reports with other analyses. These retrospective checks have 450 days of follow-up. They are not fresh confirmatory data.

At each date train only on earlier decision cohorts with 450 days already elapsed. Compute each training input from reports filed by its own decision. Fit the original mirrored logistic differences and a second model with the **same sampled pairs**, standardisation, seed, C, and no intercept. In the second model append the standardised difference vector multiplied by (latest percentage − 12) / 12. The resulting weights may change linearly across the 0–24 range. No search over knots, penalties or outcomes. Score before resolving each follow-up. Compare all informative ties, the 15–24 band, the 10% cutoff band, and finds and unknowns at that capacity. Resample companies within rates for paired differences in ordering, conditional on the fitted models. Retain both dates and both fits regardless of direction. Never apply the new fit to the December 2025 cohort.
