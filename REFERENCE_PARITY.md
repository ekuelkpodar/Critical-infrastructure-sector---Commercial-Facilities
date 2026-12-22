# Reference parity

This file maps the reference implementation to this repository:

- **Reference:** Chemical Intelligence Atlas, sector 01, `ekuelkpodar/Critical-infrastructure-sector---Chemical` at commit `0e6da46af1c7aa02f3da303b85891f81779b7b4b`.
- **This repository:** Commercial Facilities Intelligence Atlas, sector 02.

The reference was inspected read-only and never modified. Its design system, monorepo layout, data model, publication workflow, disclosure layer and UI kit were carried over. Domain features were rebuilt for commercial facilities rather than renamed.

**Status key**

| Mark | Meaning |
|---|---|
| ✅ | Implemented and exercised by an automated test that was run |
| 🟢 | Implemented and checked manually (rendered or called), with no dedicated automated test |
| 🟡 | Partial |
| ⬜ | Pending |
| ➖ | Not applicable to this sector; replaced by the item named |

Test references:

- `api` = `tests/api` (pytest)
- `e2e` = `tests/e2e` (Playwright, route render plus axe)
- `unit` = `apps/web/src/__tests__` (vitest)

## Routes

| Reference route | Commercial equivalent | Status | Tests |
|---|---|---|---|
| `/` | `/` home, with subsector entry points and 9 groups | 🟢 | e2e routes, axe |
| `/overview` | `/overview`: 12 sourced KPIs in five program groups, three subsector footprints, CBECS stock, C30 trend, not-available list, unit notes | ✅ | api `test_every_kpi_carries_full_provenance`, `test_units_are_never_mixed…`, e2e, axe |
| `/atlas` | `/atlas`: state / division / region, location quotients (diverging at 1.0), year-over-year change layers, suppression | ✅ | api `test_atlas_*`, `test_change_layer_*`, e2e, axe |
| `/graph` | `/graph`: commercial node families, 5 guided paths | ✅ | api `test_graph_edges_*`, `test_every_guided_path_resolves` |
| `/cross-sector` | `/cross-sector`: 15 sector dependency profiles | ✅ | api `test_minimum_content_counts`, e2e |
| `/industries`, `/industries/[code]` | the same, plus the crosswalk and match quality | ✅ | api `test_crosswalk_*`, `test_footprint_*`, e2e |
| `/chemicals`, `/chemicals/[slug]` | ➖ `/facilities`, `/facilities/[slug]`: 87 facility archetypes with ≥25 fields | ✅ | api `test_archetypes_have_at_least_25_fields…`, e2e |
| `/segments/[slug]` (5 segments) | ➖ `/subsectors`, `/subsectors/[slug]` (8 subsectors): dashboard, encyclopedia, pathway | ✅ | api `test_subsector_dashboard_*`, e2e |
| `/fertilizer` | ➖ `/energy` (CBECS energy) and `/construction` (C30) | 🟢 | e2e |
| `/raw-materials` | ➖ `/building-systems` (38 systems) and `/building-types` (19) | 🟢 | e2e |
| `/process-safety` | ➖ `/public-safety` (32 safety topics) | 🟢 | e2e |
| `/trade` | ➖ `/economy` (CBP / QCEW / SUSB by subsector) | 🟢 | e2e |
| `/environment` | ➖ `/energy` and the sustainability simulation | 🟢 | e2e |
| `/facilities` (generic facility types) | `/facilities` archetypes; `/building-viewer` 3D/2D conceptual viewer | 🟢 | e2e, axe |
| `/organizations`, `/ecosystem` | the same, with 40 organisations and 6 categories | 🟢 | e2e |
| `/supply-chain` | `/supply-chain` (category-level flows) | 🟢 | e2e |
| `/statistics`, `/economy` | the same, plus `/workforce` | 🟢 | e2e |
| `/technology`, `/emerging-tech` | the same | 🟢 | e2e |
| `/cyber`, `/cyber-defense` | the same, with 64 controls by NIST CSF 2.0 function | ✅ | api `test_minimum_content_counts`, e2e, axe |
| `/physical-security`, `/emergency`, `/resilience` | the same, plus `/continuity` and `/privacy` | 🟢 | e2e |
| `/incidents`, `/regulations` | the same: 27 incidents and 40 regulations, with status and verification date | ✅ | api `test_regulations_carry_status_and_verification_date` |
| `/simulation` | `/simulation`: 10 models with bands, sensitivity tornado and scenario comparison | ✅ | api `test_ten_simulations_*`, `test_scenario_comparison_*`, `test_simulation_api_*` |
| — | **new** `/calculators`: 15 financial calculators | ✅ | api `test_fifteen_calculators_*`, `test_calculator_*` |
| `/assessment` | `/assessment`: 16 domains × 5 questions, N/A, radar chart, 30-day / 90-day / annual roadmap, export | ✅ | api `test_assessment_*`, `test_not_applicable_*`, e2e |
| `/assistant` | `/assistant`: keyword / TF-IDF / hybrid retrieval, read-only | ✅ | api `test_assistant_*`, `test_search_methods_*` (7 declines, 3 retrieval modes) |
| `/research` | the same (OpenAlex snapshot; Crossref lookup) | 🟢 | e2e |
| `/academy`, `/academy/[slug]` | the same: 32 courses, 185 quiz questions | ✅ | api `test_quiz_checking_*` |
| — | **new** `/learning-paths` (7) and `/glossary` (200 terms) | ✅ | api `test_minimum_content_counts` |
| `/reports`, `/data`, `/search`, `/browse/[group]` | the same | 🟢 | e2e |
| `/account`, `/admin`, `/collections/[token]` | the same | ✅ | api `test_private_api.py` |

## Components and visualizations

| Reference | Commercial | Status |
|---|---|---|
| `EChart` (theme, table view, CSV/SVG/PNG) | kept; watermark renamed | ✅ unit |
| `ChoroplethMap` (MapLibre, bundled geometry) | kept; division and region levels added via the API | 🟢 |
| `GraphView` (Cytoscape, shape plus colour families) | families redefined for commercial node types | 🟢 |
| `MoleculeViewer` (3Dmol) | ➖ removed; replaced by the R3F building-systems viewer with an accessible SVG 2D alternative | 🟢 |
| `SegmentStats` | ➖ removed; replaced by `Footprint` (`FootprintChart`, `ComponentTable`) | 🟢 |
| `Library`, `ContentDetailPage`, `StatCard`, `NotAvailableCard`, `SourceList`, `Tour`, `CommandPalette` | kept | ✅ e2e |
| `SafetyDiagrams` | kept (Swiss cheese, bow-tie, protection layers, hierarchy of controls) | 🟢 |

## Database entities

The reference has 49 tables. This repository has 51 tables and 5 views.

| Reference | Commercial | Status |
|---|---|---|
| sectors, industries, industry_categories, industry_classifications | kept | ✅ |
| segments | ➖ `subsectors` | ✅ |
| chemical_families, chemicals, chemical_identifiers, products, materials, hazard_categories | ➖ `building_types`, `facility_archetypes`, `building_systems`, `business_processes`, `occupations` | ✅ |
| facility_types | ➖ `facility_archetypes` | ✅ |
| — | **new** `classification_crosswalks` (versioned NAICS → subsector) | ✅ |
| — | **new** `glossary_terms`, `learning_paths` | ✅ |
| organization_categories, organizations, geographic_regions, sources, datasets, dataset_versions, metrics, statistical_observations | kept | ✅ |
| knowledge_graph_nodes / edges, industry_relationships | kept | ✅ |
| technologies, threat_categories, security_controls, safety_controls, guidance_topics, regulatory_documents, regulatory_versions, incidents, incident_lessons | kept | ✅ |
| research_publications, learning_courses, learning_modules, quizzes, simulation_models, simulation_runs | kept | ✅ |
| user_profiles, user_sessions, bookmarks, saved_views, reports, assessment_templates, private_assessments, assessment_responses, ingestion_jobs, review_queue, audit_logs | kept | ✅ |
| views: economic, production, trade, environmental | ➖ `economic_indicators`, `employment_statistics`, `building_statistics`, `energy_statistics`, `construction_statistics` | ✅ |

## Ingestion adapters

| Reference | Commercial | Status |
|---|---|---|
| `cbp` (NAICS 325) | `cbp`: crosswalked codes, NAICS 2017 vintage map, exact 5151→5161 alias | ✅ api parser tests; snapshot committed |
| `bls` (PPI, CES) | `qcew` (new), `bls` (CES) | ✅ QCEW snapshot committed. 🟡 CES has no snapshot: the keyless BLS quota was exhausted during ingestion |
| `census_api` (Economic Census) | ➖ `susb` (firms), `construction` (C30) | ✅ snapshots committed |
| `faostat` | ➖ `cbecs` (EIA CBECS 2018) | ✅ snapshot committed |
| `tri` | ➖ removed; no facility-level source is used | ➖ |
| `pubchem` | ➖ removed | ➖ |
| `openalex` | kept, with commercial topic queries | ✅ snapshot committed |
| — | `keyed`: BEA, FRED | ✅ loaded from keyless official downloads; API paths used when keys are set |
| `regions` | divisions and regions added | ✅ |

## Simulations

| Reference (4) | Commercial (10) | Status |
|---|---|---|
| supply_disruption | supply_chain_resilience | ✅ |
| inventory_dynamics | retail_inventory | ✅ |
| network_redundancy | network_resilience | ✅ |
| recovery_queue | service_queueing | ✅ |
| — | hotel_revenue, building_energy, preventive_maintenance, business_continuity, cre_market, sustainability_transition | ✅ |
| one-at-a-time sensitivity | kept (defensive levers only) | ✅ |
| — | **new** scenario comparison (2–4 scenarios, common random numbers) | ✅ |

All simulations are covered by `tests/api/test_parsers_and_models.py`.

## Educational modules

| Reference | Commercial | Status |
|---|---|---|
| 24 courses | 32 courses, 185 quiz questions | ✅ |
| — | 7 learning paths, 200 glossary terms | ✅ |
| Process-safety topics (15) | 32 public-safety topics, 35 guidance topics | ✅ |

## Administration

| Reference | Commercial | Status |
|---|---|---|
| Review queue: approve / reject / publish dataset versions | kept | ✅ api |
| Audit log (no private detail) | kept | ✅ api |
| User roles (`atlas set-role`, admin UI) | kept | ✅ api |
| CLI: migrate, seed, ingest, review, set-role, serve | kept; `ingest` sources replaced | ✅ api |

## Not carried over, and why

- **PubChem structures, chemical identifiers, TRI aggregation:** chemical-specific.
- **CFATS legal-status rule:** replaced by status and verification dates on commercial regulations.
