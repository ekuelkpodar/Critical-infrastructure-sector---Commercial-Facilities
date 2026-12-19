"""BLS Quarterly Census of Employment and Wages: annual averages, private ownership, nation and states.

QCEW counts establishments covered by unemployment insurance. It is a different program from CBP and is
stored under its own metrics (never merged into one series). Location quotients are published by BLS.
"""
from __future__ import annotations

import csv
import io
from datetime import date

from .core import ObservationRecord, RateLimiter, Snapshot, http_client, request_with_retry
from .naics import crosswalk, title
from .regions import STATE_FIPS

URL = "https://data.bls.gov/cew/data/api/{year}/a/industry/{code}.csv"
FIELDS = (
    ("qcew-establishments", "annual_avg_estabs", "establishments"),
    ("qcew-employment", "annual_avg_emplvl", "employees"),
    ("qcew-total-wages", "total_annual_wages", "USD"),
    ("qcew-avg-annual-pay", "avg_annual_pay", "USD"),
    ("qcew-employment-lq", "lq_annual_avg_emplvl", "ratio"),
)


def default_codes() -> list[str]:
    codes = ["44-45", "721", "7211", "713", "7132", "711", "712", "531"]
    for e in crosswalk():
        if e.get("primary_for_counting") and e["code"] not in codes:
            codes.append(str(e["code"]))
    return codes


def parse_qcew(text: str, code: str) -> list[ObservationRecord]:
    """Parse one annual-by-industry CSV (all areas) into nation/state private-ownership records."""
    out: list[ObservationRecord] = []
    seen: set[str] = set()
    year = None
    for row in csv.DictReader(io.StringIO(text)):
        if row["own_code"] != "5" or row["industry_code"] != code:
            continue
        area = row["area_fips"]
        if area == "US000":
            region = "US"
        elif area.endswith("000") and area[:2] in STATE_FIPS:
            region = area[:2]
        else:
            continue  # counties, MSAs and other sub-state areas are never ingested
        year = row["year"]
        seen.add(region)
        undisclosed = row["disclosure_code"].strip() == "N"
        lq_undisclosed = row.get("lq_disclosure_code", "").strip() == "N"
        for metric, col, unit in FIELDS:
            hidden = lq_undisclosed if metric.endswith("lq") else undisclosed
            raw = (row.get(col) or "").strip()
            value = None if hidden or raw == "" else float(raw)
            out.append(ObservationRecord(
                metric=metric, unit=unit, entity_type="industry", entity_key=f"naics:{code}", entity_label=title(code),
                region_code=region, period=year, value=value,
                suppression_status="suppressed_by_source" if value is None else "none",
                coverage="QCEW annual average, private"))
    return out


def fetch(years: tuple[int, ...] = (2019, 2020, 2022, 2024), codes: list[str] | None = None) -> Snapshot:
    codes = codes or default_codes()
    snap = Snapshot(dataset="bls-qcew-commercial", adapter="qcew", version_label=date.today().isoformat(), retrieved_at=date.today())
    limiter = RateLimiter(3)
    with http_client(90) as client:
        for year in years:
            for code in codes:
                url = URL.format(year=year, code=code.replace("-", "_"))
                limiter.wait()
                try:
                    text = request_with_retry(client, "GET", url).text
                except Exception as exc:
                    snap.notes.append(f"{year} {code}: not published for this year ({type(exc).__name__}); not loaded")
                    continue
                snap.source_urls.append(url)
                snap.records.extend(parse_qcew(text, code))
    snap.notes.append("Private ownership (own_code 5), annual averages; sub-state areas discarded at parse time.")
    return snap
