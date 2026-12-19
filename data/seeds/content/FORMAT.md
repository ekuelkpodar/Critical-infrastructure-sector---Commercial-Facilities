# Seed content format (Commercial Facilities)

Every `*.yaml` file in this directory is loaded by `atlas seed`. Several files may share one table
(for example `facility_archetypes_a.yaml` and `facility_archetypes_b.yaml`); slugs must be unique
across all files of a table. The canonical slug list for every table is in `REGISTRY.md`: **a `related`
entry, a slug list field or a cross-reference may only use slugs listed there** (or slugs defined in
the same file). Anything else is reported by the loader as a dangling reference and dropped, and the
test suite requires zero warnings.

```yaml
table: <table name>
sources:                       # OPTIONAL sources not already in ../sources.yaml (real, checkable URLs only)
  - {slug: some-slug, name: "...", publisher: "...", url: "https://...", license: "...", access_method: manual}
items:
  - slug: kebab-case
    name: Display name
    category: Grouping label used for filters
    summary: One or two plain-language sentences a beginner can follow.
    details:                   # ordered mapping; each value is a string or a list of strings
      some_field: text
      other_field: [item, item]
    sources: [source-slug]     # at least one; from ../sources.yaml or this file's `sources`
    related: ["control:network-segmentation", "GOVERNED_BY regulation:nist-csf-2"]
    last_verified: 2026-12-19
```

`related` entries are knowledge-graph keys `<prefix>:<slug>`, optionally preceded by a relationship type
(default `RELATED_TO`). Relationship types:

BELONGS_TO, CLASSIFIED_AS, CONTAINS, OPERATES_IN, USES, SUPPORTS, PROVIDES, CONSUMES, DEPENDS_ON_CATEGORY,
REQUIRES, REGULATED_BY, GOVERNED_BY, IMPLEMENTS, MITIGATED_BY, PROTECTED_BY, MEASURED_BY, EMPLOYS,
ASSOCIATED_WITH, STUDIED_BY, DOCUMENTED_BY, DERIVED_FROM, RELATED_TO, EXPLAINED_BY, SIMULATED_BY

Direction reads "this record → REL → target", e.g. an archetype `USES system:hvac`, a control
`MITIGATED_BY` is written on the threat side (`threat:ransomware MITIGATED_BY control:backup-management`).

## Universal explanatory keys

Where a table lists them, `plain_language` (beginner, short sentences, jargon defined) and `technical`
(professional / researcher depth) give the two reading levels shown by the level switch in the UI.

## Tables

| table | prefix | top-level extras | `details` keys (in this order) |
|---|---|---|---|
| subsectors | subsector | naics[] (NAICS 2022 codes as strings) | plain_language, technical, what_it_includes[], industry_structure, revenue_models[], operations[], key_technologies[], digital_systems[], safety_overview[], resilience_overview[], cybersecurity_governance[], privacy_considerations, accessibility, regulatory_overview[], workforce[], trends[], statistical_scope_note |
| facility_archetypes | archetype | subsectors[] (subsector slugs, first = primary), building_type (buildingtype slug), cbecs_activity (CBECS principal building activity label or null), naics[] | definition, classification, typical_purpose, economic_function, ownership_models[], management_models[], typical_operations[], major_building_systems[] (system slugs), common_technologies[] (technology slugs), resource_requirements[], workforce_categories[], supply_chain_categories[], sustainability_considerations[], accessibility_considerations[], general_safety_considerations[], cybersecurity_governance[], business_continuity[], regulatory_considerations[] (regulation slugs), related_research_topics[], viewer_profile (one of: tower, midrise, lowrise-box, campus, arena, stadium, theater, hall, mall, outdoor-site, hotel-tower, resort) |
| building_types | buildingtype | cbecs_activity | plain_language, technical, typical_uses[], energy_profile, cbecs_coverage_note |
| building_systems | system | — | layer (envelope / structural / mechanical / electrical / plumbing / environmental / digital / energy / sustainability / facility-management / life-safety / vertical-transport / security), plain_language, what_it_does, why_it_matters, use_cases[], associated_subsectors[] (subsector slugs), lifecycle, maintenance_responsibilities[], reliability_considerations, defensive_security_principles[], standards[], emerging_innovations[] |
| technologies | technology | — | same keys as building_systems; layer one of enterprise-it / business-application / ot / iot / cloud / emerging |
| business_processes | process | subsectors[] | plain_language, steps[], systems_used[] (system or technology slugs), roles[], key_metrics[], continuity_considerations[], related_controls[] (control slugs) |
| organizations | org | website, hq_country, org_type, parent (org slug or null) | role_in_sector, programs_and_resources[], relevant_subsectors[], educational_resources[] (URLs) |
| organization_categories | orgcat | — | description |
| occupations | occupation | soc_code (SOC 2018) | plain_language, typical_tasks[], relevant_subsectors[], related_systems[], skills[] |
| threat_categories | threat | — | plain_language, business_consequences[], relevant_subsectors[], defensive_principles[], prevention[], detection[], incident_response[], recovery[], workforce_education[], guidance[] |
| security_controls | control | — | csf_function (Govern / Identify / Protect / Detect / Respond / Recover), plain_language, objective, business_justification, asset_categories[], relevant_subsectors[], threats_addressed[] (threat slugs), implementation_guidance[], responsible_role, expected_evidence[], success_metrics[], review_frequency, maturity_levels[] (exactly 5 strings, Initial→Optimized), framework_mappings[], limitations, building_technology_note |
| safety_controls | safety | — | plain_language, what_it_is, why_it_matters, key_elements[], common_pitfalls[], relevant_subsectors[], related_requirements[] |
| guidance_topics | guidance | module (physical-security / emergency-preparedness / resilience / business-continuity / privacy) | plain_language, principles[], checklist[], training_points[] |
| regulatory_documents | regulation | issuing_authority, jurisdiction, doc_type, publication_date, revision_date, effective_date, legal_status, official_url, versions[] ({label, date, change_summary}) | regulatory_category, scope, applicable_organizations, relevant_subsectors[], general_responsibilities[], relevant_controls[] (control or safety slugs), jurisdiction_note |
| incidents | incident | date, incident_category, investigation_status, official_url, lessons[] ({lesson, kind: organizational_lesson / defensive_recommendation, evidence_status: verified / preliminary / unverified}) | subsector (slug), documented_facts[], timeline[], business_impact, public_impact, recovery, findings[], unknowns[], applicable_controls[] (control/safety slugs), confidence (high / medium / low) |
| learning_courses | course | level (beginner / intermediate / professional / researcher), modules[] ({slug, title, body[] paragraphs, key_terms[] ({term, definition}), see_also[] (app routes)}), quiz[] ({q, options[], answer (0-based), explain}) | objectives[], prerequisites[] (course slugs), estimated_minutes, further_reading[] (source slugs), diagram (one of: lifecycle, layers, network, matrix, flow, none) |
| glossary_terms | term | — | definition, plain_language, see_also[] (app routes) |
| learning_paths | path | — | audience, courses[] (course slugs, ordered), outcomes[] |
| industry_categories | category | crosswalk[] ({system, code, title, note}) | role, examples[], relationship_to_sector |
| simulation_models | simulation | — | (see data/synthetic) |
| assessment_templates | assessment | — | (see assessment_templates.yaml) |

`doc_type` values: federal_law, state_law, local_law, regulation, adopted_code, model_code, contractual,
voluntary_standard, best_practice, guidance, program, proposed_rule, superseded.

Dates are ISO `YYYY-MM-DD` (or `YYYY`), quoted. Use `null` when unknown.
**Never invent statistics, citations, codes, standard section numbers or URLs.** Omit what you cannot support.
All facility examples are generic. Nothing describes a real site's layout, security arrangements,
occupancy, access points or vulnerabilities.
