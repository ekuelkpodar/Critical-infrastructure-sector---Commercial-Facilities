# Implementation plan and status

This file is the source of truth for what is **done and tested**, **done but not fully tested**, **pending** and **blocked**. Last updated 2026-12-19.

Legend: ✅ implemented and covered by automated tests that were run · 🟡 implemented, checked by hand or only partly tested · ⬜ not implemented · ⛔ blocked on something external.

## Verification performed (2026-12-19)

| Check | Result |
|---|---|
| `uv run pytest tests/api` on SQLite | 134 passed |
| Same suite on a fresh PostgreSQL 16 database (`ATLAS_TEST_DATABASE_URL`) | 134 passed. An earlier run found a `quality_flag` column too narrow for PostgreSQL; it was widened to 200 characters |
| `pnpm test:web` (Vitest) | 15 passed |
| `pnpm build` (Next.js production build) | succeeds |
| `pnpm test:e2e` against the production build (Playwright, system Chrome) | 114 passed, made up of: <br>• every navigation route plus 14 detail pages render with no errors; <br>• 10 user flows; <br>• axe WCAG 2.2 AA scan of 12 pages in light and dark themes, with no serious or critical violations; <br>• 11 mobile layout checks; <br>• the mobile navigation drawer |
| `pnpm typecheck`, `uv run ruff check .` | clean |
| `uv run atlas seed` on an empty database | 0 warnings (no dangling references); 43,824 observations; graph of 1,050 nodes and 8,548 edges |
| Screenshots | 18 captured from the running production build (`scripts/capture-screenshots.mjs`) and reviewed |

The first end-to-end runs found three real defects, all fixed and covered by tests:

- **Rate limiting.** The web tier's server-side renders shared one rate-limit bucket with every visitor, so parallel page loads got HTTP 429. Server renders are now exempt, and browser requests are keyed on the address set by a trusted proxy (`ATLAS_TRUSTED_PROXIES`).
- **Mobile layout.** The atlas page overflowed horizontally on phones.
- **Touch targets.** The source registry on `/data` had links that were too small to tap.

**Not verified:**

- Docker images and `docker compose up`: no Docker daemon was available.
- GitHub Actions on this repository: the workflow has not run yet.
- Firefox and Safari.
- Screen readers with real assistive technology.
- The generative assistant path: no API key was configured, so only the retrieval path is tested.
- The signed-in organisation assessment save flow in a browser: it is covered by API tests only.
- Load testing.

## Phase 0 — Reference inspection

| Item | Status |
|---|---|
| Inspect the Chemical reference at `0e6da46af1c7aa02f3da303b85891f81779b7b4b` read-only; copy the framework without its git history | ✅ |
| `REFERENCE_PARITY.md`: every route, component, entity, adapter, simulation, educational module and admin capability mapped, with status and tests | ✅ |

## Phase 1 — Foundation

| Item | Status |
|---|---|
| Monorepo (uv + pnpm), settings, `atlas` CLI, sector slug `commercial-facilities`, number 2 | ✅ |
| Schema: 51 tables and 5 views, one Alembic migration, SQLite and PostgreSQL | ✅ |
| Classifications (PUBLIC_EDUCATIONAL, PUBLIC_STATISTICAL, SYNTHETIC, PRIVATE_ORGANIZATIONAL, RESTRICTED, REJECTED) and the workflow Draft → Validated → Reviewed → Approved → Published → Archived | ✅ |
| Disclosure layer: state-level geography limit, entity allow-list without facilities, minimum cell size, deny-list for coordinates, floor plans, access points, cameras, guard posts and real-time occupancy | ✅ |
| Design system: navy, slate, teal, cyan, emerald, amber and accessible red; light and dark themes; 9 groups and 48 modules | ✅ |
| CI workflow file | 🟡 present, not yet run for this repository |
| Docker Compose and Dockerfiles | 🟡 written, **not run** |

## Phase 2 — Data and ingestion

| Item | Status |
|---|---|
| Versioned NAICS → subsector crosswalk (v1.0, 29 entries, match quality, primary-for-counting, disjointness enforced) | ✅ |
| County Business Patterns adapter and snapshot (12,210 records). NAICS 2017 vintage map; exact 5151 → 5161 carry-over | ✅ |
| QCEW adapter and snapshot (28,725 records, private ownership, nation and states) | ✅ |
| SUSB firms (154), CBECS 2018 tables B1/C1 (352), C30 construction spending (1,820) | ✅ |
| OpenAlex research snapshot (130 works) | ✅. Relevance is loose: the topic queries need tightening |
| BLS CES (monthly employment) | ⛔ adapter written; the keyless BLS daily quota was exhausted during ingestion, so there is no snapshot. Shown as not available |
| BEA GDP by industry (145 records: value added, 5 industries, 1997–2025) and FRED retail and food services sales (418 months, 1992–2026) | ✅ loaded 2026-12-22 from the keyless official downloads (BEA release workbook, FRED graph CSV); the API paths are used when `ATLAS_BEA_API_KEY` / `ATLAS_FRED_API_KEY` are set. Shown on the overview and Economic Intelligence pages |
| Commercial real estate vacancy, rents, hotel performance (STR) | ⬜ proprietary; deliberately not loaded and never estimated |
| Census divisions and regions; CBECS by division | ✅ |
| `DATA_SOURCES.md` / `DATA_DICTIONARY.md` generated from the registry and schema | ✅ |

## Phase 3 — Core intelligence UI

| Item | Status |
|---|---|
| National overview: 12 KPIs with full provenance, 3 subsector footprints, CBECS stock, C30 trend, unit notes, not-available list | ✅ |
| Subsectors index and 8 subsector dashboards (CBP / QCEW switch, trend, components, crosswalk, context, archetypes, pathway, encyclopedia) | ✅ |
| Geographic atlas: state / division / region, location quotients centred on 1.0, year-over-year change layers, hatched suppression, profile panel | ✅ |
| Industries and crosswalk, economy, energy, construction, statistics explorer, CSV export with provenance | ✅ (energy and construction pages 🟡 render-tested only) |
| Atlas layers: per-capita normalization (Census population estimates), BEA value added by state, FEMA National Risk Index aggregate overlays | ⬜ listed in the UI as planned |

## Phase 4 — Facilities and technology

| Item | Status |
|---|---|
| 87 facility archetypes with at least 25 fields each, all generic | ✅ |
| 19 building types (CBECS-aligned), 38 building systems, 34 technologies (8 emerging), 56 processes, 24 occupations | ✅ |
| 3D/2D conceptual building-systems viewer (React Three Fiber plus an accessible SVG section diagram), 12 fictional profiles, URL state, no security devices | 🟡 render-tested, axe-checked and checked by hand in a browser; no unit tests for the geometry |

## Phase 5 — Relationships

| Item | Status |
|---|---|
| Knowledge graph: 1,050 nodes and 8,548 edges with source, evidence, confidence and review date on every edge; 8 node families shown by both shape and colour; 5 guided paths | ✅ |
| 15 cross-sector dependency profiles; supply chain at category level with evidence status | ✅ |

## Phase 6 — Security, safety and regulation

| Item | Status |
|---|---|
| 16 threat categories, 64 cyber controls by NIST CSF 2.0 function | ✅ |
| 32 public-safety topics; 43 guidance topics (physical security, emergency, continuity, resilience, privacy) | ✅ |
| 27 incident case studies with lessons and evidence status | ✅ |
| 40 regulations and standards, each with legal status and verification date | ✅. All 40 re-checked against official sources on 2026-12-20 (last_verified updated). Corrections: 2027 editions of the IBC, IFC and NFPA 101; ASHRAE 90.1-2025; the 2026 FDA Food Code; NIST Privacy Framework 1.1 (final, December 2026); the SP 800-82 Rev. 4 draft; DOE as ENERGY STAR lead agency; the Fifth Circuit vacatur of the OSHA mental-illness recording provision; the publication date of the Bank Secrecy Act rule for casinos. Some older history dates rest on secondary sources only, because ecfr.gov, iso.org, ashrae.org, ilga.gov and ncsl.org blocked automated fetches. Re-check the OSHA recordkeeping rehearing and the 2027 IECC release |
| Expert review of safety, security and regulatory content | ⬜ not done |

## Phase 7 — Simulation, calculators, assessment, assistant, research

| Item | Status |
|---|---|
| 10 seeded simulations on fictional systems: Monte Carlo bands, sensitivity over defensive levers only, comparison of 2–4 scenarios with common random numbers | ✅ |
| 15 financial calculators (NOI, cap rate, cash-on-cash, GRM, DSCR, LTV, occupancy, vacancy, ADR, RevPAR, sales/sqft, OER, energy cost/sqft, NPV, IRR), each with formula, worked example and sensitivity | ✅ |
| Maturity assessment: 16 domains × 5 practices, 0–5 or not applicable, unanswered excluded, radar chart with gaps, 30-day / 90-day / annual roadmap, JSON / CSV / print export, private | ✅ |
| Assistant: keyword / TF-IDF / hybrid retrieval, citations from the registry, read-only, declines reconnaissance, offensive, targeting, real-time occupancy, prompt-injection and private-data requests | ✅ (generative path 🟡 untested: no key) |
| Research library (OpenAlex snapshot, filters in the URL) | 🟡 render-tested |

## Phase 8 — Learning, documentation, delivery

| Item | Status |
|---|---|
| 32 courses, 185 quiz questions (server-side checking), 7 learning paths, 200 glossary terms | ✅ |
| README with 18 real screenshots; GitHub Pages project page in `docs/` | ✅. Pages is not enabled yet: set the source to `docs/` |
| Architecture, methodology, disclosure policy, reference parity, data docs, CLAUDE.md updated for the sector | ✅ |

## Section 29 minimums

| Item | Minimum | Delivered |
|---|---|---|
| Subsectors | 8 | 8 |
| Archetypes | 80 | 87 |
| Technologies | 60 | 72 (34 technologies + 38 building systems) |
| Processes | 50 | 56 |
| Organizations | 40 | 40 |
| Cyber controls | 60 | 64 |
| Safety controls | 30 | 32 |
| Incidents | 25 | 27 |
| Regulations | 25 | 40 |
| Courses | 32 | 32 |
| Quiz questions | 160 | 185 |
| Glossary terms | 200 | 200 |
| Simulations | 10 | 10 |
| Cross-sector profiles | 15 | 15 |
| Assessment domains / questions | 16 / 80 | 16 / 80 |
| Sources | 30 | 157 |
| Adapters | 6 | 8 source adapters (CBP, QCEW, BLS CES, CBECS, C30, SUSB, BEA/FRED keyed, OpenAlex). 7 have committed snapshots; CES is not run |
| Graph nodes / edges | 500 / 1,500 | 1,050 / 8,548 |

`tests/api/test_public_api.py::test_minimum_content_counts` enforces these minimums.

## Known limitations

- **Hydration on user-dependent pages.** Client components that render differently for signed-in users can hydrate inconsistently if the session resolves first. Account and admin handle this; other pages render the same for everyone.
- **Not-found status in development.** In dev mode, not-found pages return HTTP 200 because of streaming with the shared `loading.tsx`. The not-found content itself renders correctly.
- **Rate limits behind a proxy.** A client's real address is known only when a reverse proxy in front of the web app sets `X-Forwarded-For`. Without one, browser API calls share one bucket.
