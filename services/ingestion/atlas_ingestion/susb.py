"""Census Statistics of U.S. Businesses (SUSB): *firms* versus establishments, nation and states."""
from __future__ import annotations

import csv
import io
from datetime import date

from sector_core.settings import get_settings

from .core import ObservationRecord, Snapshot, download, http_client, sha256_file
from .naics import crosswalk, title
from .regions import STATE_FIPS

URL = "https://www2.census.gov/programs-surveys/susb/datasets/{year}/us_state_naics_detailedsizes_{year}.txt"


def default_codes() -> set[str]:
    codes = {"44-45", "721", "713", "711", "712", "531"}
    codes |= {str(e["code"]) for e in crosswalk() if e.get("primary_for_counting")}
    return codes


def parse_susb(text: str, year: int, codes: set[str] | None = None) -> list[ObservationRecord]:
    codes = codes or default_codes()
    out: list[ObservationRecord] = []
    for row in csv.DictReader(io.StringIO(text)):
        code = row["NAICS"].strip()
        if code not in codes or row["ENTRSIZE"].strip() != "01":  # 01 = all enterprise sizes
            continue
        st = row["STATE"].strip()
        region = "US" if st == "00" else st
        if region != "US" and region not in STATE_FIPS:
            continue
        common = dict(entity_type="industry", entity_key=f"naics:{code}", entity_label=title(code), region_code=region,
                      period=str(year), coverage=f"SUSB {year}, NAICS 2017 basis, employer firms; a firm is counted once per state in which it operates")
        for metric, col, unit in (("susb-firms", "FIRM", "firms"), ("susb-establishments", "ESTB", "establishments")):
            raw = row[col].strip()
            ok = raw.isdigit()
            out.append(ObservationRecord(metric=metric, unit=unit, value=float(raw) if ok else None,
                                         suppression_status="none" if ok else "suppressed_by_source", **common))
    return out


def fetch(year: int = 2021) -> Snapshot:
    url = URL.format(year=year)
    with http_client() as client:
        path = download(client, url, get_settings().raw_dir / "susb" / url.rsplit("/", 1)[-1])
    snap = Snapshot(dataset="census-susb-commercial", adapter="susb", version_label=str(year), retrieved_at=date.today(),
                    source_urls=[url], raw_checksums={path.name: sha256_file(path)})
    snap.records = parse_susb(path.read_text(encoding="latin-1"), year)
    snap.notes.append("State firm counts do not add to the national count: a multi-state firm is counted in each state.")
    return snap
