"""Project a pinned official export onto a narrow, auditable set of public fields."""
import csv
import gzip
import hashlib
import io
import re
import sys
from pathlib import Path

SOURCE = "https://check-payment-practices.service.gov.uk/export/csv/"
SHA256 = "72b9ed57401b375fed28aa235d46dd1334458eb6e5004aac25bc4516ed703f2b"
ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT = ROOT / "data" / "reports.csv.gz"
FIELDS = {
    "report": "Report Id", "id": "Company number", "name": "Company",
    "start": "Start date", "end": "End date", "filed": "Filing date",
    "late": "% Invoices not paid within agreed terms",
    "days": "Average time to pay", "fast": "% Invoices paid within 30 days",
    "middle": "% Invoices paid between 31 and 60 days",
    "slow": "% Invoices paid later than 60 days",
    "short": "Shortest (or only) standard payment period",
    "long": "Longest standard payment period", "maximum": "Maximum contractual payment period",
    "electronic": "E-Invoicing offered", "finance": "Supply-chain financing offered",
}


def prepare(path):
    with open(path, "rb") as raw:
        if hashlib.file_digest(raw, "sha256").hexdigest() != SHA256:
            raise ValueError("Source changed. Keep the pinned snapshot for this study.")
    csv.field_size_limit(2_000_000)
    buf = io.StringIO(newline="")
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(FIELDS)
    with open(path, encoding="utf-8-sig", newline="") as raw:
        for r in csv.DictReader(raw):
            assert re.fullmatch("[A-Za-z0-9]{8}", r["Company number"])
            writer.writerow([r[k] for k in FIELDS.values()])
    with gzip.GzipFile(str(SNAPSHOT), "wb", mtime=0) as out:
        out.write(buf.getvalue().encode())


if __name__ == "__main__":
    prepare(sys.argv[1])
