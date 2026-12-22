# Commercial Facilities Intelligence Atlas

**Understanding, Visualizing and Protecting America's Commercial Facilities Infrastructure** · Applied Insight · Sector 02 of the 16 U.S. critical infrastructure sectors

A working web application about the U.S. Commercial Facilities Sector: the shopping centers, hotels, casinos, stadiums, arenas, theaters, convention centers, office properties and outdoor events where large numbers of people gather. It covers:

- what each of the eight CISA subsectors includes;
- how big their industries are, at state level and above;
- how buildings and their systems work;
- how the sector depends on the other 15 sectors;
- how owners and operators keep people, operations and data safe and resilient.

It is built for students, facility and property professionals, defenders, researchers and policymakers.

It is deliberately **not** a facility directory or a reconnaissance tool. Nowhere in it are there:

- facility locations or floor plans;
- security-equipment or access-point positions;
- guard deployment, real-time occupancy or security ratings of real places.

See [DISCLOSURE_POLICY.md](DISCLOSURE_POLICY.md).

The project page is [docs/index.html](docs/index.html). It is a static screenshot tour, ready for GitHub Pages: set the source to `docs/` on the default branch.

![National overview: KPI cards with period, scope, source and verification date](docs/screenshots/overview.png)

## Screenshots

All 18 screenshots are of the running application with the data committed in this repository; none are mock-ups. Regenerate them with `node scripts/capture-screenshots.mjs` while the app is running. To refresh some of them only, pass their names, for example `node scripts/capture-screenshots.mjs atlas graph`.

| | |
|---|---|
| **Home** — the eight subsectors and every module.<br>![Home page](docs/screenshots/home.png) | **National overview (dark theme)** — sourced KPIs, subsector footprints, units never mixed.<br>![National overview in the dark theme](docs/screenshots/overview-dark.png) |
| **All subsectors** — side-by-side CBP and QCEW footprints, never merged.<br>![All subsectors](docs/screenshots/subsectors.png) | **Subsector dashboard** — Lodging: pathway, footprint, trend, crosswalk.<br>![Lodging subsector dashboard](docs/screenshots/subsector-lodging.png) |
| **Geographic atlas** — location quotients centred on 1.0, state level and above.<br>![Geographic atlas](docs/screenshots/atlas.png) | **Atlas by Census division** — CBECS building stock where EIA publishes it.<br>![Atlas by Census division](docs/screenshots/atlas-divisions.png) |
| **Facility archetype** — a generic teaching model, never a real site.<br>![Regional enclosed mall archetype](docs/screenshots/facility-archetype.png) | **Building systems viewer, 3D** — conceptual layers on a fictional stadium.<br>![3D building systems viewer](docs/screenshots/building-viewer-3d.png) |
| **Building systems viewer, 2D** — the accessible section-diagram alternative.<br>![2D building systems diagram](docs/screenshots/building-viewer-2d.png) | **Knowledge graph** — a guided path from a documented breach to its controls.<br>![Knowledge graph guided path](docs/screenshots/graph.png) |
| **Economic intelligence** — establishments, employment and wages by subsector.<br>![Economic intelligence](docs/screenshots/economy.png) | **Cyber defense center** — 64 controls by NIST CSF 2.0 function.<br>![Cyber defense center](docs/screenshots/cyber-defense.png) |
| **Simulation laboratory** — fictional systems, uncertainty bands, scenario comparison.<br>![Simulation laboratory](docs/screenshots/simulation.png) | **Financial calculators** — RevPAR and 14 more, each with formula and worked example.<br>![Financial calculators](docs/screenshots/calculators.png) |
| **Maturity self-assessment** — 16 domains, 0–5 or not applicable, private.<br>![Maturity self-assessment](docs/screenshots/assessment.png) | **Assistant** — cited answers from published content, read-only.<br>![Applied Insight Commercial Facilities Assistant](docs/screenshots/assistant.png) |
| **Regulations and standards** — legal status and verification date on every entry.<br>![Regulations and standards](docs/screenshots/regulations.png) | **National overview (light theme)**<br>![National overview in the light theme](docs/screenshots/overview.png) |

## What is in it

There are 9 navigation groups and 48 modules.

| Group | Modules |
|---|---|
| Explore | National overview, geographic atlas (state / division / region, location quotients, change layers), knowledge graph (about 1,050 nodes and 8,500 edges, 5 guided paths), cross-sector dependencies (15 profiles) |
| Subsectors | All subsectors, plus a dashboard for each of the eight: Entertainment and Media, Gaming, Lodging, Outdoor Events, Public Assembly, Real Estate, Retail, Sports Leagues |
| Facilities | 87 facility archetypes, 19 CBECS-aligned building types, the 3D/2D building systems viewer, 56 operations and processes |
| Intelligence | Industries and the versioned NAICS crosswalk, economy, energy (CBECS), construction (C30), statistics explorer, supply chain, 40 organisations, workforce (24 occupations) |
| Technology | 38 building systems, technologies, emerging technologies |
| Security and Safety | 16 threat categories, 64 cyber controls, physical security, 32 public-safety topics, emergency management, continuity, resilience, privacy, 27 incident case studies, 40 regulations and standards |
| Research and Simulation | 10 simulations with Monte Carlo bands, sensitivity and scenario comparison, 15 financial calculators, research index (OpenAlex), maturity self-assessment |
| Learning | 32 courses with 185 quiz questions, 7 learning paths, 200 glossary terms, reports and shareable collections |
| Data and Administration | Source registry and datasets, review queue, roles, audit log, the Applied Insight Commercial Facilities Assistant |

**Real data loaded today**, from committed snapshots:

- Census County Business Patterns;
- BLS Quarterly Census of Employment and Wages;
- Census Statistics of U.S. Businesses;
- EIA CBECS 2018;
- Census construction spending (C30);
- BEA GDP by industry (value added), from BEA's release workbook;
- Census monthly retail and food services sales, via FRED's CSV download;
- OpenAlex publications.

**Not loaded:** BLS CES and proprietary market data. These are listed honestly in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) and shown in the app as "not available" rather than estimated.

No federal program counts commercial facilities. The Atlas therefore shows the NAICS industries mapped to each subsector through a versioned crosswalk, and labels them as such. See [METHODOLOGY.md](METHODOLOGY.md).

## Quick start

Requirements: [uv](https://docs.astral.sh/uv/) (it installs Python for you), Node 22 and pnpm.

```bash
pnpm setup        # uv sync, pnpm install, create the database, load seeds and data snapshots
pnpm dev:api      # terminal 1 - API on http://127.0.0.1:8000  (docs at /api/docs)
pnpm dev:web      # terminal 2 - web app on http://localhost:3000
```

No configuration or API key is needed:

- The default database is a SQLite file at `data/atlas.db`.
- All data comes from snapshots committed under `data/seeds/`.

To use PostgreSQL, an AI model for the assistant, or keys for the optional BEA / FRED / Census adapters (BEA and FRED also work without keys), copy `.env.example` to `.env`.

```bash
ATLAS_DATABASE_URL=postgresql://localhost/atlas uv run atlas migrate && uv run atlas seed
docker compose up --build      # PostgreSQL + API + web
```

To get an administrator account, either:

- set `ATLAS_BOOTSTRAP_ADMIN_EMAIL` before registering with that address, or
- run `uv run atlas set-role <email> administrator`.

## Tests

```bash
pnpm test:api     # 134 pytest tests: rules, parsers, crosswalk, simulations, calculators, API, auth, privacy isolation
                  # SQLite by default; ATLAS_TEST_DATABASE_URL=postgresql+psycopg://... for PostgreSQL (needs an empty database)
pnpm test:web     # 15 Vitest unit tests
pnpm build && pnpm --filter @atlas/web exec next start   # then, with the API running:
pnpm test:e2e     # 114 Playwright tests: every route, key flows, axe accessibility (light and dark), mobile
pnpm typecheck && uv run ruff check .
```

## Repository layout

```
apps/api            FastAPI application, CLI (`atlas`), seed loader, crosswalk footprints
apps/web            Next.js application (App Router)
packages/sector-core   settings, database models, publication workflow, disclosure rules, sector registry
packages/ui, types, visualizations   shared React primitives, TypeScript contracts, chart/map/graph components
services/ingestion  source adapters and validation      services/analytics   observations, assessment, calculators
services/knowledge-graph  graph builder                 services/simulation  simulation models
services/research   search index and assistant
data/seeds          registry, crosswalk, content (YAML) and dated data snapshots
database/migrations Alembic migrations                   database/schemas    exported PostgreSQL schema
tests/api, tests/e2e    automated tests                  infrastructure      Dockerfiles
docs                design system, screenshots and the GitHub Pages project page (docs/index.html)
```

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md)
- [REFERENCE_PARITY.md](REFERENCE_PARITY.md): mapping from the Chemical reference implementation
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md): the status of everything, including what is unfinished
- [METHODOLOGY.md](METHODOLOGY.md)
- [DATA_SOURCES.md](DATA_SOURCES.md)
- [DATA_DICTIONARY.md](DATA_DICTIONARY.md)
- [DISCLOSURE_POLICY.md](DISCLOSURE_POLICY.md)
- [SECURITY.md](SECURITY.md)
- [PRIVACY.md](PRIVACY.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [CHANGELOG.md](CHANGELOG.md)
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md)

## Important notices

- **Use and advice.** Educational and research use only. This is not legal, safety, security, investment or compliance advice.
- **Statistics.** These are dated observations from the cited sources, with their limitations stated beside them. Verify against the source before relying on a figure.
- **Synthetic tools.** Simulations and calculator examples use fictional systems and numbers, and they are not predictions.
- **Maturity self-assessment.** This is a platform-specific educational tool, not an audit, a NIST certification or a regulatory determination.
