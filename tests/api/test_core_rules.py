"""Publication workflow, roles, disclosure rules and ingestion validation (no HTTP)."""
from types import SimpleNamespace

import pytest

from sector_core import disclosure
from sector_core import publication as pub


def rec(status="draft", classification=pub.PUBLIC_STATISTICAL):
    return SimpleNamespace(status=status, classification=classification)


def test_workflow_cannot_skip_steps():
    r = rec()
    with pytest.raises(pub.WorkflowError):
        pub.transition(r, "published", "administrator")
    for step in ("validated", "reviewed", "approved", "published"):
        pub.transition(r, step, "administrator")
    assert r.status == "published"


def test_only_administrator_publishes_and_reviewer_reviews():
    r = rec("approved")
    with pytest.raises(pub.WorkflowError):
        pub.transition(r, "published", "reviewer")
    r2 = rec("validated")
    with pytest.raises(pub.WorkflowError):
        pub.transition(r2, "reviewed", "research_contributor")
    pub.transition(r2, "reviewed", "reviewer")


@pytest.mark.parametrize("cls", [pub.PRIVATE_ORGANIZATIONAL, pub.RESTRICTED, pub.REJECTED])
def test_non_public_classifications_can_never_be_published(cls):
    with pytest.raises(pub.WorkflowError):
        pub.transition(rec("approved", cls), "published", "administrator")
    assert not disclosure.is_public(rec("published", cls))


def test_roles_are_capabilities_not_a_simple_ladder():
    assert pub.has_role("administrator", "reviewer")
    assert pub.has_role("organization_assessment_user", "registered_learner")
    assert not pub.has_role("research_contributor", "organization_assessment_user")
    assert not pub.has_role("registered_learner", "organization_assessment_user")
    assert not pub.has_role(None, "registered_learner")
    assert not pub.has_role("made-up", "public")


def test_minimum_cell_size_and_geography():
    assert not disclosure.cell_is_disclosable(None)
    assert not disclosure.cell_is_disclosable(2)
    assert disclosure.cell_is_disclosable(3)
    assert "county" not in disclosure.ALLOWED_GEO_LEVELS and "facility" not in disclosure.ALLOWED_GEO_LEVELS


def test_scrub_removes_forbidden_fields_recursively():
    field = sorted(disclosure.FORBIDDEN_PUBLIC_FIELDS)[0]
    payload = {"ok": 1, field: "x", "nested": [{field: "y", "keep": 2}]}
    assert disclosure.find_forbidden(payload)
    clean = disclosure.scrub(payload)
    assert clean == {"ok": 1, "nested": [{"keep": 2}]}
    assert not disclosure.find_forbidden(clean)


def test_observation_record_rejects_non_finite_values():
    from atlas_ingestion.core import ObservationRecord
    with pytest.raises(ValueError):
        ObservationRecord(metric="establishments", entity_type="industry", entity_key="naics:44-45", period="2023", value=float("nan"), unit="establishments")
    assert ObservationRecord(metric="establishments", entity_type="industry", entity_key="naics:44-45", period="2023", value=None, unit="establishments").value is None


def test_validation_rejects_unknown_metric_and_fine_geography(seeded):
    from atlas_ingestion.core import ObservationRecord, validate_records
    from sector_core.db import session_scope
    good = ObservationRecord(metric="establishments", entity_type="industry", entity_key="naics:44-45", period="2023", value=10, unit="establishments")
    unknown = good.model_copy(update={"metric": "not-a-metric"})
    county = good.model_copy(update={"region_code": "48201"})          # a county FIPS: finer than the platform publishes
    facility = good.model_copy(update={"entity_type": "facility", "entity_key": "site-1"})
    with session_scope() as s:
        valid, report = validate_records(s, [good, good, unknown, county, facility])
    assert len(valid) == 1, report
    assert report["rows_rejected"] == 4


def _request(peer: str, headers: dict[str, str]):
    from starlette.requests import Request
    raw = [(k.lower().encode(), v.encode()) for k, v in headers.items()]
    return Request({"type": "http", "method": "GET", "path": "/api/v1/overview", "headers": raw, "client": (peer, 50000)})


def test_rate_limit_key_trusts_only_the_proxy_nearest_the_api():
    from atlas_api.deps import client_ip, is_internal_render

    # a browser request rewritten by the web tier: keyed on the right-most forwarded address, never the left (spoofable) one
    r = _request("127.0.0.1", {"x-forwarded-host": "atlas.example", "x-forwarded-for": "6.6.6.6, 203.0.113.9"})
    assert client_ip(r) == "203.0.113.9" and not is_internal_render(r)
    # rewritten without a forwarded address: one shared bucket, still limited
    r = _request("127.0.0.1", {"x-forwarded-host": "atlas.example"})
    assert client_ip(r) == "proxied:127.0.0.1" and not is_internal_render(r)
    # the web tier's own server render: exempt from the general limit (it is cached)
    assert is_internal_render(_request("127.0.0.1", {}))
    # an untrusted peer cannot speak for anyone and is never treated as an internal render
    r = _request("198.51.100.7", {"x-forwarded-for": "10.0.0.1"})
    assert client_ip(r) == "198.51.100.7" and not is_internal_render(_request("198.51.100.7", {}))


def test_in_flight_requests_stay_below_the_connection_pool():
    # Sync endpoints keep their connection until the response is serialized in a second worker thread. If more requests
    # run at once than the pool holds, every thread can wait for a connection held by a request waiting for a thread.
    import inspect

    from atlas_api.main import Guard, app
    from sector_core.db import get_session
    from sector_core.settings import get_settings

    s = get_settings()
    assert s.max_concurrent_requests < s.db_pool_size + s.db_max_overflow
    assert any(mw.cls is Guard for mw in app.user_middleware)
    assert inspect.isasyncgenfunction(get_session)
