# Duefold · Two customers. One call.

Two customers each took 16 days on average to pay. Both missed the deadline on 20% of payments due. One customer’s late payment rate had fallen from 50%. The other’s had climbed from 11%. You have time for one call before renewing their terms. **Who gets it?**

[Try Duefold](https://headache1.github.io/duefold/) · [Watch the 85-second demo](https://www.youtube.com/watch?v=jaDfnxZKrEU) · [Read the study](STUDY.md)

Duefold lets suppliers replay that decision using UK companies’ public payment reports. Pick a customer, see what each company reported next, then compare your choice with the model’s. We chose the opening example after scoring to show a mistake. **Full draw** includes 1,679 pairs in a fixed order, even when a follow-up is missing.

## Which decisions can the model change?

You can review **337 of 3,365 customers**. Start with the 303 who reported more than 20% of payments late. Another 94 reported exactly 20%. Who gets the last 34 places?

We trained a logistic model on 23,176 historical comparisons to break ties using payment history. In a retrospective test dated 31 December 2025, we asked which customer in each tied pair would later report at least 25% of payments late. We scored pairs where both outcomes were known and exactly one customer reached that threshold.

| Where we tested the model | Pairs | Correct ranking | 95% bootstrap interval |
| --- | ---: | ---: | ---: |
| All qualifying pairs | 34,080 | 68.5% | 64.5–72.5% |
| Customers tied for the last 34 places | 1,500 | 51.5% | 38.0–64.9% |

**Only 700 of the 34,080 pairs had one customer on each side of the model’s cutoff.** Switching from a fixed tie order to the model changed 21 names on the list. Four customers who later reached the threshold came in and five went out. The list caught **85 cases instead of 86**. Depending on the missing outcomes, the difference could range from two fewer to one more.

In **Findings**, choose **Give all six the same places**. Change the budget, see which customers move and compare each method with a random draw. [How the cutoff audit works](CUTOFF.md)

## Run it offline

Download and extract the repository, then open **[web/index.html](web/index.html)** in a browser. Keep the folders together. The replay uses saved rankings and needs no installation or account. The [video](media/Duefold.mp4) and [English captions](media/Duefold.en.vtt) are included.

## Reproduce the results

Use Python 3.12 and [uv](https://docs.astral.sh/uv/). Run these commands from the repository root.

```sh
uv sync --frozen
uv run --frozen python -m pytest -q
uv run --frozen python -m duefold.receipt media/example.json
uv run --frozen python -m duefold.verify
```

To check your own decision, replace `media/example.json` with the audit file you saved in the app. The last command retrains the models in a temporary directory and compares 11 files byte for byte. [Environment and rebuild details](STUDY.md#rebuild-and-verify)

[Study plan](TIES.md) · [Frozen predictions](results/locked.json) · [Results](results/ties.json) · [Earlier experiment](PROTOCOL.md)

## What the reports can tell you

The [UK payment practices dataset](data/README.md) contains company-level, self-reported figures. Companies can amend reports, and some never file a follow-up. The 25% threshold is an example for this exercise. A later report cannot tell us whether a phone call would have prevented a delay.

A false alarm could cost a buyer fair terms. A missed warning could leave a supplier short of cash. Before changing terms, check the filing against your contract and ledger, including any disputed invoices. Duefold is an educational replay and provides no credit rating or investment advice.

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
