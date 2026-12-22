# Changelog

## 0.1.0 — 2026-12-19 (unreleased)

This is the first version of the Commercial Facilities Intelligence Atlas, sector 02 of 16. It is built on the architecture of the Chemical Intelligence Atlas (sector 01, reference commit `0e6da46`); see `REFERENCE_PARITY.md`.

### Added

**Data model and ingestion**

- Sector configuration `commercial-facilities` (number 2).
- 51-table schema with 5 public views, including the new tables `classification_crosswalks`, `subsectors`, `building_types`, `facility_archetypes`, `building_systems`, `business_processes`, `occupations`, `glossary_terms` and `learning_paths`.
- A versioned NAICS → subsector crosswalk (v1.0). Counting rules prevent double counting, and subsector footprints are derived from one statistical program at a time.
- Ingestion adapters and committed snapshots:
  - Census County Business Patterns, with a NAICS 2017 vintage map;
  - BLS QCEW;
  - Census SUSB (firms);
  - EIA CBECS 2018;
  - Census C30 construction spending;
  - OpenAlex.
- BEA value added (release workbook) and Census monthly retail sales via FRED (graph CSV) are loaded without API keys; the BLS CES adapter is written but has not been run.

**Content**

- 8 subsectors, 87 facility archetypes and 19 building types.
- 38 building systems, 34 technologies, 56 processes and 24 occupations.
- 16 threat categories and 64 cyber controls (NIST CSF 2.0).
- Regulations re-verified against official sources on 2026-12-20; 16 entries corrected for new editions, rulings and dates.
- 32 public-safety topics, 43 guidance topics, 27 incidents and 40 regulations and standards, each with status and verification date.
- 40 organisations and 15 cross-sector profiles.
- 32 courses with 185 quiz questions, 7 learning paths and 200 glossary terms.

**Analysis tools**

- Knowledge graph of 1,050 nodes and 8,548 edges, with 5 guided paths.
- 10 simulations on fictional systems with Monte Carlo bands, sensitivity analysis over defensive levers only, and scenario comparison.
- 15 financial and operating calculators.
- Maturity self-assessment: 16 domains × 5 practices, 0–5 or not applicable, with a 30-day / 90-day / annual roadmap.
- Applied Insight Commercial Facilities Assistant: keyword, TF-IDF and hybrid retrieval; read-only; expanded request screening.

**Web application**

- 9 groups and 48 modules.
- Subsector dashboards.
- An atlas at state, division and region level, with location quotients and change layers.
- A 3D/2D conceptual building-systems viewer.
- Calculators, learning paths and a glossary.
- Teal and cyan palette in light and dark themes.

**Tests, documentation and screenshots**

- Tests: 134 API, 15 unit and 114 end-to-end, accessibility and mobile.
- Documentation rewritten for the sector.
- 18 real screenshots and a static project page.

### Changed

- Rate limiting now distinguishes the web tier's server renders from browser requests. Client addresses are taken only from trusted proxies (`ATLAS_TRUSTED_PROXIES`).
- Collections can be shared only for routes in the commercial navigation.

### Removed

These chemical-sector parts were removed:

- the encyclopedia, segments, fertilizer, raw materials, trade, environment and process-safety modules;
- the PubChem and TRI adapters;
- the 3Dmol molecule viewer.

### Fixed during verification

- **API stalls under load.** The API stalled under bursts of requests (the web tier's link prefetching): sync endpoints held a pooled connection while waiting for a second worker thread to serialize the response, so every thread could end up waiting for a connection held by a request waiting for a thread. The API now caps in-flight requests below the connection pool (`ATLAS_MAX_CONCURRENT_REQUESTS`, `ATLAS_DB_POOL_SIZE`, `ATLAS_DB_MAX_OVERFLOW`), closes sessions without a worker thread, and uses a plain ASGI middleware instead of `BaseHTTPMiddleware`.

- **CBP footprint.** NAICS 2022 code 5161 was missing from every CBP year because the CBP files use NAICS 2017. The exact 5151 → 5161 carry-over is now applied, with a note on each value.
- **IRR.** The calculation failed for cash flows with two sign changes. It now scans for the first bracketing interval before bisecting.
- **`quality_flag` column.** It was too narrow for PostgreSQL, so it was widened.
- **Atlas on mobile.** The page overflowed at phone width.
- **Touch targets.** Links on `/data` were too small to tap.
- **Duplicate related records.** Records linked by several relationships appeared twice.
- **Assessment links.** They pointed at routes that do not exist. A test now checks them against the navigation.
- **Radar chart.** The shared chart drew missing answers as zero. It was removed, and the assessment uses a radar that shows gaps.
