"""BEA GDP by industry and FRED adapters.

Each uses its API when a key is configured and otherwise an official keyless download: BEA's published
GDP-by-industry release workbook (table TVA105, value added) and FRED's graph CSV download. Both paths parse
official formats only; nothing is estimated. Without a key and without network access the run fails loudly.
"""
from __future__ import annotations

import csv
from datetime import date
from pathlib import Path

from sector_core.settings import get_settings

from .core import ObservationRecord, Snapshot, download, http_client, request_with_retry, sha256_file


class MissingCredential(RuntimeError):
    pass


BEA_API = "https://apps.bea.gov/api/data"
# GDP by industry, value added (table 1); industry codes from BEA's summary-level industries.
BEA_INDUSTRIES = {"44RT": "Retail trade", "531": "Real estate", "711AS": "Performing arts, spectator sports, museums, and related activities",
                  "713": "Amusements, gambling, and recreation industries", "721": "Accommodation"}


def parse_bea(payload: dict) -> list[ObservationRecord]:
    out: list[ObservationRecord] = []
    results = payload.get("BEAAPI", {}).get("Results") or {}
    if isinstance(results, list):
        results = results[0] if results else {}
    for d in results.get("Data", []):
        code = d.get("Industry")
        if code not in BEA_INDUSTRIES:
            continue
        raw = str(d.get("DataValue", "")).replace(",", "").strip()
        ok = raw.replace(".", "", 1).isdigit()
        out.append(ObservationRecord(metric="bea-value-added", entity_type="industry", entity_key=f"bea:{code}", entity_label=BEA_INDUSTRIES[code],
                                     region_code="US", period=str(d.get("Year")), unit="USD", value=float(raw) * 1e9 if ok else None,
                                     suppression_status="none" if ok else "not_available", coverage="BEA GDP by industry, value added, current dollars"))
    return out


# Keyless path: BEA's GDP-by-industry release workbook. Rows are matched on BEA's own industry titles.
BEA_RELEASE_XLSX = "https://apps.bea.gov/industry/Release/XLS/GDPxInd/ValueAdded.xlsx"
BEA_RELEASE_SHEET = "TVA105-A"  # Value Added by Industry, millions of current dollars, annual
BEA_RELEASE_TITLES = {"Retail trade": "44RT", "Real estate": "531", "Performing arts, spectator sports, museums, and related activities": "711AS",
                      "Amusements, gambling, and recreation industries": "713", "Accommodation": "721"}


def parse_bea_release(rows: list[tuple]) -> tuple[list[ObservationRecord], str | None]:
    """Rows of sheet TVA105-A. Returns records and the 'Data published ...' line. Fails loudly if the layout changes."""
    title = str(rows[0][0] or "") if rows else ""
    units = str(rows[1][0] or "") if len(rows) > 1 else ""
    if title.strip() != "Value Added by Industry" or "Millions of dollars" not in units:
        raise ValueError(f"Unexpected BEA release layout: {title!r} / {units!r}")
    published = next((str(r[0]) for r in rows[:8] if r and str(r[0] or "").startswith("Data published")), None)
    header_i = next(i for i, r in enumerate(rows) if r and str(r[0] or "").strip() == "Line")
    years = list(rows[header_i])
    out: list[ObservationRecord] = []
    seen: set[str] = set()
    for row in rows[header_i + 1:]:
        label = str(row[1] or "").strip() if len(row) > 1 else ""
        code = BEA_RELEASE_TITLES.get(label)
        if code is None or code in seen:
            continue
        seen.add(code)
        for col, year in enumerate(years):
            if col < 3 or not str(year or "").strip().isdigit():
                continue
            raw = row[col] if col < len(row) else None
            ok = isinstance(raw, int | float)
            out.append(ObservationRecord(metric="bea-value-added", entity_type="industry", entity_key=f"bea:{code}", entity_label=BEA_INDUSTRIES[code],
                                         region_code="US", period=str(year).strip(), unit="USD", value=float(raw) * 1e6 if ok else None,
                                         suppression_status="none" if ok else "not_available",
                                         coverage="BEA GDP by industry, value added, current dollars"))
    missing = set(BEA_RELEASE_TITLES.values()) - seen
    if missing:
        raise ValueError(f"BEA release is missing industries {sorted(missing)}")
    return out, published


def _fetch_bea_release() -> Snapshot:
    import openpyxl  # imported lazily: only this path needs it

    raw = get_settings().raw_dir / "bea" / date.today().isoformat()
    snap = Snapshot(dataset="bea-gdp-commercial", adapter="bea", version_label=date.today().isoformat(), retrieved_at=date.today(),
                    source_urls=[BEA_RELEASE_XLSX])
    with http_client() as client:
        path = download(client, BEA_RELEASE_XLSX, raw / "ValueAdded.xlsx")
    snap.raw_checksums["ValueAdded.xlsx"] = sha256_file(path)
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    snap.records, published = parse_bea_release([tuple(r) for r in wb[BEA_RELEASE_SHEET].iter_rows(values_only=True)])
    snap.notes.append(f"BEA GDP-by-industry release workbook, table TVA105 (annual, millions of current dollars, converted to dollars). {published or ''}".strip())
    snap.notes.append("Recent years are revised in later releases; each retrieval is a new dataset version.")
    return snap


def fetch_bea() -> Snapshot:
    key = get_settings().bea_api_key
    if not key:
        return _fetch_bea_release()
    params = {"UserID": key, "method": "GetData", "DataSetName": "GDPbyIndustry", "TableID": "1", "Frequency": "A",
              "Year": "ALL", "Industry": ",".join(BEA_INDUSTRIES), "ResultFormat": "JSON"}
    with http_client() as client:
        payload = request_with_retry(client, "GET", BEA_API, params=params).json()
    snap = Snapshot(dataset="bea-gdp-commercial", adapter="bea", version_label=date.today().isoformat(), retrieved_at=date.today(), source_urls=[BEA_API])
    snap.records = parse_bea(payload)
    return snap


FRED_API = "https://api.stlouisfed.org/fred/series/observations"
FRED_SERIES = {"MRTSSM44X72USS": "Retail and food services sales (Census MRTS)"}


FRED_COVERAGE = "Census Monthly Retail Trade Survey, seasonally adjusted, current dollars, as republished by FRED"
FRED_GRAPH_CSV = "https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}"


def parse_fred_csv(text: str, sid: str, label: str) -> list[ObservationRecord]:
    """FRED graph CSV: header 'observation_date,<SERIES_ID>' (older files use DATE); missing values are '.' or empty."""
    reader = csv.reader(text.splitlines())
    header = next(reader, None)
    if not header or len(header) < 2 or header[1].strip() != sid:
        raise ValueError(f"Unexpected FRED CSV header for {sid}: {header!r}")
    out: list[ObservationRecord] = []
    for row in reader:
        if len(row) < 2 or not row[0].strip():
            continue
        raw = row[1].strip()
        ok = raw not in (".", "")
        out.append(ObservationRecord(metric="retail-sales", entity_type="series", entity_key=f"fred:{sid}", entity_label=label,
                                     period=row[0].strip()[:7], period_type="month", unit="USD", value=float(raw) * 1e6 if ok else None,
                                     suppression_status="none" if ok else "not_available", coverage=FRED_COVERAGE))
    return out


def _fetch_fred_csv() -> Snapshot:
    raw = get_settings().raw_dir / "fred" / date.today().isoformat()
    snap = Snapshot(dataset="fred-commercial", adapter="fred", version_label=date.today().isoformat(), retrieved_at=date.today())
    with http_client() as client:
        for sid, label in FRED_SERIES.items():
            url = FRED_GRAPH_CSV.format(sid=sid)
            path: Path = download(client, url, raw / f"{sid}.csv")
            snap.source_urls.append(f"https://fred.stlouisfed.org/series/{sid}")
            snap.raw_checksums[f"{sid}.csv"] = sha256_file(path)
            snap.records.extend(parse_fred_csv(path.read_text(), sid, label))
    snap.notes.append("FRED graph CSV download (no key). MRTSSM44X72USS is the Census Bureau Monthly Retail Trade Survey series for retail trade and "
                      "food services, seasonally adjusted, millions of dollars, converted to dollars; recent months are preliminary.")
    return snap


def fetch_fred() -> Snapshot:
    key = get_settings().fred_api_key
    if not key:
        return _fetch_fred_csv()
    snap = Snapshot(dataset="fred-commercial", adapter="fred", version_label=date.today().isoformat(), retrieved_at=date.today())
    with http_client() as client:
        for sid, label in FRED_SERIES.items():
            data = request_with_retry(client, "GET", FRED_API, params={"series_id": sid, "api_key": key, "file_type": "json"}).json()
            snap.source_urls.append(f"https://fred.stlouisfed.org/series/{sid}")
            for o in data.get("observations", []):
                ok = o["value"] not in (".", "")
                snap.records.append(ObservationRecord(metric="retail-sales", entity_type="series", entity_key=f"fred:{sid}", entity_label=label,
                                                      period=o["date"][:7], period_type="month", unit="USD", value=float(o["value"]) * 1e6 if ok else None,
                                                      suppression_status="none" if ok else "not_available", coverage=FRED_COVERAGE))
    return snap
