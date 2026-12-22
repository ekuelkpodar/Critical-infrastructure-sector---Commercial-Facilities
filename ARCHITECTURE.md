# Architecture

## Shape of the system

```
Browser ──► Next.js (apps/web, port 3000) ──/api/* rewrite──► FastAPI (apps/api, port 8000) ──► PostgreSQL or SQLite
              server components fetch the API;                 routers: public / interactive / private
              client components call /api through the rewrite  services: ingestion, analytics, knowledge-graph, simulation, research
```

The browser only talks to the web origin, and Next.js proxies `/api/*` to the API. That has three effects:

- Cookies stay first-party.
- The Content-Security-Policy can stay at `connect-src 'self'`.
- There is one public hostname.

This architecture comes from the Chemical Intelligence Atlas (sector 01). `REFERENCE_PARITY.md` maps every reference capability to its Commercial Facilities equivalent.

## Backend

| Package | Responsibility |
|---|---|
| `packages/sector-core` | Settings (`ATLAS_*` env), SQLAlchemy models (51 tables, 5 views), engine/session, **publication workflow** (`publication.py`), **disclosure rules** (`disclosure.py`), sector registry (`sectors.py`, sector `commercial-facilities`, number 2), content registry (`registry.py`) |
| `services/ingestion` | One adapter per source: `cbp`, `qcew`, `bls` (CES), `cbecs`, `construction` (C30), `susb`, `keyed` (BEA, FRED: keyless official downloads, or their APIs when keys are set), `openalex`, plus `naics` (the versioned crosswalk) and `regions` (states, divisions, regions). Each adapter has a pure `parse_*` function and a `fetch()` that returns a `Snapshot`. `core.py` validates records and loads a snapshot as an immutable dataset version |
| `services/analytics` | Observation queries with provenance (`observations.py`), assessment scoring with N/A handling and 30-day / 90-day / annual roadmaps (`assessment.py`), 15 commercial real estate and operations calculators (`finance.py`) |
| `services/knowledge-graph` | Builds graph nodes and edges from published content at seed time. Every edge carries a source, evidence, confidence and review date |
| `services/simulation` | Ten seeded models on fictional systems. Models: supply chain, retail inventory, hotel revenue, building energy, preventive maintenance, business continuity, network resilience, CRE market, service queueing, sustainability transition. Features: Monte Carlo bands, one-at-a-time sensitivity over defensive levers, and scenario comparison with common random numbers |
| `services/research` | In-process search index with keyword, TF-IDF and hybrid retrieval over published content. Also the read-only assistant: request screening → retrieval → extractive answer with citations, or a generated answer when an API key is configured |
| `apps/api` | FastAPI app, routers, auth/session/CSRF/rate-limit dependencies, the `atlas` CLI, the idempotent seed loader, and `commercial.py` (crosswalk footprints and subsector context) |

### Data model in one paragraph

**Reference content** lives in typed tables that share a `PublishMixin` (`status`, `classification`, `last_verified`, `source_refs`). Content types include subsectors, facility archetypes, building types and systems, technologies, processes, threats, controls, regulations, incidents, courses and glossary terms.

**Statistics** live in **one fact table**, `statistical_observations`. Each row is metric × entity × region × period → value. It also holds the unit, suppression status, quality flag and coverage note, plus foreign keys to the **dataset version** and **source** it came from.

**Versioning:** loading new data creates a new `dataset_versions` row and nothing is updated in place. Public queries serve the latest *published* version of each dataset.

**Views:** five SQL views expose a flat, public-only picture: `economic_indicators`, `employment_statistics`, `building_statistics`, `energy_statistics` and `construction_statistics`. See `DATA_DICTIONARY.md`.

### Counting without double counting

No official census of CISA commercial facilities exists, so the Atlas approximates each subsector with NAICS industries. The NAICS crosswalk is `data/seeds/crosswalk.yaml`, version 1.0. Each entry has these fields:

- a match quality: core, partial or peripheral;
- inclusion, exclusion and overlap notes;
- evidence;
- `primary_for_counting`.

Two rules are enforced by tests:

1. A code is primary for at most one subsector.
2. Primary codes never nest inside one another.

A **footprint** is the sum of a subsector's primary codes within one statistical program, either CBP or QCEW. Programs are never mixed. If any component is suppressed or unpublished, the total is blank and the missing codes are listed. Context categories are broader than any subsector, so they are shown beside a subsector and never added into it. These are:

- CBECS building activities;
- C30 construction types.

### Why one fact table

- It makes provenance uniform. Every number answers "what, where, when, from whom, which version, with what caveats" in the same way.
- It makes "missing" a first-class state: a NULL value plus a suppression status.
- A new dataset appears across the dashboard, atlas, explorers and CSV export without new endpoints.

### Public / private separation

- **Public routers** apply `public_filter(Model)` to every query: `status == 'published'` and a public classification. Responses go through `scrub()`, which strips a deny-list of field names (coordinates, addresses, floor plans and similar) as defence in depth. State is the finest geography anywhere in the system.
- **Private data** lives in `user_profiles`, `user_sessions`, `private_assessments`, `assessment_responses` and `saved_views`.
  - It is reachable only through `routers/private.py`, always filtered by the session's user id.
  - The search index, knowledge graph, exports, analytics and assistant are built only from published public tables, so they cannot reach private tables.
- **Shared collections** store *paths*. Each path is validated against an allow-list of public routes on write and again on read.

### Ingestion pipeline

1. Source discovery (registry YAML).
2. Ingestion: rate-limited download with retries and checksums.
3. Validation: known metric, permitted region and entity type, unit, sign, duplicates, missing versus suppressed.
4. Normalisation: unit conversion, and a NAICS vintage map. CBP files for 2017–2023 use NAICS 2017.
5. Disclosure review.
6. Storage as a new version with status `validated`.
7. Review queue.
8. Publication by an administrator.

Snapshots committed in `data/seeds/snapshots/` are loaded as published by `atlas seed`, so a fresh clone works offline and with no API keys.

## Frontend

- **Next.js App Router**
  - React server components render data pages; client components run the explorers.
  - Every page renders on request with a 30-second fetch cache. The build needs no API, and no statistic is baked into a build.
- **Shared packages**
  - `packages/ui`: primitives (cards, badges, callouts, tables, provenance card, states).
  - `packages/visualizations`:
    - `EChart`: theme-aware, with a table view and CSV/SVG/PNG export.
    - `ChoroplethMap`: MapLibre with bundled state geometry, so no tile server and no external requests.
    - `GraphView`: Cytoscape, with eight node families shown by both shape and colour.
  - `packages/types`: API contracts.
- **3D building viewer:** `three`, `@react-three/fiber` and `drei`. It shows conceptual building systems on a fictional building and has an accessible 2D SVG alternative. It never shows security devices or real layouts.
- **Navigation:** `src/lib/nav.ts` is the single source of truth for the 9 groups and their modules. The sidebar, breadcrumbs, browse pages, command palette and tests all read it.
- **State:**
  - Shareable state lives in the URL (`useUrlState`).
  - Guest bookmarks, course progress and guest assessments live in `localStorage` and never leave the browser.
- **Content modules** are built from two components:
  - `Library`: a searchable, faceted list.
  - `ContentDetailPage`: sections, sources, and related records from the knowledge graph.

## Extending to another sector

Sector identity is data, not code:

- `sector_core/sectors.py` holds the registry of 16 sectors and a `SectorConfig` for the primary one. `ATLAS_SECTOR` selects it.
- Content, metrics, datasets, sources and the crosswalk are all seed files.

Adding a sector needs three things:

- its own seed directory;
- adapters for its sources;
- module pages where needed.

These parts are sector-neutral and reused as they are:

- the schema, workflow and disclosure layer;
- the graph builder, search and assistant;
- the simulation framework, calculators framework and UI kit.

## Technology choices and deviations from the brief

Used as recommended: Next.js, React, TypeScript, Tailwind, Lucide, ECharts, Cytoscape, MapLibre, Three.js / React Three Fiber, FastAPI, Pydantic, SQLAlchemy, Alembic, PostgreSQL (also SQLite), Docker Compose, GitHub Actions, Pytest, Vitest, Playwright with axe, Ruff, uv, pnpm.

Deliberately not used (yet), and why:

| Recommended | Decision |
|---|---|
| shadcn/ui, TanStack Table, React Flow, D3 | A small in-house kit (`packages/ui`) and ECharts cover current needs with fewer dependencies |
| Redis, Celery/queue | Ingestion is a CLI command and the rate limiter is in-process. A queue is needed only when the API runs as several processes |
| pgvector / embeddings | Retrieval uses an in-process keyword + TF-IDF hybrid, which works with no API key and no extension. That is adequate for about 1,000 content records |
| Neo4j | The graph (about 1,050 nodes and 8,500 edges) is stored relationally and served to Cytoscape |
| PostGIS, DuckDB, Polars | State-level choropleths need no spatial database, and data volumes are small |
| Object storage | Snapshots are JSON files in the repository |

These are recorded as pending options in `IMPLEMENTATION_PLAN.md`, not as completed work.
