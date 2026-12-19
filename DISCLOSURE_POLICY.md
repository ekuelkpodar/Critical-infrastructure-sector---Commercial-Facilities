# Disclosure policy

The Commercial Facilities Intelligence Atlas exists for education, public safety, defensive cybersecurity and resilience. It must never become a tool for reconnaissance, targeting or attack planning against the places where people gather.

Commercial facilities are open to the public by design. That is why their sensitive operational detail matters. Public availability of a source does not make every combination of its data appropriate to republish. This policy covers three things:

- what the platform publishes;
- what it refuses to hold;
- how that is enforced.

## What the Atlas publishes

- **Statistics:** national, Census region, Census division and state-level figures from public statistical programs. Source suppression is preserved.
- **Educational descriptions** of:
  - the eight subsectors;
  - generic facility *archetypes* and building types;
  - conceptual building systems and technologies;
  - threat *categories*, defensive controls and public-safety practices;
  - regulations and standards, summarised rather than reproduced;
  - publicly documented incidents.
- **Relationships between categories:** subsectors, industries, building systems, sectors. Each relationship carries its evidence, confidence and review date.
- **Synthetic material:** simulations and calculators run on fictional properties and systems.

## What the Atlas does not hold or publish

- Coordinates, addresses or names of individual facilities in any statistical layer, and any map layer below state level.
- Real building floor plans or site layouts, and locations of security equipment, cameras, access points or guard posts.
- Access procedures, guard deployment, blind spots or other operational security detail of any real site.
- Facility-specific operational dependencies, network diagrams, device configurations or credentials.
- Facility-level security or safety ratings, and any ranking that would identify "high-impact" or "soft" targets.
- Real-time or near-real-time occupancy of any venue.
- Sensitive infrastructure inventories tied to a place or organisation.
- Offensive techniques: exploit development, scanning, credential attacks, bypass methods, or ways to defeat screening.
- Users' private assessment results.

The archetype library and the 3D/2D building viewer show **generic, fictional** buildings. Building systems are drawn conceptually (for example "HVAC plant", "building management system"). Security devices and their positions are never drawn.

## Enforcement in the system

| Control | Where |
|---|---|
| Regions restricted to nation, Census region, Census division and state. Other codes are rejected at load | `atlas_ingestion.core.validate_records`, database check constraint |
| Observation entities restricted to categories such as industries, building activities and construction types. There is no facility entity type | `sector_core.disclosure.ALLOWED_OBSERVATION_ENTITIES` |
| Deny-list of sensitive field names stripped from every public response: coordinates, addresses, floor plans, access points, camera locations, guard posts, blind spots, real-time occupancy, security ratings and others | `sector_core.disclosure.scrub` / `FORBIDDEN_PUBLIC_FIELDS` |
| Minimum cell size for platform-computed aggregates (`ATLAS_MIN_CELL_SIZE`). Source suppression flags preserved, and suppressed values are NULL | `sector_core.disclosure.cell_is_disclosable`, loader, API |
| Subsector footprints are left blank when any component is suppressed, so a suppressed cell cannot be recovered by subtraction | `atlas_api.commercial.footprint` |
| Only `published` records with a public classification are served | `public_filter` on every public query |
| Nothing is published automatically. An administrator approves each dataset version | review queue |
| Shared collections limited to an allow-list of public routes | `routers/private.py` |
| The assistant declines these request types, answers only from published content, and is read-only: facility reconnaissance, offensive techniques, harm, targeting, real-time occupancy, prompt injection and private-data requests | `atlas_research.assistant` |
| Simulations accept only bounded abstract parameters on fictional systems. Sensitivity analysis varies defensive levers only. No real network can be imported | `atlas_simulation.models` |

Automated tests in `tests/api` cover each of these.

## Reviewing new data or content

Before approving anything in the review queue, a reviewer should ask:

1. Does it stay at or above state level?
2. Could it be combined with other Atlas data to profile a specific venue, store, hotel or property?
3. Does it preserve the source's suppression?
4. Does it describe how to defend rather than how to attack?
5. Is every claim sourced and dated?

If any answer is unsatisfactory, reject it. Rejected versions are retained but can never be published.

## Reporting a concern

If you believe something in the Atlas could enable harm, or reveals information about a specific facility or organisation, report it to the maintainers privately (see `SECURITY.md`). Content of concern is withdrawn first and assessed second.
