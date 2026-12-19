"""Build the knowledge graph from published reference content.

The graph is *derived*: it is rebuilt from the relational content on every seed, so a relationship can
never exist in the graph without a record (and provenance) behind it. Only sector-, industry- and
concept-level entities become nodes; there are no nodes for real facilities or locations below state.
"""
from __future__ import annotations

from datetime import date

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from sector_core import models as m
from sector_core.registry import CONTENT_TYPES, parse_related


def build_graph(session: Session) -> dict:
    session.execute(delete(m.KnowledgeGraphEdge))
    session.execute(delete(m.KnowledgeGraphNode))
    session.flush()
    nodes: dict[str, m.KnowledgeGraphNode] = {}
    edges: dict[tuple[str, str, str], m.KnowledgeGraphEdge] = {}
    dangling: list[str] = []
    sources = {s.slug: s for s in session.scalars(select(m.Source))}
    home = session.scalar(select(m.Sector).where(m.Sector.is_primary.is_(True)))
    sid = home.id if home else None

    def node(key: str, type_: str, label: str, summary: str | None, route: str | None, classification: str = "public_educational") -> None:
        nodes[key] = m.KnowledgeGraphNode(key=key, type=type_, label=label[:300], summary=summary, route=route,
                                          status="published", classification=classification, sector_id=sid)

    pending: list[dict] = []

    def edge(src: str | list[str], dst: str | list[str], rel: str, evidence: str, *, confidence: str = "medium", source_slug: str | None = None,
             verification: str = "editorial", review: date | None = None) -> None:
        """`dst` may be a list of candidate keys (a mixed slug list); the first that exists is used."""
        pending.append(dict(src=src, dst=dst, rel=rel, evidence=evidence, confidence=confidence, source_slug=source_slug,
                            verification=verification, review=review))

    for s in session.scalars(select(m.Sector)):
        node(f"sector:{s.slug}", "CriticalInfrastructureSector", f"{s.name} Sector", s.description,
             "/overview" if s.is_primary else f"/cross-sector?sector={s.slug}")
    for ind in session.scalars(select(m.Industry)):
        node(f"industry:{ind.code}", "Industry" if ind.level <= 3 else "IndustrySubsector", f"{ind.code} {ind.title}", ind.description, f"/industries/{ind.code}",
             "public_statistical")
        if ind.parent_code:
            edge(f"industry:{ind.code}", f"industry:{ind.parent_code}", "BELONGS_TO", f"{ind.classification_system} hierarchy: {ind.code} is part of {ind.parent_code}.",
                 confidence="high", source_slug="census-naics", verification="structural")

    used_sources: set[str] = set()
    for ct in CONTENT_TYPES.values():
        for rec in session.scalars(select(ct.model).where(ct.model.status == "published")):
            key = f"{ct.prefix}:{rec.slug}"
            ntype = ct.node_type
            if ct.table == "regulatory_documents" and rec.doc_type in ("voluntary_standard", "guidance"):
                ntype = "Standard"
            node(key, ntype, rec.name, rec.summary, ct.route_for(rec), rec.classification)
            first_source = (rec.source_refs or [None])[0]
            for entry in rec.related or []:
                rel, target = parse_related(str(entry))
                edge(key, target, rel, f"Editorial cross-reference recorded on the {ct.label.lower()} record “{rec.name}”.",
                     source_slug=first_source, review=rec.last_verified)
            for slug in rec.source_refs or []:
                if slug in sources and slug not in ("applied-insight-editorial", "applied-insight-synthetic"):
                    used_sources.add(slug)
                    edge(key, f"source:{slug}", "DOCUMENTED_BY", f"“{rec.name}” cites {sources[slug].name}.", confidence="high",
                         source_slug=slug, verification="structural", review=rec.last_verified)
            d = rec.details or {}
            struct = dict(source_slug=first_source, review=rec.last_verified, verification="structural")
            name = rec.name

            def each(field: str, prefixes: tuple[str, ...], rel: str, evidence: str, reverse: bool = False, *, _d=d, _key=key, _s=struct) -> None:
                for slug in _d.get(field) or []:
                    cands = [f"{p}:{slug}" for p in prefixes]
                    if reverse:
                        edge(cands if len(cands) > 1 else cands[0], _key, rel, evidence, **_s)
                    else:
                        edge(_key, cands if len(cands) > 1 else cands[0], rel, evidence, **_s)

            subs_of = list(getattr(rec, "subsectors", None) or [])
            if ct.table == "subsectors" and home:
                edge(key, f"sector:{home.slug}", "BELONGS_TO", "One of the eight subsectors CISA defines for the Commercial Facilities Sector.",
                     confidence="high", source_slug="cisa-commercial-facilities", verification="structural")
            elif ct.table == "facility_archetypes":
                for i, sub in enumerate(subs_of):
                    edge(key, f"subsector:{sub}", "BELONGS_TO" if i == 0 else "OPERATES_IN",
                         f"{name} is {'primarily' if i == 0 else 'also'} associated with this subsector (many-to-many; never summed).", **struct)
                if rec.building_type:
                    edge(key, f"buildingtype:{rec.building_type}", "CLASSIFIED_AS", f"{name} is typically housed in this building type.", **struct)
                for code in rec.naics or []:
                    edge(key, f"industry:{code}", "CLASSIFIED_AS", f"Establishments operating a {name.lower()} are usually classified in NAICS {code}.",
                         confidence="high", source_slug="census-naics", verification="structural")
                each("major_building_systems", ("system",), "USES", f"Listed as a major building system of a typical {name.lower()}.")
                each("common_technologies", ("technology",), "USES", f"Listed as a common technology of a typical {name.lower()}.")
                each("regulatory_considerations", ("regulation",), "REGULATED_BY",
                     f"Generally relevant to a {name.lower()}; applicability depends on jurisdiction and site-specific facts.")
            elif ct.table in ("building_systems", "technologies"):
                each("associated_subsectors", ("subsector",), "SUPPORTS", f"{name} is commonly found in this subsector.")
            elif ct.table == "business_processes":
                for sub in subs_of:
                    edge(key, f"subsector:{sub}", "OPERATES_IN", f"{name} is a business process of this subsector.", **struct)
                each("systems_used", ("system", "technology"), "USES", f"{name} relies on this system.")
                each("related_controls", ("control",), "PROTECTED_BY", f"This control helps protect the {name.lower()} process.")
            elif ct.table == "occupations":
                each("relevant_subsectors", ("subsector",), "EMPLOYS", f"This subsector employs {name.lower()}.", reverse=True)
                each("related_systems", ("system", "technology"), "USES", f"{name} work with this system.")
            elif ct.table == "threat_categories":
                each("relevant_subsectors", ("subsector",), "ASSOCIATED_WITH", f"{name} is a relevant threat category for this subsector.")
            elif ct.table == "security_controls":
                each("threats_addressed", ("threat",), "MITIGATED_BY", "The control record lists this threat category among those it addresses.", reverse=True)
            elif ct.table == "regulatory_documents":
                each("relevant_controls", ("control", "safety"), "IMPLEMENTS", f"This control helps meet expectations set by {name}.", reverse=True)
                each("relevant_subsectors", ("subsector",), "REGULATED_BY", f"{name} is generally relevant to this subsector.", reverse=True)
            elif ct.table == "incidents":
                if d.get("subsector"):
                    edge(key, f"subsector:{d['subsector']}", "ASSOCIATED_WITH", f"{name} affected this subsector.", **struct)
                each("applicable_controls", ("control", "safety"), "MITIGATED_BY", "Listed as a control relevant to the lessons of this incident.")
            elif ct.table == "learning_courses":
                each("prerequisites", ("course",), "REQUIRES", f"{name} builds on this course.")
            elif ct.table == "learning_paths":
                each("courses", ("course",), "CONTAINS", f"Part of the {name.lower()}.")
            elif ct.table == "organizations":
                parent = (rec.extra or {}).get("parent")
                if parent:
                    edge(key, f"org:{parent}", "BELONGS_TO", "Parent organisation as recorded in the organisation profile.", confidence="high", source_slug=first_source, verification="structural")
                each("relevant_subsectors", ("subsector",), "SUPPORTS", f"{name} supports this subsector.")

    for cw in session.scalars(select(m.ClassificationCrosswalk)):
        if cw.system == "NAICS2022":
            conf = {"core": "high", "partial": "medium"}.get(cw.match_quality, "low")
            edge(f"{cw.subject_type}:{cw.subject_slug}", f"industry:{cw.code}", "CLASSIFIED_AS",
                 f"Crosswalk v{cw.version}: NAICS {cw.code} is a {cw.match_quality} statistical match. {cw.inclusion_rationale or ''}".strip(),
                 confidence=conf, source_slug="census-naics", verification="structural")

    for slug in sorted(used_sources):
        s = sources[slug]
        node(f"source:{slug}", "Source", s.name, f"{s.publisher or ''}. {s.notes or ''}".strip(), f"/data?source={slug}")
    for ds in session.scalars(select(m.Dataset)):
        node(f"dataset:{ds.slug}", "Dataset", ds.name, ds.description, f"/data?dataset={ds.slug}", "public_statistical")
        if f"source:{ds.source.slug}" not in nodes:
            node(f"source:{ds.source.slug}", "Source", ds.source.name, ds.source.publisher, f"/data?source={ds.source.slug}")
        edge(f"dataset:{ds.slug}", f"source:{ds.source.slug}", "DOCUMENTED_BY", "Dataset registry entry.", confidence="high", source_slug=ds.source.slug, verification="structural")

    for rel in session.scalars(select(m.IndustryRelationship).where(m.IndustryRelationship.kind == "cross_sector")):
        edge(rel.from_key, rel.to_key, rel.rel_type, f"{rel.exchanged}. {rel.description or ''}".strip(),
             confidence=rel.confidence, source_slug=(rel.source_refs or [None])[0], verification=rel.evidence_status)

    session.add_all(nodes.values())
    session.flush()
    for p in pending:
        if isinstance(p["dst"], list):
            hit = next((c for c in p["dst"] if c in nodes), None)
            p["dst"] = hit or p["dst"][0]
        if isinstance(p["src"], list):
            hit = next((c for c in p["src"] if c in nodes), None)
            p["src"] = hit or p["src"][0]
        if p["src"] not in nodes or p["dst"] not in nodes:
            dangling.append(f"{p['src']} -{p['rel']}-> {p['dst']}")
            continue
        k = (p["src"], p["dst"], p["rel"])
        if k in edges or p["src"] == p["dst"]:
            continue
        src = sources.get(p["source_slug"] or "")
        edges[k] = m.KnowledgeGraphEdge(
            source_key=p["src"], target_key=p["dst"], rel_type=p["rel"], source_slug=p["source_slug"],
            citation_url=(src.url or None) if src else None, evidence=p["evidence"], confidence=p["confidence"],
            review_date=p["review"], verification_status=p["verification"], status="published",
            classification="public_educational")
    session.add_all(edges.values())
    session.flush()
    return {"nodes": len(nodes), "edges": len(edges), "dangling": dangling}
