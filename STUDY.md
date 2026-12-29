# Duefold | Research notes and reproducibility

A supplier has time to review 337 customers before renewing payment terms. The 303 customers who reported more than 20% of payments late make the list first. Another 94 reported exactly 20% and tie for the last 34 places. Can their payment histories help decide whom to call?

We paired customers who reported the same percentage of late payments. When we knew both outcomes and only one customer later reported at least 25% late, the model ranked that customer first **68.5%** of the time. Among customers tied for the last places, that figure fell to **51.5%**. A fixed tie order caught 86 such cases in 337 checks. The model caught 85.

[Watch the 85-second demo](media/Duefold.mp4) · [Open the replay after extraction](web/index.html) · [Go directly to the cutoff audit](web/index.html#audit) · [Check the audit method](CUTOFF.md)

[Original study plan](PROTOCOL.md) · [Matched study plan](TIES.md) · [Locked predictions](results/locked.json) · [Results](results/ties.json) · [Follow-up diagnostics](results/diagnostics.json)

## Try the replay

Extract the repository, keep the web and media folders together and open **web/index.html** in a desktop or mobile browser. The replay uses saved rankings and runs offline without an account, server or installation. To check the original filings, you’ll need internet access. The demo includes English narration, open captions and a transcript. To retrain the models on the included data, use the Python commands below.

1. **One call.** Two customers each took 16 days on average to pay and missed the agreed deadline on 20% of payments due. Choose one to call before renewing terms. Reveal the model’s choice and check the two later filings. The model picked the wrong customer in this example.
2. **Full draw.** Try 1,679 pairs. Each company appears at most once. We grouped companies by their latest reported late share, sorted each group by a fixed hash and paired neighbours. Seven firms had no partner. A second hash determined the order of play. We kept pairs with missing outcomes. We chose the three guided examples (pairs 234, 362 and 293) after scoring, so they do not count towards your practice score. The study itself compares every possible pair within each group.
3. **Findings.** Change how many customers you can review and see who enters or leaves the list. Under *Two kinds of zero*, switch between June and December 2025. The same rule helps on one date and hurts on the other.
4. **Review desk and Backtest.** Look up filings from the three earlier dates, try a working capital example or draft a renewal note. Use only fictional details. Reloading the page clears your choices and notes.
5. **Cutoff audit.** In Findings, choose **Give all six the same places**. Set a budget of 1 to 3,365 checks. Select a method to inspect each change, compare the result with a random draw and download an audit. Your choices leave the original study unchanged.
6. **30s briefing.** Four screens walk through the opening mistake, the comparison and the resulting review list. You can pause or advance at any time.

## How often did the model rank the right customer first?

On **31 December 2025**, 3,365 companies qualified for review. Each had two to four usable consecutive reports and a late share below 25% in its latest filing. We call it a *crossing* if the share reaches at least 25% in the follow-up report. This illustrative threshold has no statutory significance. Crossing it does not mean the company defaulted.

We tracked 2,934 companies and found 305 crossings. Among the 431 unknown outcomes, 361 lacked a timely report, 48 had an invalid first report and 22 would have reused a record from the earlier test. A review still counts against the budget when the outcome is unknown.

We formed 287,757 pairs of companies with the same percentage of late payments in their latest reports. In 78,010 pairs, at least one outcome was missing. Neither company crossed in 172,985 pairs and both crossed in 2,682.

That left **34,080 informative pairs** with exactly one crossing. We gave the model a point for ranking that company first and half a point for a tie. It earned 23,358 points. The score covers only pairs with different outcomes. It cannot tell a supplier how often a call will uncover a crossing.

| Matched comparison | Informative pairs | Correct ordering | 95% interval |
|---|---:|---:|---:|
| All rates, primary | 34,080 | 68.5% | 64.5–72.5% |
| Latest 0–14% | 24,764 | 74.5% | 69.5–79.5% |
| Latest 15–24% | 9,316 | 52.6% | 47.2–57.7% |
| Latest 20%, the 10% budget boundary | 1,500 | 51.5% | 38.0–64.9% |
| Excluding 0% reports | 20,924 | 60.0% | 55.8–64.0% |

A company can appear in many pairs. For each of 2,000 bootstrap samples, we resampled companies within the 25 rate groups and recalculated the pair weights. We planned the rate bands in advance. The cutoff analysis, the check excluding zero reports and all subgroup intervals were exploratory.

The 0% group alone contributed 13,156 informative pairs. Giving each rate with informative pairs equal weight brought the score to 63.2%. Requiring filings by day 330 left 2,822 companies with known outcomes and a score of 68.6%.

The intervals hold the date, observed outcomes and fitted model fixed. They do not capture dependence between companies with a common parent, changes in reporting practices or future economic conditions.

| Method | Which places could change? | Correct ranking | Found / unknown, original rules | Found / unknown, tie-break only |
|---|---|---:|---:|---:|
| Latest rate with fixed hash | Tied places only | 50.0% by construction | 86 / 43 | 86 / 43 |
| Pairwise model | Tied places only | 68.5% | 85 / 44 | 85 / 44 |
| Original blend | Any place | 71.0% | 87 / 45 | 85 / 44 |
| Logistic regression | Any place | 69.6% | 90 / 44 | 86 / 44 |
| Recent average | Any place | 68.2% | 91 / 40 | 84 / 44 |
| Recent trend | Any place | 34.5% | 82 / 47 | 86 / 42 |

Each method gets 337 checks. *Found* counts selected companies with a documented crossing. *Unknown* counts those without a usable outcome. The latest-rate baseline earns half credit on every pair because the rates are equal. It uses a fixed hash of the company number only to decide who gets a place.

In the original comparison, four methods could rank the whole cohort. After the test, we also let each method fill only the remaining places at the cutoff. The last column shows what happened under that restriction.

At a 10% review budget, **303** companies ranked above the cutoff. Another **94** reported 20% late and tied for the last **34** places. Switching from the fixed order to the pairwise model changed 21 names on the list. Four documented crossings came in and five went out.

Some of the companies that changed places had no usable follow-up. Depending on their outcomes, the difference could range from −2 to +1 cases. We cannot conclude that the model made the list worse. A random draw within the tie would find 84.04 crossings on average across the whole list.

At 5% capacity, both the fixed order and the model found 41 cases. At 20%, the list had room for every company tied at the cutoff, so both found 141.

The original blend ranked the most pairs correctly, but the recent average found the most crossings in 337 checks. Across informative pairs, the pairwise model led the recent average by 0.37 percentage points (95% interval −2.13 to +2.98). These results give no clear reason to favour one method across budgets.

## What the last 34 places can change

**Only 700 of the 34,080 informative pairs had one company on each side of the model’s cutoff.** All of them came from the 1,500 informative pairs in the group reporting 20% late.

The model selected 10 companies that later crossed, 20 that stayed below the threshold and 4 with unknown outcomes. It left out 15 that crossed, 40 that stayed below and 5 with unknown outcomes.

Each of the 10 selected companies that crossed pairs with 40 unselected companies that stayed below 25%. The other 20 selected companies with known outcomes each pair with 15 unselected companies that crossed. That gives **10 × 40 + 20 × 15 = 700** pairs. We identified those 700 pairs from the model’s own list, so they cannot serve as an independent test set.

The model beat the half-credit baseline by 6,318 points overall (23,358 − 17,040). The entire 20% group contributed just **23** of those points (773 − 750). Almost all the model’s advantage came from groups where the order could make no difference to this list.

The recent average found 91 crossings when it could rank everyone and 84 when it could fill only the final 34 places. A five-case lead over the fixed list became a two-case shortfall. With that same restriction, all six methods found 84–86 cases.

We also tried every possible list size. The pairwise model found more crossings than the fixed order at 1,932 budgets, the same number at 960 and fewer at 473. These lists overlap. A supplier has to set a budget before seeing the outcomes.

Of the 303 companies already on the list, 75 crossed. Another 25 crossings came from the 94 tied companies. If we draw 34 names at random without replacement, the total is 75 plus a hypergeometric count.

Possible totals range from 75 to 100. The central 95% of draws yield 80–88 crossings. Of all possible draws, **40.8%** match or beat the model’s 85 and **23.8%** reach or exceed 86, the best result among the six restricted methods. These are exact odds for this set of reports. They cannot tell us how reliably the model will perform on another date.

### Would a more flexible model help?

When two companies report the same late share, that term cancels out of the difference between their linear scores. The model gives each history feature the same weight at every rate. For example, it cannot give a past crossing more weight when the latest share is low.

The original blend includes boosted trees that can learn those interactions. It ranked 71.0% of informative pairs correctly overall and 53.5% at the 20% cutoff (803 of 1,500). It found 87 crossings when it could rank everyone and 85 when it could only break the tie. Both models struggled at this cutoff. Other approaches might still extract more information from the reports.

We tested the interaction directly on two earlier dates. For each date, we trained both models on the same pairs, using only outcomes whose 450-day follow-up had elapsed. Neither fit used the December 2025 results. Each arrow runs from the original model to a version that lets the weights on payment history vary with the latest rate. We estimated each interval from 2,000 paired bootstrap samples, resampling companies within each rate group.

| 2023 close | Training through | Contrasts | All pairs | 15–24% band | At the 21% cutoff | Change at cutoff, 95% interval (pp) | Found at 10% | Unknown |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| June | Dec 2021 | 17,624 | 61.3 → 61.9% | 58.2 → 57.2% | 50.3 → 52.9% | +2.66 [−4.06, +9.11] | 83 → 81 of 298 checks | 14 → 15 |
| December | Jun 2022 | 20,752 | 62.2 → 61.8% | 59.7 → 58.7% | 54.3 → 49.0% | −5.27 [−15.61, +3.83] | 91 → 91 of 307 checks | 18 → 18 |

The estimated change at the cutoff went in opposite directions in June and December, and both intervals include zero. Letting the weights vary gave no consistent improvement in ranking or in the number of crossings found. We treat this check as exploratory because the same export prompted the question and may include overlapping companies and reports.

[Methods](CUTOFF.md) · [Numbers](results/frontier.json) · [Code](duefold/frontier.py)

## Two kinds of zero (exploratory)

Of 435 companies reporting 0% late, 64 had previously reported at least 25% late in the history we could see. Among companies with a follow-up, **29 of 55** in that group crossed again. Among those with no visible earlier crossing, **15 of 288** crossed.

We lacked outcomes for 9 companies in the first group and 83 in the second. Suppose none of those 9 crossed and all 83 did. Even then, the counts would be 29/64 versus 98/371. Rounding, changes in reporting, missing records and common ownership could all contribute to the difference. A reported zero alone cannot establish that every invoice was paid on time.

We noticed this pattern after looking at the outcomes. We gave priority to companies that reported zero after an earlier crossing. For each one we added, we removed the lowest-ranked remaining company from the latest-rate list. At a 10% budget, the changes in documented crossings were **+1, +2, −9, +9** across the four dates from June 2024 to December 2025. In 2025, the rule found nine fewer cases in June and nine more in December. December had a shorter follow-up. Before giving a company priority on that basis, a supplier could ask what changed between reports and check whether its own ledger shows the same change.

## How we kept the follow-up separate

The earlier test prompted the question about ties. We used a new decision date and excluded outcomes from the earlier test, but both studies draw on the same [UK snapshot](data/README.md). We wrote the plan locally before scoring, after seeing the export. The study was retrospective and had no external registration.

We kept the original history and eligibility rules. The first reporting period had to start 1–200 days after the decision. The snapshot allowed 350 days of follow-up, through 16 December 2026. If the report ID or the combination of company and period end matched an outcome from the earlier test, we marked the outcome unknown. We never substituted a later report or pooled these results with the earlier 450-day study.

We kept the original training dates and features. We added the average late rate in earlier reports, how often the company had crossed, how many reports we had and the year-on-year change when available. We standardised the features using training companies with known outcomes. For each crossing, we drew up to eight distinct non-crossing companies at random from the same date and late-share group. With seed 2718 this produced 23,176 pairs.

For each pair we took the difference between the two feature vectors, then reversed the order and the label. We fitted logistic regression with L2 regularisation, C=0.01 and no intercept. We use the scores only to choose which customer to call first. They do not estimate probabilities.

[The freeze step](duefold/lock.py) removes future records before constructing features, saves the decision file and records hashes of the model code and plan. [The scoring step](duefold/ties.py) checks the file against the expected digest before looking up outcomes. A match confirms that the file is unchanged. It cannot independently establish when we wrote the plan.

## Earlier study of 1,000 checks across three dates

The three held-out dates gave us 9,982 review decisions for 4,239 distinct companies. We counted a company separately each time it qualified. Of those decisions, 856 had a documented crossing and 956 had no usable follow-up.

Ranking companies by their most recent late share found 292 crossings. Picking companies uniformly at random would have found 85.76 on average. To calculate that reference value, we multiplied the number of places at each date by the share of eligible companies with a documented crossing, then summed across dates.

| Selection rule | Found | Missed | Selected without a crossing | Selected with unknown outcome |
|---|---:|---:|---:|---:|
| Duefold blend, frozen before test | 294 | 562 | 606 | 100 |
| Latest late share | 292 | 564 | 609 | 99 |
| Mean of up to four reports | 267 | 589 | 622 | 111 |
| Latest plus half the latest change | 249 | 607 | 656 | 95 |
| Regularised logistic regression | 302 | 554 | 593 | 105 |

The blend and the latest-rate rule chose the same companies for 904 checks. Of the 96 checks unique to each list, the blend found 21 crossings and the latest-rate rule found 19. Logistic regression found 302 in total. Its lead came from December 2024, when it found 101 against 89 for the latest-rate rule. It trailed by one on each of the other dates.

**How precise was the difference?** The blend found 34.35% of known crossings and the latest-rate rule found 34.11%. The paired 95% bootstrap interval for the difference ran from −1.24 to +1.63 percentage points. We held the selections fixed and resampled companies with all their dates 2,000 times. This leaves out uncertainty from retraining, shared ownership and economic shocks on other dates.

**What if the missing outcomes mattered?** A check still used a place even if we never saw the next report. We counted all unknowns unique to the blend as crossings and all unknowns unique to the other list as non-crossings, then reversed those assumptions. The resulting difference ranged from −11 to +16 cases. The records cannot tell us whether a call helped.

**Whom did each method reach?** After scoring, we found that 392 of the 856 crossings had no earlier report at or above 25% in the history we displayed. The trend rule found 100 of these in 507 checks, the latest-rate rule 70 in 297, the blend 58 in 232 and logistic regression 42 in 164. The trend rule found more of these cases by devoting more checks to this group. We kept the original 1,000 places for each method. Some companies may have crossed before our records began.

## How we reconstructed each decision

To calculate the late share, divide the number of payments that missed the agreed deadline by the total number of **payments due**. Each payment counts equally, whatever its value. Average days to pay and the share taking over 60 days use payments actually made. A customer can take longer to pay and still meet a more generous deadline. See the [UK reporting guidance](https://www.gov.uk/government/publications/business-payment-practices-and-performance-reporting-requirements/duty-to-report-guidance-to-reporting-on-payment-practices-and-performance).

- **Decision dates.** For 30 Jun 2024, 31 Dec 2024 and 30 Jun 2025, we used only reports whose periods had ended and whose filings had arrived by that date. For each company number and period end, we kept the latest filing. If two arrived on the same day, we kept the higher report ID. This approximates the effect of amendments. The export cannot show exactly which version a supplier saw at the time.
- **Eligibility.** We worked backwards through two to four consecutive reports. The latest period had to end within the preceding 240 days, with a late share below 25%. Each period had to last 150–210 days inclusive, begin 1–31 days after the previous period ended and be filed on or after its end date. We required valid percentages, payment bands totalling 100 within two percentage points and average payment times of 0–365 days. We stopped at the first invalid report or break in the sequence. Missing history gives no assurance about payment behaviour.
- **Outcome.** We took the first reported period starting 1–200 days after the decision and filed within 450 days of it. If the first candidate was invalid or none qualified, we recorded an unknown outcome. We counted a crossing when at least 25% of payments due were late. The time to the next period varies, and a missing filing can change which period we observe.
- **Training.** We trained only on known outcomes from cohorts whose 450 days of follow-up had elapsed by the training date. Features covered report timing, late share, payment bands, days to pay, contractual terms, financing, e-invoicing and changes between reports. We excluded company identifiers, names, narrative fields and future outcomes. We coded missing numeric terms as −1, capped terms at 365 and counted only explicit True flags as yes.
- **Model selection.** In three forward checks from Dec 2021 to Dec 2022, the initial blend found 338 crossings and the latest-rate rule found 356. A revision during development raised the blend’s count to 354. See [all development results](results/development.json). We then fixed the specification and trained once on 21,817 observations through the Dec 2022 decision, including 2,897 crossings. We made no updates using test outcomes between dates.
- **Blend.** Half the score comes from a prior with log odds of −3.9 + 0.16 times the latest percentage. A quarter comes from a boosted tree model whose prediction cannot fall as the latest percentage rises, holding other features fixed. The remaining quarter averages two other boosted models and standardised logistic regression. We used the score to rank customers. It has no probability calibration.
- **List size.** We multiplied the budget fraction by the number of eligible companies and rounded up. A stable hash of the company number broke ties without using outcomes.

## Sensitivity to company overlap, amended filings and ties

The blend puts half its weight on the same latest rate we used as a benchmark. Its other terms draw on several reports. Many companies tied at the cutoff, which was 21%, 21% and 20% on the three dates. We cannot isolate which feature earned a particular company a place. Of the blend’s 1,000 checks, 606 ended below the threshold and 100 had unknown outcomes. The list missed 562 documented crossings.

Did the models benefit from seeing some of the same companies in training and testing? To check, we divided the companies into five groups. We left each group out of training in turn and scored only that group. Combining those predictions gave 296 crossings at the same budget. All five fits shared the same development decisions.

The “Blend only” and “Latest only” controls count places separately on each date. After scoring, we kept the rankings fixed and checked three other ways the results might change.

- Matching versions of a follow-up by both period start and end changed three records. The counts for all five methods stayed the same.
- The 9,026 observed decisions referred to 8,992 distinct report IDs, of which 854 showed a crossing. Counting each report once left all five totals unchanged.
- In 10,000 simulated draws, we broke ties uniformly at random at each latest-rate cutoff. The central 95% of draws yielded 288–296 crossings. This range measures how much the tie order alone can change the count. It is not a confidence interval for performance.

## Data source and limitations

[UK Department for Business and Trade payment practices service](https://www.gov.uk/check-when-businesses-pay-invoices) · [Export](https://check-payment-practices.service.gov.uk/export/) · [Snapshot details](data/README.md)

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The government does not endorse this analysis.

Companies report their own figures and may amend or omit filings. The large companies in this dataset may differ from other buyers, suppliers and sectors. Company averages cannot tell you the value of an invoice, whether a customer will pay it on time or whether the business is in financial distress. This educational replay offers no credit rating, investment recommendation or estimate of losses avoided.

## Who benefits and who could be harmed?

A supplier can use the replay to see which customers a model would flag before committing working capital to new terms. A false alarm could lead a supplier to shorten a buyer’s terms unfairly. A missed warning could leave the supplier short of cash. Before changing terms, check the original filing dates, disputed invoices, contract and ledger.

We assign the same cost to every review. The exercise involves no trades, so trading fees and slippage do not enter the calculation.

## Rebuild and verify

To reproduce the research, run these commands from the extracted repository with Python 3.12 and uv. The first command installs dependencies from the package index or a populated cache.

```sh
uv sync --frozen
uv run --frozen python -m pytest -q
uv run --frozen python -m duefold.receipt media/example.json
uv run --frozen python -m duefold.verify
uv run --frozen python -m duefold.package
```

**Verify a review list.** Choose **Save audit · JSON** in the app and replace `media/example.json` in the receipt command with the file you downloaded. The Python verifier ranks companies from the frozen decision file and reads only the outcomes from the matched replay. It checks who moved, the bounds for missing outcomes and the exact number of possible draws without using the browser’s precomputed bands. A match confirms that the audit agrees with the local records. It cannot establish who created the file.

**Verify the research files.** The verification command works in a temporary directory. It retrains the original models, audits the earlier study, fits the pairwise model and repeats the matched comparison. It also reruns both follow-up analyses, including the historical interaction test. It compares seven JSON files and four browser data files byte for byte, leaving the release untouched.

We verified the release on Windows x86-64 with Python 3.12.13, NumPy 2.2.6, scikit-learn 1.7.2 and SciPy 1.18.1. Training limits each thread pool to one thread. A change in line endings or a platform difference in floating-point arithmetic can cause a digest mismatch. Keep the original locked file and the fixed data snapshot. Investigate any differences before reporting a match.

**Run individual stages.** Work in a separate copy. These commands overwrite generated files and must run in order.

- `python -m duefold.evaluate dev`
- `python -m duefold.evaluate test`
- `python -m duefold.audit`
- `python -m duefold.lock`
- `python -m duefold.ties`
- `python -m duefold.diagnostics`
- `python -m duefold.frontier`

**Build the release.** The package command creates a source ZIP, a standalone HTML file with the video embedded and a static site in release/Duefold-live with a matching ZIP. The site loads the video separately to keep the initial page smaller. The research rebuild leaves the walkthrough and transcript unchanged.
