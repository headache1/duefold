# Frozen public input

Source: UK Department for Business and Trade, [Payment practices reporting](https://check-payment-practices.service.gov.uk/export/), [CSV endpoint](https://check-payment-practices.service.gov.uk/export/csv/). Retrieved 26 December 2026 UTC, 117,456 rows, 10,351 company numbers. Latest filing date in this export was 24 December 2026.

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The government and reporting businesses have not endorsed this analysis.

The original CSV changes over time. The self-contained gzip is a projection of all rows onto 16 public fields. It omits free text, raw links and other unnecessary fields. Company labels are for identifying public reports only. Full column mapping and the original file digest are in [prepare.py](../duefold/prepare.py). Rebuild this projection only from the identical raw snapshot with `uv run --frozen python -m duefold.prepare path/to/reports.csv`. A newer download will be rejected, as updating the snapshot requires revalidating the study.

- Original CSV SHA-256 `72b9ed57401b375fed28aa235d46dd1334458eb6e5004aac25bc4516ed703f2b`
- Included gzip SHA-256 `ca7079d69d3dab77f61240af9752e8d3036d41ca45ab47277850adc5f8d7f80b`

Treat text fields as untrusted data. The app escapes names and constructs links from numeric report identifiers. No account data is needed.
