"""Adapters for sources that need an API key or are blocked from this environment (BEA, FRED).

They are implemented and parse official response formats, but they refuse to run without a key. Nothing is
estimated in their place: the UI lists the dataset as not available with the reason.
"""
from __future__ import annotations

from datetime import date

from sector_core.settings import get_settings

from .core import ObservationRecord, Snapshot, http_client, request_with_retry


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


def fetch_bea() -> Snapshot:
    key = get_settings().bea_api_key
    if not key:
        raise MissingCredential("BEA requires a free API key: set ATLAS_BEA_API_KEY (https://apps.bea.gov/API/signup/).")
    params = {"UserID": key, "method": "GetData", "DataSetName": "GDPbyIndustry", "TableID": "1", "Frequency": "A",
              "Year": "ALL", "Industry": ",".join(BEA_INDUSTRIES), "ResultFormat": "JSON"}
    with http_client() as client:
        payload = request_with_retry(client, "GET", BEA_API, params=params).json()
    snap = Snapshot(dataset="bea-gdp-commercial", adapter="bea", version_label=date.today().isoformat(), retrieved_at=date.today(), source_urls=[BEA_API])
    snap.records = parse_bea(payload)
    return snap


FRED_API = "https://api.stlouisfed.org/fred/series/observations"
FRED_SERIES = {"MRTSSM44X72USS": "Retail and food services sales (Census MRTS)"}


def fetch_fred() -> Snapshot:
    key = get_settings().fred_api_key
    if not key:
        raise MissingCredential("FRED requires an API key: set ATLAS_FRED_API_KEY. (fred.stlouisfed.org was also refused by this environment's network policy.)")
    snap = Snapshot(dataset="fred-commercial", adapter="fred", version_label=date.today().isoformat(), retrieved_at=date.today())
    with http_client() as client:
        for sid, label in FRED_SERIES.items():
            data = request_with_retry(client, "GET", FRED_API, params={"series_id": sid, "api_key": key, "file_type": "json"}).json()
            snap.source_urls.append(f"https://fred.stlouisfed.org/series/{sid}")
            for o in data.get("observations", []):
                ok = o["value"] not in (".", "")
                snap.records.append(ObservationRecord(metric="retail-sales", entity_type="series", entity_key=f"fred:{sid}", entity_label=label,
                                                      period=o["date"][:7], period_type="month", unit="USD", value=float(o["value"]) * 1e6 if ok else None,
                                                      suppression_status="none" if ok else "not_available"))
    return snap
