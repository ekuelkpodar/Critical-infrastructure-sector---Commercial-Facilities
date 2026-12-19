"""Census Value of Construction Put in Place (C30): private nonresidential categories, monthly SAAR."""
from __future__ import annotations

from datetime import date, datetime
from pathlib import Path

from sector_core.settings import get_settings

from .core import ObservationRecord, Snapshot, download, http_client, sha256_file

URL = "https://www.census.gov/construction/c30/xlsx/privsatime.xlsx"
MONTHS = {m: i for i, m in enumerate(("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"), start=1)}
# Header text -> entity slug. Matched against the header row so a column move is detected, not misread.
CATEGORIES = {
    "Lodging": "lodging", "Office": "office", "Commercial (inc. Farm)": "commercial", "Multi-retail": "multi-retail",
    "Shopping center": "shopping-center", "Shopping mall": "shopping-mall", "Amusement and recreation": "amusement-and-recreation",
    "Theme/amusement park": "theme-amusement-park", "Sports": "sports", "Fitness": "fitness",
    "Performance/meeting center": "performance-meeting-center", "Social center": "social-center", "Movie theater/studio": "movie-theater-studio",
}


def _norm(h) -> str:
    text = " ".join(str(h or "").replace("\n", " ").split()).rstrip("0123456789 ").strip()
    return text.replace("/ ", "/").lower()


def _period(cell) -> tuple[str, bool] | None:
    if isinstance(cell, datetime | date):
        return f"{cell.year}-{cell.month:02d}", False
    s = str(cell or "").strip()
    prelim = s.endswith("p")
    s = s.rstrip("p").strip()
    try:
        mon, yy = s.split("-")
        year = int(yy) + (1900 if int(yy) > 50 else 2000)
        return f"{year}-{MONTHS[mon[:3]]:02d}", prelim
    except (ValueError, KeyError):
        return None


def parse_c30(rows: list[tuple], start: str = "2015-01") -> list[ObservationRecord]:
    header_idx = next(i for i, r in enumerate(rows[:15]) if r and any(_norm(c) == "lodging" for c in r))
    header = [_norm(c) for c in rows[header_idx]]
    cols = {}
    for name, slug in CATEGORIES.items():
        if _norm(name) not in header:
            raise ValueError(f"C30 layout changed: column {name!r} not found")
        cols[header.index(_norm(name))] = (slug, name)
    out: list[ObservationRecord] = []
    for row in rows[header_idx + 1:]:
        p = _period(row[0]) if row else None
        if p is None:
            continue
        period, prelim = p
        if period < start:
            continue
        for idx, (slug, name) in cols.items():
            raw = row[idx] if idx < len(row) else None
            ok = isinstance(raw, int | float)
            out.append(ObservationRecord(
                metric="construction-spending", entity_type="construction_type", entity_key=f"c30:{slug}", entity_label=name,
                region_code="US", period=period, period_type="month", unit="USD",
                value=float(raw) * 1e6 if ok else None, suppression_status="none" if ok else "not_available",
                quality_flag="preliminary" if prelim else None,
                coverage="Census C30, private construction, seasonally adjusted annual rate", verification_status="verified"))
    return out


def read_rows(path: Path) -> list[tuple]:
    import openpyxl

    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    return [tuple(r) for r in wb[wb.sheetnames[0]].iter_rows(values_only=True)]


def fetch() -> Snapshot:
    path = get_settings().raw_dir / "c30" / f"privsatime-{date.today().isoformat()}.xlsx"
    with http_client() as client:
        download(client, URL, path)
    snap = Snapshot(dataset="census-c30-commercial", adapter="construction", version_label=date.today().isoformat(), retrieved_at=date.today(),
                    source_urls=[URL], raw_checksums={path.name: sha256_file(path)})
    snap.records = parse_c30(read_rows(path))
    snap.notes.append("Millions of dollars at a seasonally adjusted annual rate, converted to dollars. Recent months are preliminary and revised monthly.")
    return snap
