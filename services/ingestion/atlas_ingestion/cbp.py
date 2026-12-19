"""Census County Business Patterns: Commercial Facilities NAICS industries, nation and states (bulk files).

The Census Data API now requires a key, so this adapter uses the keyless bulk "complete" downloads.
CBP counts *establishments* with paid employees (mid-March employment, annual payroll). It is not a count
of buildings or of firms.
"""
from __future__ import annotations

import csv
import io
import zipfile
from datetime import date

from sector_core.settings import get_settings

from .core import ObservationRecord, Snapshot, download, http_client, sha256_file
from .naics import extract_codes, title
from .regions import STATE_FIPS

BASE = "https://www2.census.gov/programs-surveys/cbp/datasets/{year}/cbp{yy}{geo}.zip"
# Verified against the files: CBP 2017-2023 all publish NAICS 2017 codes (2023 still has 442, 452 and 515, not 449, 455 and 516).
NAICS_VINTAGE = {2017: "NAICS 2017", 2019: "NAICS 2017", 2021: "NAICS 2017", 2022: "NAICS 2017", 2023: "NAICS 2017"}
# NAICS 2022 codes whose scope is *identical* to a single NAICS 2017 code (Census concordance, one-to-one). Only these are
# carried across vintages; codes that were split or merged (for example the 2022 retail restructure) stay not_available.
EXACT_2017_EQUIVALENT = {"5161": "5151"}
NOISE = {"G": "noise infusion under 2%", "H": "noise infusion 2% to under 5%", "J": "noise infusion 5% or more",
         "D": "withheld by source", "S": "withheld by source (quality)", "N": "not available"}
METRICS = (("establishments", "establishments"), ("employment", "employees"), ("annual-payroll", "USD"))


def _clean(code: str) -> str:
    c = code.replace("/", "").replace("-", "").strip()
    return "44-45" if c == "44" else c


def parse_cbp(text: str, year: int, national: bool, codes: list[str] | None = None) -> list[ObservationRecord]:
    """Parse one CBP complete file into observation records (pure function; unit-tested)."""
    wanted = set(codes or extract_codes())
    vintage = NAICS_VINTAGE.get(year, "NAICS")
    alias = {old: new for new, old in EXACT_2017_EQUIVALENT.items() if new in wanted} if vintage == "NAICS 2017" else {}
    reader = csv.DictReader(io.StringIO(text))
    reader.fieldnames = [f.lower() for f in (reader.fieldnames or [])]
    cov = f"CBP {year}, {NAICS_VINTAGE.get(year, 'NAICS')} basis"
    out: list[ObservationRecord] = []
    present: set[tuple[str, str]] = set()
    in_file: set[str] = set()
    for row in reader:
        code = _clean(row["naics"])
        reported_as = None
        if code in alias:
            reported_as, code = code, alias[code]
        if code not in wanted or row.get("lfo", "-") != "-":
            continue
        region = "US" if national else row["fipstate"].zfill(2)
        if region != "US" and region not in STATE_FIPS:
            continue
        present.add((region, code))
        in_file.add(code)
        common = dict(entity_type="industry", entity_key=f"naics:{code}", entity_label=title(code),
                      region_code=region, period=str(year), coverage=cov,
                      note=(f"Reported in CBP {year} under NAICS 2017 code {reported_as}, which has the same scope as NAICS 2022 {code}."
                            if reported_as else None))

        def flag(col: str, _row=row) -> str | None:
            f = (_row.get(col) or "").strip()
            return f"{f}: {NOISE.get(f, 'source flag')}" if f else None

        def num(col: str, _row=row) -> float | None:
            v = (_row.get(col) or "").strip()
            return float(v) if v not in ("", "N", "D") else None

        out.append(ObservationRecord(metric="establishments", value=num("est"), unit="establishments",
                                     suppression_status="none" if num("est") is not None else "suppressed_by_source", **common))
        for metric, col, fcol, unit, scale in (("employment", "emp", "emp_nf", "employees", 1), ("annual-payroll", "ap", "ap_nf", "USD", 1000)):
            f = (row.get(fcol) or "").strip()
            v = num(col)
            withheld = f in ("D", "S") or v is None
            out.append(ObservationRecord(
                metric=metric, unit=unit, quality_flag=flag(fcol),
                value=None if withheld else v * scale,
                suppression_status="suppressed_by_source" if withheld else "none", **common))
    for code in sorted(wanted):
        regions = ["US"] if national else list(STATE_FIPS)
        if code not in in_file:
            # The code does not exist in this NAICS vintage (for example 2022 retail codes before CBP 2023).
            for reg in regions:
                for metric, unit in METRICS:
                    out.append(ObservationRecord(
                        metric=metric, unit=unit, entity_type="industry", entity_key=f"naics:{code}", entity_label=title(code),
                        region_code=reg, period=str(year), value=None, suppression_status="not_available", coverage=cov,
                        note=f"Code not published in CBP {year} ({NAICS_VINTAGE.get(year, 'NAICS')} basis)."))
            continue
        if national:
            continue
        for fips in STATE_FIPS:
            if (fips, code) not in present:
                # CBP omits cells with fewer than three establishments. Record them as suppressed - never as zero.
                for metric, unit in METRICS:
                    out.append(ObservationRecord(
                        metric=metric, unit=unit, entity_type="industry", entity_key=f"naics:{code}", entity_label=title(code),
                        region_code=fips, period=str(year), value=None, suppression_status="suppressed_by_source", coverage=cov,
                        note="No row published for this state and industry: either no establishments or too few to publish. The file does not distinguish the two."))
    return out


def fetch(national_years: tuple[int, ...] = (2019, 2021, 2022, 2023), state_years: tuple[int, ...] = (2023,)) -> Snapshot:
    raw = get_settings().raw_dir / "cbp"
    snap = Snapshot(dataset="census-cbp-commercial", adapter="cbp", version_label=date.today().isoformat(), retrieved_at=date.today())
    jobs = [(y, "us", True) for y in national_years] + [(y, "st", False) for y in state_years]
    with http_client() as client:
        for year, geo, national in jobs:
            url = BASE.format(year=year, yy=str(year)[2:], geo=geo)
            path = download(client, url, raw / f"cbp{year}{geo}.zip")
            snap.source_urls.append(url)
            snap.raw_checksums[path.name] = sha256_file(path)
            with zipfile.ZipFile(path) as zf:
                text = zf.read(zf.namelist()[0]).decode("latin-1")
            snap.records.extend(parse_cbp(text, year, national))
    snap.notes.append("Extracted the NAICS 2022 nodes in data/seeds/taxonomy.yaml. Payroll converted from $1,000 to dollars.")
    snap.notes.append("CBP 2017-2023 use NAICS 2017; retail and broadcasting codes restructured in NAICS 2022 are marked not_available, except 5161, which is identical in scope to NAICS 2017 code 5151 and is carried from it with a note.")
    return snap
