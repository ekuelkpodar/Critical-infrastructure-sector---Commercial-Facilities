"""Server-side disclosure controls applied to every public query, export, graph traversal and retrieval.

Public availability of a source does not make every combination of its data appropriate to republish.
These rules are deliberately conservative and are enforced in code, not in the UI.
"""
from __future__ import annotations

from typing import Any

from sqlalchemy import and_

from .publication import PUBLIC_CLASSIFICATIONS
from .settings import get_settings

# Geographic levels the platform will publish statistics for. Anything finer (county, place,
# coordinates, facility) is rejected at ingestion and at query time.
ALLOWED_GEO_LEVELS = ("nation", "region", "division", "state")

# Entity types that may carry public statistical observations. There is intentionally no "facility".
ALLOWED_OBSERVATION_ENTITIES = (
    "industry", "sector", "subsector", "series", "dataset", "building_activity", "construction_type", "energy_source",
)

# Field names that must never appear in a public payload, whatever their source.
FORBIDDEN_PUBLIC_FIELDS = frozenset({
    "latitude", "longitude", "lat", "lon", "lng", "coordinates", "street_address", "address",
    "facility_name", "facility_id", "site_name", "parcel_id", "floor_plan", "floor_plans", "access_points",
    "camera_locations", "guard_schedule", "guard_posts", "blind_spots", "real_time_occupancy", "occupancy_live",
    "security_posture", "security_rating", "vulnerability", "vulnerabilities", "network_diagram", "ip_address",
    "credentials", "password", "password_hash", "assessment_responses", "inventory_quantity",
})


def public_filter(model: Any):
    """SQL condition selecting only rows that may appear in public output."""
    return and_(model.status == "published", model.classification.in_(PUBLIC_CLASSIFICATIONS))


def is_public(record: Any) -> bool:
    return getattr(record, "status", None) == "published" and getattr(record, "classification", None) in PUBLIC_CLASSIFICATIONS


def cell_is_disclosable(reporting_units: int | None) -> bool:
    """Minimum group size rule for platform-computed aggregates."""
    return reporting_units is not None and reporting_units >= get_settings().min_cell_size


def scrub(payload: Any) -> Any:
    """Recursively remove forbidden fields from an outgoing payload (defence in depth)."""
    if isinstance(payload, dict):
        return {k: scrub(v) for k, v in payload.items() if k.lower() not in FORBIDDEN_PUBLIC_FIELDS}
    if isinstance(payload, list):
        return [scrub(v) for v in payload]
    return payload


def find_forbidden(payload: Any, path: str = "") -> list[str]:
    """Return paths of forbidden fields in a payload (used by tests and export checks)."""
    hits: list[str] = []
    if isinstance(payload, dict):
        for k, v in payload.items():
            p = f"{path}.{k}" if path else str(k)
            if str(k).lower() in FORBIDDEN_PUBLIC_FIELDS:
                hits.append(p)
            hits.extend(find_forbidden(v, p))
    elif isinstance(payload, list):
        for i, v in enumerate(payload):
            hits.extend(find_forbidden(v, f"{path}[{i}]"))
    return hits
