"""EIA Commercial Buildings Energy Consumption Survey (CBECS) 2018: published summary tables B1 and C1.

CBECS counts *buildings* (more than 1,000 sq ft, at least half commercial use). Its population is the whole
U.S. commercial building stock, including schools, hospitals, warehouses and religious buildings: it is
NOT the Commercial Facilities Sector, and must never be presented as such. Published tables cross-tabulate
principal building activity OR geography, not both, so the Atlas does the same.
"""
from __future__ import annotations

from datetime import date
from pathlib import Path

from sector_core.settings import get_settings

from .core import ObservationRecord, Snapshot, download, http_client, sha256_file
from .regions import CENSUS_REGIONS, DIVISIONS

B1 = "https://www.eia.gov/consumption/commercial/data/2018/bc/xls/b1.xlsx"
C1 = "https://www.eia.gov/consumption/commercial/data/2018/ce/xls/c1.xlsx"
# column index -> (metric, unit, multiplier)
B1_COLS = {1: ("cbecs-buildings", "buildings", 1000), 2: ("cbecs-floorspace", "square feet", 1e6), 3: ("cbecs-workers", "workers", 1000),
           4: ("cbecs-mean-floorspace-per-building", "square feet", 1000), 5: ("cbecs-mean-floorspace-per-worker", "square feet", 1),
           6: ("cbecs-mean-operating-hours", "hours per week", 1)}
C1_COLS = {3: ("cbecs-energy-major-fuels", "trillion Btu", 1), 5: ("cbecs-energy-electricity-site", "trillion Btu", 1),
           6: ("cbecs-energy-natural-gas", "trillion Btu", 1), 7: ("cbecs-energy-fuel-oil", "trillion Btu", 1),
           8: ("cbecs-energy-district-heat", "trillion Btu", 1)}
ACTIVITIES = ("All buildings", "Education", "Food sales", "Food service", "Health care", "Inpatient", "Outpatient", "Lodging", "Mercantile",
              "Retail (other than mall)", "Enclosed and strip malls", "Office", "Public assembly", "Public order and safety",
              "Religious worship", "Service", "Warehouse and storage", "Other", "Vacant")
COMMERCIAL_FACILITY_RELEVANT = {"Food sales", "Food service", "Lodging", "Mercantile", "Retail (other than mall)", "Enclosed and strip malls",
                                "Office", "Public assembly", "Warehouse and storage"}


def slugify(label: str) -> str:
    return label.lower().replace("(", "").replace(")", "").replace(" ", "-")


def _value(raw) -> tuple[float | None, str, str | None]:
    if isinstance(raw, int | float):
        return float(raw), "none", None
    s = str(raw or "").strip()
    if s == "Q":
        return None, "suppressed_by_source", "Q: withheld by EIA (relative standard error of 50% or more, or too few cases)"
    if s == "N":
        return None, "not_available", "N: no cases in the sample, or not applicable"
    if s.startswith("(*)"):
        return None, "not_available", "(*): value rounds to zero in the units displayed; not stored as zero"
    return None, "not_available", "No value published"


def parse_table(rows: list[tuple], cols: dict[int, tuple[str, str, float]], table: str) -> list[ObservationRecord]:
    """Rows are the 'data' sheet as tuples. Returns activity (national) and region/division (all buildings) records."""
    out: list[ObservationRecord] = []
    section = None
    divisions = set(DIVISIONS)
    for row in rows:
        label = str(row[0]).strip() if row and row[0] is not None else ""
        if not label:
            continue
        if all(c in (None, "") for c in row[1:7]):
            section = label
            continue
        region_code = None
        if label == "All buildings":
            entity, region_code = "all-buildings", "US"
        elif section == "Principal building activity" and label in ACTIVITIES:
            entity, region_code = slugify(label), "US"
        elif section and section.startswith("Census region") and label in CENSUS_REGIONS:
            entity, region_code = "all-buildings", f"R-{label}"
        elif section and section.startswith("Census region") and label in divisions:
            entity, region_code = "all-buildings", f"D-{label}"
        if region_code is None:
            continue
        for idx, (metric, unit, mult) in cols.items():
            v, status, flag = _value(row[idx] if idx < len(row) else None)
            out.append(ObservationRecord(
                metric=metric, unit=unit, entity_type="building_activity", entity_key=f"cbecs:{entity}",
                entity_label="All commercial buildings" if entity == "all-buildings" else label,
                region_code=region_code, period="2018", period_type="cycle", value=None if v is None else round(v * mult, 6),
                suppression_status=status, quality_flag=flag,
                coverage=f"CBECS 2018 {table}; U.S. commercial buildings over 1,000 sq ft (the whole commercial stock, not the CISA sector)",
                note=None if mult == 1 else "Converted from the published units (thousands or millions).", verification_status="verified"))
    return out


def read_rows(path: Path) -> list[tuple]:
    import openpyxl  # imported lazily: only the adapter needs it

    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    return [tuple(r) for r in wb["data"].iter_rows(values_only=True)]


def fetch() -> Snapshot:
    raw = get_settings().raw_dir / "cbecs"
    snap = Snapshot(dataset="eia-cbecs-2018", adapter="cbecs", version_label="2018-tables-b1-c1", retrieved_at=date.today())
    with http_client() as client:
        for url, cols, name in ((B1, B1_COLS, "Table B1"), (C1, C1_COLS, "Table C1")):
            path = download(client, url, raw / url.rsplit("/", 2)[-2] / url.rsplit("/", 1)[-1])
            snap.source_urls.append(url)
            snap.raw_checksums[f"{name}"] = sha256_file(path)
            snap.records.extend(parse_table(read_rows(path), cols, name))
    snap.notes.append("CBECS 2018 is the latest completed cycle with published consumption tables at retrieval time.")
    snap.notes.append("Published estimates are rounded; values flagged Q, N or (*) are stored as missing with the reason, never as zero.")
    return snap
