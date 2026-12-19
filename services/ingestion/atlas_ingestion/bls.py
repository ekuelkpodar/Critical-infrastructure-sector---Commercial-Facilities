"""BLS Current Employment Statistics (national, seasonally adjusted) via the keyless Public Data API v2."""
from __future__ import annotations

from datetime import date

from sector_core.settings import get_settings

from .core import ObservationRecord, Snapshot, http_client, request_with_retry

API = "https://api.bls.gov/publicAPI/v2/timeseries/data/"
# series id -> (entity_key, label)
SERIES = {
    "CES4200000001": ("naics:44-45", "Retail trade"),
    "CES7072100001": ("naics:721", "Accommodation"),
    "CES7071000001": ("naics:71", "Arts, entertainment, and recreation"),
    "CES7071100001": ("naics:711", "Performing arts and spectator sports"),
    "CES7071200001": ("naics:712", "Museums, historical sites, and similar institutions"),
    "CES7071300001": ("naics:713", "Amusements, gambling, and recreation"),
    "CES5553100001": ("naics:531", "Real estate"),
}


def parse_bls(payload: dict) -> tuple[list[ObservationRecord], list[str]]:
    records: list[ObservationRecord] = []
    notes: list[str] = [str(x) for x in payload.get("message", [])]
    for series in payload.get("Results", {}).get("series", []):
        sid = series["seriesID"]
        if sid not in SERIES:
            continue
        key, label = SERIES[sid]
        if not series.get("data"):
            notes.append(f"{sid}: no data returned")
        for d in series.get("data", []):
            if not d["period"].startswith("M") or d["period"] == "M13":
                continue
            raw = d["value"].strip()
            texts = [f.get("text", "") for f in d.get("footnotes", []) if f and f.get("text")]
            missing = raw in ("", "-")
            records.append(ObservationRecord(
                metric="ces-employment", entity_type="industry", entity_key=key, entity_label=label, region_code="US",
                period=f"{d['year']}-{d['period'][1:]}", period_type="month", unit="employees",
                value=None if missing else float(raw) * 1000,
                suppression_status="not_available" if missing else "none",
                quality_flag=("; ".join(texts)[:60] or None),
                coverage=f"BLS CES series {sid}, all employees, seasonally adjusted", verification_status="verified"))
    return records, notes


def fetch(start_year: int | None = None, end_year: int | None = None) -> Snapshot:
    end_year = end_year or date.today().year
    start_year = start_year or end_year - 9  # keyless requests return at most ten years
    snap = Snapshot(dataset="bls-ces-commercial", adapter="bls", version_label=date.today().isoformat(), retrieved_at=date.today(),
                    source_urls=[f"https://data.bls.gov/timeseries/{sid}" for sid in SERIES])
    body = {"seriesid": list(SERIES), "startyear": str(start_year), "endyear": str(end_year)}
    if get_settings().bls_api_key:
        body["registrationkey"] = get_settings().bls_api_key
    with http_client(60) as client:
        payload = request_with_retry(client, "POST", API, json=body).json()
    if payload.get("status") != "REQUEST_SUCCEEDED":
        raise RuntimeError(f"BLS API did not succeed: {payload.get('status')} {payload.get('message')}")
    snap.records, snap.notes = parse_bls(payload)
    snap.notes.append("Employment converted from thousands to persons. Recent months are preliminary and are revised by BLS.")
    return snap
