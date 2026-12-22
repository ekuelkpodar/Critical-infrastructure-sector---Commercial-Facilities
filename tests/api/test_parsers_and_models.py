"""Ingestion parsers (pure functions), simulations, calculators and assessment scoring."""
from datetime import datetime

import pytest

from atlas_analytics import finance
from atlas_analytics.assessment import score
from atlas_ingestion.bls import SERIES, parse_bls
from atlas_ingestion.cbecs import B1_COLS, parse_table
from atlas_ingestion.cbp import parse_cbp
from atlas_ingestion.construction import CATEGORIES, parse_c30
from atlas_ingestion.keyed import BEA_RELEASE_TITLES, parse_bea_release, parse_fred_csv
from atlas_ingestion.qcew import parse_qcew
from atlas_ingestion.susb import parse_susb
from atlas_simulation.models import MODELS, compare, parameter_schema, run_model, sensitivity

# ----------------------------------------------------------------------------- CBP
CBP = """fipstate,naics,lfo,emp_nf,emp,qp1_nf,qp1,ap_nf,ap,est
48,721///,-,G,250000,G,1,G,9000000,5100
48,72111/,-,G,200000,G,1,G,8000000,4000
48,721110,-,G,200000,G,1,G,8000000,4000
48,721120,-,D,0,D,0,D,0,20
48,721///,C,G,100,G,1,G,1,5
48,311///,-,G,5,G,1,G,1,9
48,5151//,-,G,9000,G,1,G,500000,300
"""


def test_cbp_parser_keeps_crosswalk_codes_and_marks_withheld_cells_missing():
    rows = parse_cbp(CBP, 2023, national=False, codes=["721", "721110", "721120", "5161", "455"])
    assert rows and not any(r.entity_key == "naics:311" for r in rows)          # food manufacturing is not a crosswalk code
    tx = [r for r in rows if r.region_code == "48"]
    est = [r for r in tx if r.metric == "establishments" and r.entity_key == "naics:721"]
    assert len(est) == 1 and est[0].value == 5100           # the legal-form sub-row (lfo=C) is not double counted
    emp = [r for r in tx if r.metric == "employment" and r.entity_key == "naics:721120"]
    assert emp and emp[0].value is None and emp[0].suppression_status == "suppressed_by_source"   # withheld is missing, never zero
    pay = [r for r in tx if r.metric == "annual-payroll" and r.entity_key == "naics:721"]
    assert pay[0].value == 9_000_000 * 1000                 # published in $1,000
    # states the file omits are recorded as withheld-by-source, never zero and never dropped
    absent = [r for r in rows if r.region_code == "01" and r.entity_key == "naics:721"]
    assert absent and all(r.value is None and r.suppression_status == "suppressed_by_source" for r in absent)


def test_cbp_carries_only_exact_naics_equivalents_across_vintages():
    rows = parse_cbp(CBP, 2023, national=False, codes=["5161", "455"])
    b = [r for r in rows if r.region_code == "48" and r.entity_key == "naics:5161" and r.metric == "establishments"]
    assert b[0].value == 300 and "5151" in (b[0].note or "")     # 5161 (2022) has the same scope as 5151 (2017)
    retail = [r for r in rows if r.entity_key == "naics:455"]
    assert retail and all(r.value is None and r.suppression_status == "not_available" for r in retail)   # restructured: not carried


# ----------------------------------------------------------------------------- QCEW
QCEW = """area_fips,own_code,industry_code,agglvl_code,size_code,year,qtr,disclosure_code,annual_avg_estabs,annual_avg_emplvl,total_annual_wages,avg_annual_pay,lq_disclosure_code,lq_annual_avg_emplvl
US000,5,721,14,0,2024,A,,70000,2000000,90000000000,45000,,1.00
US000,1,721,14,0,2024,A,,10,100,1,1,,1.00
06000,5,721,54,0,2024,A,,8000,250000,12000000000,48000,,0.95
32000,5,721,54,0,2024,A,N,0,0,0,0,N,0
06037,5,721,74,0,2024,A,,900,40000,1,1,,1.2
"""


def test_qcew_parser_keeps_private_nation_and_states_only():
    rows = parse_qcew(QCEW, "721")
    regions = {r.region_code for r in rows}
    assert regions == {"US", "06", "32"}                    # the county (06037) and government ownership are discarded
    us_emp = next(r for r in rows if r.region_code == "US" and r.metric == "qcew-employment")
    assert us_emp.value == 2_000_000 and us_emp.period == "2024"
    nv = [r for r in rows if r.region_code == "32"]
    assert nv and all(r.value is None and r.suppression_status == "suppressed_by_source" for r in nv)   # N = not disclosed, not zero
    lq = next(r for r in rows if r.region_code == "06" and r.metric == "qcew-employment-lq")
    assert lq.value == 0.95 and lq.unit == "ratio"


# ----------------------------------------------------------------------------- CBECS
def test_cbecs_parser_reads_activities_and_divisions_and_never_stores_flags_as_zero():
    rows = [
        ("Table B1. Summary table", None, None, None, None, None, None),
        ("All buildings", 5918, 96423, 100000, 16.3, 964, 60),
        ("Principal building activity", None, None, None, None, None, None),
        ("Lodging", 196, 5643, 2000, 28.8, 2800, 168),
        ("Vacant", 200, 1500, "Q", "Q", "N", "(*)"),
        ("Census region and division", None, None, None, None, None, None),
        ("Pacific", 800, 12000, 9000, 15.0, 1300, 60),
        ("West", 1200, 18000, 13000, 15.0, 1300, 60),
    ]
    recs = parse_table(rows, B1_COLS, "Table B1")
    by = {(r.entity_key, r.region_code, r.metric): r for r in recs}
    assert by[("cbecs:all-buildings", "US", "cbecs-buildings")].value == 5_918_000
    assert by[("cbecs:all-buildings", "US", "cbecs-floorspace")].value == 96_423_000_000
    assert by[("cbecs:lodging", "US", "cbecs-buildings")].value == 196_000
    assert by[("cbecs:all-buildings", "D-Pacific", "cbecs-buildings")].value == 800_000
    assert by[("cbecs:all-buildings", "R-West", "cbecs-buildings")].value == 1_200_000
    q = by[("cbecs:vacant", "US", "cbecs-workers")]
    assert q.value is None and q.suppression_status == "suppressed_by_source"
    star = by[("cbecs:vacant", "US", "cbecs-mean-operating-hours")]
    assert star.value is None and star.suppression_status == "not_available"
    assert all("not the CISA sector" in r.coverage for r in recs)


# ----------------------------------------------------------------------------- C30
def test_c30_parser_matches_columns_by_header_and_flags_preliminary_months():
    names = list(CATEGORIES)
    rows = [("Value of Private Construction Put in Place",), ("Date",) + tuple(n.replace("/", "/ ") for n in names),
            (datetime(2014, 12, 1),) + (1.0,) * len(names),
            (datetime(2025, 1, 1),) + tuple(float(i + 1) for i in range(len(names))),
            ("Oct-26p",) + ("(NA)",) + (2.0,) * (len(names) - 1)]
    recs = parse_c30(rows)
    assert {r.period for r in recs} == {"2025-01", "2026-10"}          # before the start month is skipped
    lodging = next(r for r in recs if r.period == "2025-01" and r.entity_key == "c30:lodging")
    assert lodging.value == (names.index("Lodging") + 1) * 1e6
    oct_first = next(r for r in recs if r.period == "2026-10" and r.entity_key == f"c30:{CATEGORIES[names[0]]}")
    assert oct_first.value is None and oct_first.quality_flag == "preliminary"
    with pytest.raises(ValueError):
        parse_c30([("Date", "Lodging", "Office")])                    # a missing column is an error, not a misread


# ----------------------------------------------------------------------------- SUSB
def test_susb_parser_separates_firms_from_establishments():
    text = """STATE,NAICS,ENTRSIZE,FIRM,ESTB,EMPL_N
00,44-45,01,645750,1040000,15000000
00,44-45,02,100,100,1
06,44-45,01,70000,110000,1600000
06,721,01,S,S,S
00,311,01,1,1,1
"""
    recs = parse_susb(text, 2021, codes={"44-45", "721"})
    us = {r.metric: r for r in recs if r.region_code == "US"}
    assert us["susb-firms"].value == 645_750 and us["susb-firms"].unit == "firms"
    assert us["susb-establishments"].value == 1_040_000 and us["susb-establishments"].unit == "establishments"
    ca = [r for r in recs if r.region_code == "06" and r.entity_key == "naics:721"]
    assert ca and all(r.value is None for r in ca)


# ----------------------------------------------------------------------------- BLS CES
def test_bls_parser_ignores_unknown_series_and_missing_values():
    sid = next(iter(SERIES))
    payload = {"status": "REQUEST_SUCCEEDED", "message": [], "Results": {"series": [
        {"seriesID": sid, "data": [{"year": "2026", "period": "M10", "value": "15600.1", "footnotes": [{}]},
                                   {"year": "2026", "period": "M09", "value": "-", "footnotes": [{}]},
                                   {"year": "2026", "period": "M13", "value": "15000.0", "footnotes": [{}]}]},
        {"seriesID": "UNKNOWN", "data": [{"year": "2026", "period": "M10", "value": "1", "footnotes": [{}]}]}]}}
    records, _ = parse_bls(payload)
    assert {r.period for r in records if r.value is not None} == {"2026-10"}
    assert all(r.value is None or r.value > 0 for r in records)


# ----------------------------------------------------------------------------- simulations
DETERMINISTIC = {"retail-inventory"}


def _bea_rows(**overrides):
    head = [("Value Added by Industry",), ("[Millions of dollars]",), ("Annual data from 1997 to 2025",), ("Bureau of Economic Analysis",),
            ("Data published September 30, 2026",), ("File created Sep 28 2026",), (None,), ("Line", None, None, "2024", "2025")]
    body = [("1", "    Gross domestic product", None, 29380991, 30861292)]
    for i, title in enumerate(BEA_RELEASE_TITLES, start=2):
        body.append((str(i), f"      {title}", None, 100, overrides.get(title, 200)))
    body.append(("99", "      Retail trade", None, 9, 9))  # a repeated title later in the sheet is ignored
    return head + body


def test_bea_release_parser_matches_titles_converts_millions_and_keeps_gaps_missing():
    recs, published = parse_bea_release(_bea_rows(Accommodation="(D)"))
    assert published == "Data published September 30, 2026"
    assert len(recs) == 2 * len(BEA_RELEASE_TITLES)
    by = {(r.entity_key, r.period): r for r in recs}
    assert by[("bea:44RT", "2025")].value == 200e6 and by[("bea:44RT", "2024")].value == 100e6
    gap = by[("bea:721", "2025")]
    assert gap.value is None and gap.suppression_status == "not_available"
    assert not any(r.entity_key == "bea:gdp" or "Gross domestic" in (r.entity_label or "") for r in recs)


def test_bea_release_parser_fails_loudly_on_a_changed_layout():
    rows = _bea_rows()
    with pytest.raises(ValueError):
        parse_bea_release([("Chain-Type Price Indexes for Value Added by Industry",), *rows[1:]])
    with pytest.raises(ValueError):
        parse_bea_release([r for r in rows if "Real estate" not in str(r[1:2])])


def test_fred_csv_parser_reads_monthly_values_and_never_stores_dots_as_zero():
    recs = parse_fred_csv("observation_date,MRTSSM44X72USS\n2026-09-01,746553\n2026-10-01,.\n", "MRTSSM44X72USS", "Retail")
    assert [(r.period, r.value, r.suppression_status) for r in recs] == [("2026-09", 746553e6, "none"), ("2026-10", None, "not_available")]
    with pytest.raises(ValueError):
        parse_fred_csv("observation_date,OTHER\n2026-09-01,1\n", "MRTSSM44X72USS", "Retail")


def test_ten_simulations_are_reproducible_and_labelled_synthetic():
    assert len(MODELS) == 10
    for slug in MODELS:
        a, b, c = run_model(slug, {}, 7), run_model(slug, {}, 7), run_model(slug, {}, 8)
        assert a["series"] == b["series"] and a["summary"] == b["summary"], slug
        assert a["synthetic"] is True and "synthetic" in a["notice"].lower()
        assert a["seed"] == 7 and a["headline"]["label"]
        if slug not in DETERMINISTIC:
            assert a["series"] != c["series"] or a["summary"] != c["summary"], slug


def test_simulation_parameters_are_bounded_and_sensitivity_varies_defensive_levers_only():
    for slug in MODELS:
        schema = parameter_schema(slug)
        assert schema and all(p["min"] <= p["default"] <= p["max"] for p in schema)
        with pytest.raises(Exception):
            run_model(slug, {schema[0]["name"]: schema[0]["max"] * 1000 + 1e9}, 1)
        s = sensitivity(slug, {}, 3)
        levers = {p["name"] for p in schema if p["lever"]}
        assert s["rows"] and {r["parameter"] for r in s["rows"]} <= levers


def test_scenario_comparison_uses_common_random_numbers():
    slug = "supply-chain-resilience"
    lever = next(p for p in parameter_schema(slug) if p["lever"])
    out = compare(slug, [{"name": "Same", "params": {}}, {"name": "Same again", "params": {}},
                         {"name": "More lever", "params": {lever["name"]: lever["max"]}}], 5)
    a, b, _ = out["scenarios"]
    assert a["series"] == b["series"]                       # identical inputs + same seed => identical outputs


def test_network_model_only_simulates_random_failures():
    r = run_model("network-resilience", {}, 4)
    text = (r.get("method") or "") + " " + r["notice"]
    assert "random" in text.lower()
    assert "targeted" not in {p["name"] for p in parameter_schema("network-resilience")}


# ----------------------------------------------------------------------------- calculators
def test_fifteen_calculators_with_worked_examples():
    expected = {"noi", "cap-rate", "cash-on-cash", "grm", "dscr", "ltv", "occupancy", "vacancy", "adr", "revpar",
                "sales-per-sqft", "oer", "energy-cost-per-sqft", "npv", "irr"}
    assert set(finance.CALCULATORS) == expected
    for c in finance.CALCULATORS.values():
        d = finance.describe(c)
        assert d["formula"] and d["interpretation"] and d["limitations"] and d["worked_example"]["value"] is not None


@pytest.mark.parametrize("slug,inputs,flows,expected", [
    ("noi", {"potential_gross_income": 1_000_000, "vacancy_loss": 80_000, "other_income": 20_000, "operating_expenses": 400_000}, None, 540_000),
    ("cap-rate", {"noi": 600_000, "value": 10_000_000}, None, 6.0),
    ("cash-on-cash", {"noi": 600_000, "debt_service": 400_000, "equity": 4_000_000}, None, 5.0),
    ("grm", {"price": 2_400_000, "gross_rent": 300_000}, None, 8.0),
    ("dscr", {"noi": 500_000, "debt_service": 400_000}, None, 1.25),
    ("ltv", {"loan": 7_000_000, "value": 10_000_000}, None, 70.0),
    ("occupancy", {"occupied": 75, "available": 100}, None, 75.0),
    ("vacancy", {"vacant": 15_000, "total": 150_000}, None, 10.0),
    ("adr", {"room_revenue": 150_000, "rooms_sold": 1_000}, None, 150.0),
    ("revpar", {"room_revenue": 150_000, "rooms_available": 1_500}, None, 100.0),
    ("sales-per-sqft", {"sales": 1_000_000, "area": 4_000}, None, 250.0),
    ("oer", {"operating_expenses": 450_000, "effective_gross_income": 1_000_000}, None, 45.0),
    ("energy-cost-per-sqft", {"energy_cost": 250_000, "area": 100_000}, None, 2.5),
    ("npv", {"rate": 10}, [-100, 110], 0.0),
    ("irr", {}, [-1000, 0, 1210], 10.0),
])
def test_calculator_formulas(slug, inputs, flows, expected):
    assert finance.compute(slug, inputs, flows)["value"] == pytest.approx(expected, abs=1e-6)


def test_revpar_equals_adr_times_occupancy():
    adr = finance.compute("adr", {"room_revenue": 1_168_000, "rooms_sold": 7_300})["value"]
    occ = finance.compute("occupancy", {"occupied": 7_300, "available": 9_125})["value"]
    revpar = finance.compute("revpar", {"room_revenue": 1_168_000, "rooms_available": 9_125})["value"]
    assert revpar == pytest.approx(adr * occ / 100)


def test_calculators_reject_undefined_and_out_of_range_inputs():
    with pytest.raises(finance.CalculatorError):
        finance.compute("cap-rate", {"noi": 1, "value": 0})
    with pytest.raises(finance.CalculatorError):
        finance.compute("dscr", {"noi": float("nan"), "debt_service": 1})
    with pytest.raises(finance.CalculatorError):
        finance.compute("irr", {}, [100, 200])               # no sign change: IRR undefined
    assert finance.compute("irr", {}, [-100, 230, -132])["warnings"]   # several sign changes: non-unique warning


def test_calculator_sensitivity_is_one_at_a_time_and_monotone_for_cap_rate():
    s = finance.sensitivity("cap-rate", {"noi": 600_000, "value": 10_000_000}, pct=10)
    rows = {r["input"]: r for r in s["rows"]}
    assert rows["noi"]["low"] == pytest.approx(5.4) and rows["noi"]["high"] == pytest.approx(6.6)
    assert rows["value"]["low"] > s["base"] > rows["value"]["high"]


# ----------------------------------------------------------------------------- assessment
TEMPLATE = {"disclaimer": "educational", "domains": [
    {"key": "a", "name": "A", "practices": [{"key": "a1", "text": "A1", "evidence": "doc"}, {"key": "a2", "text": "A2"}, {"key": "a3", "text": "A3"}]},
    {"key": "b", "name": "B", "practices": [{"key": "b1", "text": "B1"}]}]}


def test_assessment_unanswered_and_not_applicable_are_excluded_not_zero():
    r = score(TEMPLATE, {"a1": {"level": 4, "evidence_checked": True}, "a2": {"not_applicable": True}, "ghost": {"level": 5}})
    a, b = r["domains"]
    assert a["average"] == 4 and a["answered"] == 1 and a["not_applicable"] == 1   # a3 unanswered: excluded, not averaged as 0
    assert b["average"] is None and b["level_name"] is None
    assert r["overall"] == 4
    assert r["completion"] == {"practices": 4, "answered": 1, "not_applicable": 1, "evidence_confirmed": 1, "percent_answered": 33}
    roadmap_keys = {x["practice_key"] for h in r["roadmap"].values() for x in h}
    assert not roadmap_keys & {"a2", "a3", "b1"}             # N/A and unanswered never become "weaknesses"
    empty = score(TEMPLATE, {})
    assert empty["overall"] is None and all(not v for v in empty["roadmap"].values())


def test_assessment_zero_is_a_real_answer_and_roadmap_has_three_horizons():
    r = score(TEMPLATE, {"a1": {"level": 0}, "a2": {"level": 2}, "a3": {"level": 3}, "b1": {"level": 5}})
    assert list(r["roadmap"]) == ["30-day", "90-day", "Annual"]
    assert [x["practice"] for x in r["roadmap"]["30-day"]] == ["A1"]
    assert [x["practice"] for x in r["roadmap"]["90-day"]] == ["A2"]
    assert [x["practice"] for x in r["roadmap"]["Annual"]] == ["A3"]     # Defined but evidence not confirmed
    assert r["domains"][0]["average"] == pytest.approx(5 / 3, abs=0.01)


def test_assessment_domain_links_point_at_real_routes():
    """Every 'read more' link from the maturity assessment must be a route in the web navigation (no dead links)."""
    import re
    from pathlib import Path

    from atlas_analytics.assessment import DOMAIN_LINKS

    nav = (Path(__file__).resolve().parents[2] / "apps/web/src/lib/nav.ts").read_text()
    hrefs = set(re.findall(r'href: "(/[a-z0-9/-]*)"', nav))
    missing = {k: v for k, v in DOMAIN_LINKS.items() if v not in hrefs}
    assert not missing, missing
