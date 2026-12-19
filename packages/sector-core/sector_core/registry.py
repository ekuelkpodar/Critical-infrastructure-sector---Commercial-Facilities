"""Registry describing each content table: its model, knowledge-graph prefix/type and public route.

A new sector reuses this registry unchanged; a new *kind* of content is one entry here plus one YAML file.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from . import models as m


@dataclass(frozen=True)
class ContentType:
    table: str
    model: type
    prefix: str
    node_type: str          # knowledge-graph entity type
    label: str              # human label (singular)
    route: str              # public route template, {slug} substituted
    columns: tuple[str, ...] = ()        # top-level YAML fields stored as real columns
    extras: tuple[str, ...] = ()         # top-level YAML fields stored in `extra`
    children: tuple[str, ...] = field(default=())  # nested collections handled by the loader

    def route_for(self, record: Any) -> str:
        if self.table == "guidance_topics":
            return f"{GUIDANCE_MODULE_ROUTES.get(record.module, '/resilience')}/{record.slug}"
        if self.table == "technologies" and (record.category or "") == "Emerging technologies":
            return f"/emerging-tech/{record.slug}"
        return self.route.format(slug=record.slug)


GUIDANCE_MODULE_ROUTES = {
    "physical-security": "/physical-security",
    "emergency-preparedness": "/emergency",
    "resilience": "/resilience",
    "business-continuity": "/continuity",
    "privacy": "/privacy",
}

CONTENT_TYPES: dict[str, ContentType] = {c.table: c for c in [
    ContentType("subsectors", m.Subsector, "subsector", "CommercialFacilitySubsector", "Subsector", "/subsectors/{slug}", columns=("naics",)),
    ContentType("building_types", m.BuildingType, "buildingtype", "BuildingType", "Building type", "/building-types/{slug}",
                columns=("cbecs_activity",)),
    ContentType("facility_archetypes", m.FacilityArchetype, "archetype", "FacilityArchetype", "Facility archetype", "/facilities/{slug}",
                columns=("subsectors", "building_type", "cbecs_activity", "naics")),
    ContentType("building_systems", m.BuildingSystem, "system", "BuildingSystem", "Building system", "/building-systems/{slug}"),
    ContentType("technologies", m.Technology, "technology", "Technology", "Technology", "/technology/{slug}"),
    ContentType("business_processes", m.BusinessProcess, "process", "BusinessProcess", "Business process", "/processes/{slug}",
                columns=("subsectors",)),
    ContentType("threat_categories", m.ThreatCategory, "threat", "ThreatCategory", "Threat category", "/cyber/{slug}"),
    ContentType("security_controls", m.SecurityControl, "control", "SecurityControl", "Security control", "/cyber-defense/{slug}"),
    ContentType("safety_controls", m.SafetyControl, "safety", "SafetyControl", "Safety topic", "/public-safety/{slug}"),
    ContentType("guidance_topics", m.GuidanceTopic, "guidance", "GuidanceTopic", "Guidance topic", "/resilience/{slug}", columns=("module",)),
    ContentType("regulatory_documents", m.RegulatoryDocument, "regulation", "Regulation", "Regulation or standard", "/regulations/{slug}",
                columns=("issuing_authority", "jurisdiction", "doc_type", "publication_date", "revision_date", "effective_date", "legal_status", "official_url"),
                children=("versions",)),
    ContentType("incidents", m.Incident, "incident", "Incident", "Incident", "/incidents/{slug}",
                columns=("date", "incident_category", "investigation_status", "official_url"), children=("lessons",)),
    ContentType("organizations", m.Organization, "org", "Organization", "Organization", "/organizations/{slug}",
                columns=("website", "hq_country", "org_type"), extras=("parent",)),
    ContentType("organization_categories", m.OrganizationCategory, "orgcat", "OrganizationCategory", "Organization category", "/organizations?type={slug}"),
    ContentType("occupations", m.Occupation, "occupation", "Occupation", "Occupation", "/workforce/{slug}", columns=("soc_code",)),
    ContentType("industry_categories", m.IndustryCategory, "category", "EcosystemCategory", "Ecosystem category", "/ecosystem/{slug}", children=("crosswalk",)),
    ContentType("learning_courses", m.LearningCourse, "course", "LearningModule", "Course", "/academy/{slug}",
                columns=("level",), children=("modules", "quiz")),
    ContentType("glossary_terms", m.GlossaryTerm, "term", "GlossaryTerm", "Glossary term", "/glossary?term={slug}"),
    ContentType("learning_paths", m.LearningPath, "path", "LearningPath", "Learning path", "/learning-paths/{slug}"),
    ContentType("simulation_models", m.SimulationModel, "simulation", "SimulationModel", "Simulation model", "/simulation?model={slug}"),
    ContentType("assessment_templates", m.AssessmentTemplate, "assessment", "AssessmentTemplate", "Assessment template", "/assessment"),
]}

PREFIX_TO_TYPE: dict[str, ContentType] = {c.prefix: c for c in CONTENT_TYPES.values()}

REL_TYPES = (
    "BELONGS_TO", "CLASSIFIED_AS", "CONTAINS", "OPERATES_IN", "USES", "SUPPORTS", "PROVIDES", "CONSUMES",
    "DEPENDS_ON_CATEGORY", "REQUIRES", "REGULATED_BY", "GOVERNED_BY", "IMPLEMENTS", "MITIGATED_BY", "PROTECTED_BY",
    "MEASURED_BY", "EMPLOYS", "ASSOCIATED_WITH", "STUDIED_BY", "DOCUMENTED_BY", "DERIVED_FROM", "RELATED_TO",
    "EXPLAINED_BY", "SIMULATED_BY", "SUPPLIES_CATEGORY", "LOCATED_IN_REGION",
)

ENTITY_TYPES = (
    "CriticalInfrastructureSector", "CommercialFacilitySubsector", "FacilityArchetype", "BuildingType", "BuildingSystem",
    "Technology", "BusinessProcess", "Organization", "OrganizationCategory", "Occupation", "Industry", "NAICSCode",
    "EcosystemCategory", "GeographicRegion", "EconomicIndicator", "Dataset", "Regulation", "Standard", "ThreatCategory",
    "SecurityControl", "SafetyControl", "GuidanceTopic", "Incident", "ResearchPaper", "LearningModule", "GlossaryTerm",
    "LearningPath", "SimulationModel", "AssessmentTemplate", "Source",
)


def parse_related(entry: str) -> tuple[str, str]:
    """'GOVERNED_BY regulation:nist-csf-2' -> ('GOVERNED_BY', 'regulation:nist-csf-2')."""
    parts = entry.strip().split(None, 1)
    if len(parts) == 2 and parts[0] in REL_TYPES:
        return parts[0], parts[1].strip()
    return "RELATED_TO", entry.strip()
