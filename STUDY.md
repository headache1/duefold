# Duefold | Research notes and reproducibility

**The model separated tied customers 68.5% of the time when only one crossed the line. At the exact point where a supplier had to stop checking, the figure fell to 51.5%.** The new list found one fewer case in 337 checks.

[Watch the 85-second demo](media/Duefold.mp4) · [Open the replay after extraction](web/index.html) · [Go directly to the cutoff audit](web/index.html#audit) · [Check the audit method](CUTOFF.md)

[Original study plan](PROTOCOL.md) · [Matched study plan](TIES.md) · [Locked predictions](results/locked.json) · [Results](results/ties.json) · [Follow-up diagnostics](results/diagnostics.json)

## Start with a decision

Download and extract the repository. Open **web/index.html** in a modern desktop or mobile browser. Keep the web and media directories together. The walkthrough has English narration, open captions and a text transcript. The interactive replay works independently of the film. No server, credentials, installation or network needed for the replay. Public filing links need internet access. All rankings are precomputed. The separate Python rebuild trains the models from the included data.

1. **One call.** You sell to two customers. Both reported 20% past agreed terms and averaged 16 days to pay. Before renewing terms, choose one for a check. Reveal the two later reports and the model’s choice. The first example shows a miss. Open the filing links to check the figures.
2. **Full draw.** Browse 1,679 disjoint pairs. We grouped companies by the exact latest percentage, sorted by a fixed hash and paired neighbours. Seven firms had no partner. A second hash orders the pairs. All outcomes, including missing ones, remain in the draw. The three guided examples (pairs 234, 362 and 293) were picked after scoring, so the practice tally excludes them. The quantitative study uses every possible pair within each rate.
3. **Findings.** Change the review budget. Open the list at the cutoff to see exactly who moves. Try June and December 2025 under *Two kinds of zero*. The same intervention has opposite effects.
4. **Review desk and Backtest.** Explore the earlier three dates. Find companies, check filings, try a fictional working-capital example and prepare a renewal note. Use fictional notes only. The app keeps choices and notes in memory until reload.
5. **Cutoff audit.** In Findings, click **Give all six the same places**. Choose any number of checks from 1 to 3,365. Select a row to see individual changes, the exact random-order comparison and a downloadable audit for that choice. Changing this local budget leaves the initial study intact.
6. **30s briefing.** Four timed screens summarise the problem, a specific mistake, the matched comparison and its impact on the list. Pause or step at any time.

## What a good ordering score can hide

On **31 December 2025**, 3,365 companies had two to four usable consecutive reports, with fewer than 25% of payments due missing agreed terms in the most recent one. A subsequent reported rate of at least 25% is a crossing. The threshold represents a scenario, with no statutory or default implication. We tracked 2,934 outcomes, including 305 crossings. Of the other 431, 361 lacked a timely report, 48 had an invalid first report and 22 reused an earlier test target. Unknowns consume review slots.

We compared every pair with the same reported late share. Out of 287,757 pairs, 78,010 lacked at least one outcome, 172,985 had neither cross and 2,682 had both cross. The other **34,080** tell us whether a ranking put the crossing first. We counted 23,358 correct orderings for the pairwise ranker. A tie earns half a point. Each company can appear in many pairs. This conditional measure cannot tell a supplier how often any particular call will find a crossing.

| Matched comparison | Informative pairs | Correct ordering | 95% interval |
|---|---:|---:|---:|
| All rates, primary | 34,080 | 68.5% | 64.5–72.5% |
| Latest 0–14% | 24,764 | 74.5% | 69.5–79.5% |
| Latest 15–24% | 9,316 | 52.6% | 47.2–57.7% |
| Latest 20%, the 10% budget boundary | 1,500 | 51.5% | 38.0–64.9% |
| Excluding 0% reports | 20,924 | 60.0% | 55.8–64.0% |

The primary interval used 2,000 company resamples within the 25 rate groups, rebuilding pair weights in each sample. Band splits were planned. The boundary and zero-removal checks and all subgroup intervals are descriptive follow-ups. The 0% group alone accounted for 13,156 informative pairs. Giving each informative percentage equal weight gave 63.2%. Moving the filing limit to day 330 yielded 68.6% with 2,822 tracked companies. These intervals condition on one date, measured outcomes and a fixed fit. They cannot account for a shared parent company, changes in reporting or future economic conditions.

| Method | Original authority | Correct on informative ties | Found / unknown, original | Found / unknown, tie-break only |
|---|---|---:|---:|---:|
| Latest rate with fixed hash | Tie-break at cutoff only | 50.0% by construction | 86 / 43 | 86 / 43 |
| Pairwise model | Tie-break at cutoff only | 68.5% | 85 / 44 | 85 / 44 |
| Original blend | Ranks full cohort | 71.0% | 87 / 45 | 85 / 44 |
| Logistic regression | Ranks full cohort | 69.6% | 90 / 44 | 86 / 44 |
| Recent average | Ranks full cohort | 68.2% | 91 / 40 | 84 / 44 |
| Recent trend | Ranks full cohort | 34.5% | 82 / 47 | 86 / 42 |

All lists use 337 places. The last column is a post-test policy control. The pair statistic uses the latest percentage alone for the fixed baseline, so all within-rate comparisons get half credit. The hash resolves membership only.

At 10%, **303** companies sat above the cutoff. Another **94** tied at 20% late for the last **34** places. Switching from a fixed company-number hash to the pairwise model exchanged 21 names each way. Four documented crossings came in and five went out. The difference could be −2 to +1 if missing results were resolved at the extremes. A uniformly random order within the tie gives 84.04 total expected finds. The observed one-case drop does not establish harm. At 5% capacity both orders found 41. At 20% all firms at the cutoff fit, so both found 141.

The other models rank the entire cohort by their own scores. The recent average alone nearly matched the new pairwise score. The estimated pairwise advantage over that average was 0.37 percentage points (95% interval −2.13 to +2.98). The original blend scored highest on pairs. The average found the most crossings in 337 checks. This is evidence to test decisions where the list changes. It does not establish a winning model.

## What the last 34 places can change

**Only 700 of 34,080 informative pairs straddled the pairwise model’s cutoff.** There were 1,500 informative pairs at 20% late. Within that group the model selected 10 documented crossings, 20 documented non-crossings and 4 unknowns. Outside the list were 15 crossings, 40 non-crossings and 5 unknowns. Only 10 × 40 + 20 × 15 = 700 informative comparisons placed one firm on each side. This is a description of the realised list. It does not make those 700 pairs an independent test set.

The pair model earned 6,318 points above half credit overall (23,358 − 17,040). Just **23** of those net points came from the entire 20% group (773 − 750). A strong overall ordering can come almost entirely from decisions that never arise at this budget.

**Who can move matters.** The recent average found 91 when free to replace anyone. It found 84 with control over just the last 34 places. The apparent five-case advantage over the fixed list became a two-case deficit. Under the same restriction all six methods found 84–86. Across all integer capacities the pair score was ahead of fixed order at 1,932, level at 960 and behind at 473. These nested lists overlap. A supplier has a particular capacity and cannot pick a favourable one after seeing outcomes.

Of the 303 firms fixed above the cutoff, 75 crossed. The 94 tied firms supplied 25 documented crossings. A blind draw of 34 therefore yields 75 plus a hypergeometric count. Any ordering can yield 75–100 documented finds. The central 95% of random orders spans 80–88. **40.8%** of possible draws reach at least the model’s 85. **23.8%** reach 86, matching or beating the best observed count among the six restricted policies. These fractions describe random ordering of this one set of reports. They do not measure deployment reliability.

### Does a linear model explain the failure?

In a same-rate contrast the latest percentage cancels from the linear difference. Other history features share weights across rates, with no explicit latest-rate × history term. The original blend includes boosted trees that can learn interactions. It scored 71.0% overall and 53.5% at the 20% tie (803 of 1,500), finding 87 by reordering the full book and 85 on the same places. Weak ordering here occurred in both families. Neither result establishes that the data contain no further signal.

We then isolated the interaction on two earlier, retrospective dates. Each fit used only labels whose 450-day follow-up had elapsed. Arrows compare the original specification with the same contrasts plus rate-dependent history weights. Neither new fit saw the December 2025 study. Intervals use 2,000 paired within-rate company resamples per date.

| 2023 close | Training through | Contrasts | All pairs | 15–24% band | At the 21% cutoff | Change at cutoff, 95% interval (pp) | Found at 10% | Unknown |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| June | Dec 2021 | 17,624 | 61.3 → 61.9% | 58.2 → 57.2% | 50.3 → 52.9% | +2.66 [−4.06, +9.11] | 83 → 81 of 298 checks | 14 → 15 |
| December | Jun 2022 | 20,752 | 62.2 → 61.8% | 59.7 → 58.7% | 54.3 → 49.0% | −5.27 [−15.61, +3.83] | 91 → 91 of 307 checks | 18 → 18 |

The intervals include zero. The extra interaction did not consistently improve ordering or total finds here. The original data export informed the question and can contain overlapping firms and reports. These are exploratory diagnostics. [Methods](CUTOFF.md) · [Numbers](results/frontier.json) · [Code](duefold/frontier.py)

## Two kinds of zero · exploratory

Of 435 companies reporting 0% late, 64 showed a rate of at least 25% earlier in their visible history. Among those tracked, **29 of 55** later reached the line again, compared with **15 of 288** in the other group. Unknown outcomes numbered 9 and 83 respectively. Even assigning every missing case against the split gives 29/64 versus 98/371. These are comparisons of filings. Reporting changes, rounding, missing information or common ownership could contribute. A zero cannot establish that every invoice was paid on time.

We discovered this split after opening the data. Moving all zero reporters with that earlier history to the front displaces exactly the same number of lowest-ranked selected companies under the latest-rate rule. At 10% capacity the change in documented crossings was **+1, +2, −9, +9** from June 2024 to December 2025. The last date uses shorter follow-up. One apparent success would be a poor basis for automating the rule. A useful question for a renewal meeting is what changed between filings and whether the supplier’s own ledger agrees.

## How the second study stays separate

The earlier test motivated the tie question. The follow-up uses a new decision date and disjoint outcome records in the same previously available [UK snapshot](data/README.md). Its plan was written locally before scoring. There is no external registration or prospective collection. History and eligibility retain the original rules. The reporting period must start within 1–200 days after the decision. Only 350 days of follow-up fit comfortably within the snapshot, through 16 December 2026. We kept the first period only and withheld reused report IDs or company-period ends. Results from the earlier 450-day study remain separate.

The paired model uses the same training dates and features as the original, adding explicit prior averages, crossing frequency, history length and annual change. We standardised features on observed training firms and formed 23,176 same-date, same-rate contrasts, drawing at most eight different controls per positive within the group. Logistic regression fits mirrored differences with L2 regularisation, C=0.01, no intercept and seed 2718 for sampling. The difference between two scores determines the call. They are not probabilities. [The freeze step](duefold/lock.py) drops future records before building the inputs, stores the decision file and records hashes of the model code and plan. [The scoring step](duefold/ties.py) checks the expected digest before resolving the outcomes. The digest records consistency, not independent proof of when the plan was written.

## Earlier study · 1,000 checks over three dates

Across three held-out dates, 9,982 company-date decisions covered 4,239 distinct companies. Of these decisions, 856 had a documented crossing and 956 lacked a usable follow-up. The same company can recur. All positive counts below are company-date observations.

**Sorting by the latest late share did most of the work.** It found 292 crossings, against 85.76 expected under uniform random selection. The latter is the sum over dates of slots × observed crossings ÷ eligible companies. It is a contextual reference, not a fitted benchmark.

| Selection rule | Found | Missed | Selected without a crossing | Selected with unknown outcome |
|---|---:|---:|---:|---:|
| Duefold blend, frozen before test | 294 | 562 | 606 | 100 |
| Latest late share | 292 | 564 | 609 | 99 |
| Mean of up to four reports | 267 | 589 | 622 | 111 |
| Latest plus half the latest change | 249 | 607 | 656 | 95 |
| Regularised logistic regression | 302 | 554 | 593 | 105 |

**A two-case gap does not establish a better ranking.** Duefold and the latest share agreed on 904 checks. Among the 96 slots each used differently, Duefold found 21 crossings and the latest share found 19. Logistic regression found 302, including 101 versus 89 for the latest share in December 2024. It trailed by one on each other date. There is no evidence here of a dependable winner.

- The blend found 34.35% of known crossings versus 34.11% for the latest share. The paired 95% bootstrap interval for the difference was −1.24 to +1.63 percentage points. It resamples firms with all their dates 2,000 times at fixed selections. It cannot measure shocks across new dates, shared parent companies or retraining uncertainty.
- Untracked outcomes consume slots. If every unknown exclusive to one list crossed and none exclusive to the other did, the difference could range from −11 to +16 cases. The historical exercise cannot tell whether calling a customer helped.
- The choice changes **who gets checked**. In a post-test breakdown, 392 of the 856 crossings had no earlier breach of the 25% mark in the displayed history. The trend rule found 100 of these in 507 such reviews. The latest share found 70 in 297, the blend 58 in 232 and logistic 42 in 164. The trend rule reached more of these crossings by spending more checks on this group. These are counts under the original 1,000 slots, not separately optimised subgroups. Earlier unseen breaches are possible.

## How the replay works

Late means the percentage **by count of payments due** that missed the agreed deadline. The average number of days and share taking over 60 days refer to payments made. A long agreed term can be met on time, and a short one can be missed. See the [UK reporting guidance](https://www.gov.uk/government/publications/business-payment-practices-and-performance-reporting-requirements/duty-to-report-guidance-to-reporting-on-payment-practices-and-performance).

- **Decision.** On 30 Jun 2024, 31 Dec 2024 and 30 Jun 2025 take records ending and filed by that day. Keep the latest filing for each company number and period end, breaking same-day ties by higher report ID. This approximates amendments. The export does not establish which versions were visible in the past.
- **Eligibility.** Require two to four consecutive usable reports with the latest end no more than 240 days old. A period lasts 150–210 days inclusive, starts 1–31 days after the previous end, and is filed on or after its end. Require valid percentage fields, payment bands adding to 100 within two points, and average days in 0–365. Stop at an invalid or discontinuous report. A latest late share of 25% or above is outside the early-warning question. Absence is never a clean bill of health.
- **Outcome.** Use the earliest reported period starting 1–200 days after that close, as filed within 450 days of the close. An invalid first candidate or no candidate gives an unknown outcome. A crossing is a late share of at least 25%. The cutoff is an illustrative one-in-four scenario, not a government threshold, default or probability of non-payment. The forecast horizon varies, and a missing report may shift which period is observed.
- **Training.** Only cohorts with 450 days of follow-up by the training date contribute observed labels. No identifiers, company names, narrative fields or future outcomes enter features. The model sees timing, late share, payment bands, days, contractual terms, financing and e-invoicing indicators, and changes across reports. Missing numeric terms use −1, terms above 365 are clipped, and only explicit True flags count as yes.
- **Selection.** Development used three forward checks from Dec 2021 to Dec 2022. The initial blend found 338 cases versus 356 by last value. After a development-only amendment, the selected model found 354. See [all development results](results/development.json). We froze the choice and trained once on 21,817 observed rows through the Dec 2022 decision, including 2,897 crossings. No test labels were used to update the model between dates.
- **Blend.** Half the score is a recency prior with log odds −3.9 + 0.16 times the latest percentage. One quarter is a boosted tree model constrained to be monotone in the latest percentage with other features fixed. The rest averages two other boosted models and standardised logistic regression. This is a ranking signal, not a calibrated probability. Each method takes the ceiling of the budget times the cohort size. Ties use a stable hash of company number. No tie rule sees outcomes.

## Checks that could have changed the conclusion

The original blend deliberately anchors half its score to the recent share. Its other terms use multiple reports. The latest-share cut fell at 21%, 21% and 20% across dates, where many companies tied. This helps explain why a simple ranking is a hard comparator. We have not isolated what caused a given selection. Of 1,000 blend reviews, 606 ended below the threshold and 100 were untracked. A screen can also miss sudden deterioration. It left 562 known crossings outside the shortlist.

Separately training without each of five company groups and scoring only that excluded group gave 296 hits at the same budget. This tests identity overlap for model fitting. The development choices were shared across groups.

For the controls labelled “Blend only” and “Latest only”, review slots are counted separately at each date. After opening the test, we examined sensitivity without changing rankings. Matching follow-up versions by both start and end changed three records, leaving all five hit counts unchanged. Of 9,026 observed decisions, 8,992 had distinct target report IDs and 854 distinct reports crossed. Counting each identified report only once left the five hit counts unchanged. A simulation of uniform tie-breaking at each latest-share boundary gave a central 95% range of 288–296 hits over 10,000 draws. This is tie sensitivity, not a confidence interval for performance.

## Source and boundaries

[UK Department for Business and Trade payment practices service](https://www.gov.uk/check-when-businesses-pay-invoices) · [Export](https://check-payment-practices.service.gov.uk/export/) · [Snapshot details](data/README.md)

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). No government endorsement. Companies self-report and may amend or omit filings. Large reporting entities need not represent other customers, suppliers or sectors. An aggregate cannot predict an individual invoice, measure its value or prove financial distress. Verify the dates, disputed amounts, contract terms and your own ledger before acting. This is an educational historical comparison. It does not rate credit, recommend investments, or estimate avoided losses.

## Who benefits and who could be harmed?

A supplier can check whether a model changes which customers warrant a review before tying working capital to new terms. A false alarm could unfairly shorten a buyer’s terms. A missed crossing could leave a supplier exposed to a cash shortfall. Verify the dated filing, disputes, contract and actual ledger before changing terms. A review slot has uniform cost here. No trades or asset returns are modelled, so trading fees and slippage do not enter the comparison.

## Rebuild and verify

The web app works on its own. For the research pipeline use Python 3.12 and uv. Install dependencies from the package index or a populated cache. Run from the extracted directory.

```sh
uv sync --frozen
uv run --frozen python -m pytest -q
uv run --frozen python -m duefold.receipt media/example.json
uv run --frozen python -m duefold.verify
uv run --frozen python -m duefold.package
```

**Check any choice.** Select **Save audit · JSON** in the app. Replace `media/example.json` in the receipt command with the downloaded file. The Python verifier sorts the whole book from the fixed decision file and reads only the follow-ups from the matched replay. It checks membership changes, missing-outcome bounds and exact subset counts independently of the browser’s precomputed bands. It verifies internal agreement with local records. A valid file does not prove who created it.

The verification command trains the original models, audits the earlier study, trains the pairwise ranker, rebuilds the matched experiment and both subsequent diagnostics including the historical ablation in a temporary directory, and compares seven JSON and four browser data files byte for byte. It does not overwrite the release. The release was verified on Windows x86-64 with Python 3.12.13, NumPy 2.2.6, scikit-learn 1.7.2 and SciPy 1.18.1. The training steps limit thread pools to one. Platform-dependent floating-point variation or changed line endings may trigger the strict digest check. Keep the original locked file. Inspect discrepancies before claiming a match. The data snapshot remains fixed.

For individual stages use `python -m duefold.evaluate dev`, `python -m duefold.evaluate test`, `python -m duefold.audit`, `python -m duefold.lock`, `python -m duefold.ties`, `python -m duefold.diagnostics` and `python -m duefold.frontier` in that order in a scratch copy. These regenerate the artefacts in place. The package command produces a standalone HTML with the film embedded, source ZIP and a static site in release/Duefold-live with a matching site ZIP. The site uses a separate video file to keep initial page size down. The walkthrough and transcript are presentation assets outside the computational rebuild.
