"""Commercial Facilities statistical logic shared by the public API.

Two ideas govern every number computed here:

1. A CISA subsector is a policy grouping of *facilities*; NAICS classifies *establishments*. The versioned
   crosswalk (``classification_crosswalks``) records which codes approximate each subsector and marks at most
   one subsector per code as ``primary_for_counting``. A subsector "footprint" adds only that subsector's
   primary codes, and the sector footprint adds the subsector footprints, so no establishment is counted twice.
   Primary codes are disjoint (none is an ancestor of another), which the test suite checks.
2. A footprint is *derived* arithmetic on ingested observations. If any component is suppressed or not
   published for the period, the total is ``None`` (shown as an em dash) and the missing components are
   listed - a partial sum is never presented as a total.

Programs are never mixed: a CBP footprint uses only CBP observations, a QCEW footprint only QCEW.
"""
from __future__ import annotations

from collections import defaultdict
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from atlas_analytics import observations as obs
from sector_core import models as m

PROGRAMS: dict[str, dict[str, Any]] = {
    "cbp": {"dataset": "census-cbp-commercial", "label": "County Business Patterns",
            "metrics": {"establishments": "establishments", "employment": "employment", "payroll": "annual-payroll"}},
    "qcew": {"dataset": "bls-qcew-commercial", "label": "Quarterly Census of Employment and Wages (private ownership, annual averages)",
             "metrics": {"establishments": "qcew-establishments", "employment": "qcew-employment", "payroll": "qcew-total-wages"}},
}

# Editorial context mapping (Applied Insight), not a crosswalk: building-activity and construction categories that
# *relate* to each subsector. CBECS and C30 categories are broader than any subsector, so these are shown as
# context with their own labels and are never added into a subsector footprint.
SUBSECTOR_CONTEXT: dict[str, dict[str, list[str]]] = {
    "retail": {"cbecs": ["cbecs:mercantile", "cbecs:retail-other-than-mall", "cbecs:enclosed-and-strip-malls"],
               "c30": ["c30:multi-retail", "c30:shopping-center", "c30:shopping-mall"]},
    "lodging": {"cbecs": ["cbecs:lodging"], "c30": ["c30:lodging"]},
    "real-estate": {"cbecs": ["cbecs:office", "cbecs:enclosed-and-strip-malls"], "c30": ["c30:office", "c30:shopping-center"]},
    "public-assembly": {"cbecs": ["cbecs:public-assembly", "cbecs:religious-worship"],
                        "c30": ["c30:performance-meeting-center", "c30:social-center"]},
    "entertainment-and-media": {"cbecs": ["cbecs:public-assembly"], "c30": ["c30:movie-theater-studio", "c30:theme-amusement-park"]},
    "sports-leagues": {"cbecs": ["cbecs:public-assembly"], "c30": ["c30:sports"]},
    "gaming": {"cbecs": [], "c30": ["c30:amusement-and-recreation"]},
    "outdoor-events": {"cbecs": [], "c30": []},
}
CONTEXT_NOTE = ("Related building and construction categories are broader than the subsector (for example CBECS 'Public assembly' "
                "also covers libraries and gyms, and C30 'Amusement and recreation' covers far more than gaming). They are context, "
                "not subsector statistics.")


def crosswalk(db: Session, subsector: str | None = None) -> list[m.ClassificationCrosswalk]:
    q = select(m.ClassificationCrosswalk).where(m.ClassificationCrosswalk.subject_type == "subsector")
    if subsector:
        q = q.where(m.ClassificationCrosswalk.subject_slug == subsector)
    return list(db.scalars(q.order_by(m.ClassificationCrosswalk.subject_slug, m.ClassificationCrosswalk.id)))


def crosswalk_row(c: m.ClassificationCrosswalk) -> dict[str, Any]:
    return {"subsector": c.subject_slug, "system": c.system, "code": c.code, "title": c.title, "version": c.version,
            "match_quality": c.match_quality, "primary_for_counting": c.primary_for_counting, "inclusion": c.inclusion_rationale,
            "exclusion": c.exclusion_rationale, "overlap": c.overlap_handling, "effective_from": c.effective_from,
            "effective_to": c.effective_to, "evidence": c.evidence or []}


def primary_codes(db: Session) -> dict[str, list[str]]:
    out: dict[str, list[str]] = defaultdict(list)
    for c in crosswalk(db):
        if c.primary_for_counting:
            out[c.subject_slug].append(c.code)
    return dict(out)


def _values(db: Session, program: str, measure: str, region: str, period: str | None) -> tuple[dict[str, m.StatisticalObservation], str | None]:
    p = PROGRAMS[program]
    metric = p["metrics"][measure]
    rows = obs.fetch(db, metric=metric, region=region, dataset=p["dataset"])
    if not rows:
        return {}, None
    if period is None:
        period = max(r.period for r in rows)
    return {r.entity_key.split(":", 1)[1]: r for r in rows if r.period == period}, period


def footprint(db: Session, program: str = "cbp", measure: str = "establishments", region: str = "US",
              period: str | None = None, subsectors: list[str] | None = None) -> dict[str, Any] | None:
    """Sum crosswalk-primary codes per subsector (and for the sector) for one program, measure, region and period."""
    codes = primary_codes(db)
    vals, period = _values(db, program, measure, region, period)
    if not vals:
        return None
    sample = next(iter(vals.values()))
    per: list[dict[str, Any]] = []
    sector_total, sector_missing = 0.0, []
    for slug in subsectors or sorted(codes):
        comps, total, missing = [], 0.0, []
        for code in codes.get(slug, []):
            o = vals.get(code)
            v = o.value if o is not None else None
            comps.append({"code": code, "label": o.entity_label if o else code, "value": v,
                          "suppression_status": o.suppression_status if o else "not_available"})
            if v is None:
                missing.append(code)
            else:
                total += v
        per.append({"subsector": slug, "value": None if missing or not comps else total, "missing": missing, "components": comps})
        if missing or not comps:
            sector_missing += missing or [f"{slug}: no codes"]
        else:
            sector_total += total
    prov = obs.provenance(sample)
    return {
        "program": program, "program_label": PROGRAMS[program]["label"], "measure": measure, "unit": sample.unit,
        "metric": prov["metric"], "region": region, "period": period, "subsectors": per,
        "sector": {"value": None if sector_missing else sector_total, "missing": sector_missing},
        "derived": True,
        "definition": ("Sum of the NAICS codes the crosswalk marks primary_for_counting for each subsector, from one statistical program. "
                       "An approximation of the subsector's establishment base: NAICS classifies businesses by primary activity, not "
                       "facilities. Blank when any component is suppressed or not published for the period."),
        "provenance": prov | {"metric": None},
    }


def context(db: Session, subsector: str) -> dict[str, Any]:
    regions = obs.region_names(db)
    ctx = SUBSECTOR_CONTEXT.get(subsector, {"cbecs": [], "c30": []})
    cbecs = []
    for key in ctx["cbecs"]:
        for metric in ("cbecs-buildings", "cbecs-floorspace", "cbecs-energy-major-fuels"):
            o = obs.latest(db, metric, key, with_value=False)
            if o is not None:
                cbecs.append(obs.full(o, regions))
    c30 = []
    for key in ctx["c30"]:
        rows = obs.fetch(db, metric="construction-spending", entity_key=key, region="US")
        if rows:
            last = [r for r in rows if r.value is not None][-1:] or rows[-1:]
            c30.append({"latest": obs.full(last[0], regions),
                        "series": [{"period": r.period, "value": r.value, "suppression_status": r.suppression_status} for r in rows[-60:]]})
    return {"cbecs": cbecs, "construction": c30, "note": CONTEXT_NOTE}
