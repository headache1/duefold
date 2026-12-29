# UK payment reports used in this study

We used the UK Department for Business and Trade’s [Payment practices reporting](https://check-payment-practices.service.gov.uk/export/) service. The [CSV export](https://check-payment-practices.service.gov.uk/export/csv/) we retrieved on 26 December 2026 UTC contained 117,456 rows for 10,351 company numbers. The latest filing was dated 24 December 2026.

Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The government and reporting businesses have not endorsed this analysis.

The original CSV changes over time. The included gzip file keeps 16 public fields from every row. We left out free text, raw links and other fields the study does not use. Company names help identify the source reports. You can check the column mapping and the original file digest in [prepare.py](../duefold/prepare.py). To rebuild the file from the original CSV, run `uv run --frozen python -m duefold.prepare path/to/reports.csv`. The script rejects a different CSV. Changing the data would require a new validation of the study.

- Original CSV SHA-256 `72b9ed57401b375fed28aa235d46dd1334458eb6e5004aac25bc4516ed703f2b`
- Included gzip SHA-256 `ca7079d69d3dab77f61240af9752e8d3036d41ca45ab47277850adc5f8d7f80b`

Treat text fields as untrusted data. The app escapes names and constructs links from numeric report identifiers. No account data is needed.
