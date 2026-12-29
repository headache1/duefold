# Who gets the last places on the list?

With 337 checks, a supplier can review 34 of the 94 companies reporting 20% late. How much can the result change just by choosing different names from those 94?

We asked this question after seeing the original results. The audit shows how sensitive a list is to the order we use to break a tie. We kept the original plan, model, scores and outcomes intact. We cannot use this analysis to declare a new winner.

## Give every method the same choice

For 31 December 2025 we tried every list size K from 1 to N, the number of eligible companies. We sorted companies by their latest late payment rate, highest first. We kept all A companies above the cutoff. That left s = K − A places for the M companies tied at the cutoff.

Six methods filled those places. One used a fixed hash of company numbers. The others used the frozen pair score, the original blend, logistic regression, the recent average or the recent trend. The same hash settled any remaining ties. When the whole group fits, changing the order cannot change the list.

We also show what happens when the blend, logistic regression, average and trend can rank everyone. We trained the pair model within groups of equal rates. We have no evidence that its scores are comparable across groups.

## How much can the total change?

We count a documented crossing when a selected company later reports at least 25% of payments late. A missing outcome still uses a place. We count it separately.

To compare a method with the fixed order, look at the companies that changed places. For the lower bound, subtract one from the observed difference for each dropped company with a missing outcome. For the upper bound, add one for each newly selected company with a missing outcome. Companies on both lists cancel out.

Suppose the tied group contains H documented crossings. Filling s places can add as few as max(0, s + H − M) crossings or as many as min(s, H). Drawing uniformly without replacement gives a hypergeometric count with mean sH/M. The shaded band uses the exact central 95% limits of that discrete distribution, plus the crossings already on the list. It describes one budget and these filings. It makes no adjustment for testing many budgets and says nothing about future performance.

We counted how often each method found more, as many or fewer crossings than the fixed order. Adjacent budgets share most of their names. These counts cannot tell a supplier which budget to choose, and the comparisons are dependent.

## Check a particular list

If the method finds x documented crossings inside the tie, how many random draws would do at least as well? For each i from x through min(H, s), count the ways to choose i crossings and s − i other companies. Add up C(H, i) × C(M − H, s − i), skipping impossible choices. Divide by C(M, s), the number of ways to fill the places.

The browser counts both quantities with integers and rounds only the displayed percentage. The [Python verifier](duefold/receipt.py) repeats the calculation from the frozen scores and recorded outcomes. It sorts the full list independently to check which company numbers changed. The hash checks consistency. It uses no secret and cannot authenticate the file’s author.

## Which pairs span the cutoff?

We measured how much of the model’s advantage over half credit came from the entire group at the cutoff. Even in that group, two companies may both make the list or both miss it.

To count pairs with one company on each side, let p and n be the selected companies that crossed and stayed below 25%, respectively. Let P and N be the corresponding counts among companies left out of the same group. The number of informative pairs across the cutoff is pN + nP. This excludes all unknown outcomes. Each model determines which pairs span its own cutoff, so the count cannot serve as an independent accuracy test.

## Should payment history carry more weight at some rates?

We also examined 30 June and 31 December 2023, between the original development and test dates. Both checks use the same export with 450 days of follow-up. Companies and reports can overlap with the other analyses, so we treat these results as exploratory.

At each date we trained only on earlier cohorts whose 450 days had elapsed. We used only the reports available at each training decision. Both logistic models used the same sampled pairs, mirrored differences, standardisation, seed and regularisation parameter C. Neither included an intercept.

The second model also included each standardised difference multiplied by (latest percentage − 12) / 12. This lets the weights vary linearly across rates from 0% to 24%. We kept that specification fixed, with no search over knots or penalties.

We scored each model before checking the follow-up reports. We compared rankings across all informative ties, in the 15–24% band and at the cutoff for a 10% budget. At that budget we also counted documented crossings and unknowns. To estimate paired differences in ranking, we resampled companies within each rate group while holding both fitted models fixed. We kept both fits on both dates and left the December 2025 predictions unchanged.
