import Link from "next/link";
import { Box } from "lucide-react";
import { Badge, Callout, Card, DefinitionList } from "@atlas/ui";
import { detailMetadata } from "@/components/content";
import { SubsectorChips, refMap } from "@/components/facilities/links";
import { RecordPage, type Section } from "@/components/facilities/RecordPage";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("facility_archetypes", (await params).slug); }

export default async function Page({ params }: P) {
  const { slug } = await params;
  const [systems, tech, regs, types] = await Promise.all([refMap("building_systems"), refMap("technologies"), refMap("regulatory_documents"), refMap("building_types")]);
  // Order follows data/seeds/content/FORMAT.md.
  const sections: Section[] = [
    { key: "definition", title: "Definition" }, { key: "classification", title: "Classification" },
    { key: "typical_purpose", title: "Typical purpose" }, { key: "economic_function", title: "Economic function" },
    { key: "ownership_models", title: "Ownership models" }, { key: "management_models", title: "Management models" },
    { key: "typical_operations", title: "Typical operations" },
    { key: "major_building_systems", title: "Major building systems", maps: [systems] },
    { key: "common_technologies", title: "Common technologies", maps: [tech] },
    { key: "resource_requirements", title: "Resource requirements" }, { key: "workforce_categories", title: "Workforce" },
    { key: "supply_chain_categories", title: "Supply chain categories" },
    { key: "sustainability_considerations", title: "Sustainability considerations" },
    { key: "accessibility_considerations", title: "Accessibility considerations" },
    { key: "general_safety_considerations", title: "General safety considerations" },
    { key: "cybersecurity_governance", title: "Cybersecurity governance" },
    { key: "business_continuity", title: "Business continuity" },
    { key: "regulatory_considerations", title: "Regulatory considerations", maps: [regs] },
    { key: "related_research_topics", title: "Related research topics" },
  ];
  return <RecordPage table="facility_archetypes" slug={slug} moduleHref="/facilities" sections={sections}
    notice={(d) => <Callout title="Generic teaching model">{d.notice ?? "A generic, educational archetype. It does not describe any real facility, its layout or its security arrangements."}</Callout>}
    aside={(d) => {
      const bt = d.building_type ? types.get(d.building_type) : undefined;
      const profile = d.details.viewer_profile as string | undefined;
      return (
        <>
          <Card>
            <h2 className="mb-2 text-base font-semibold">At a glance</h2>
            <DefinitionList items={[
              ["Subsectors", <SubsectorChips key="s" slugs={d.subsectors} />],
              ["Building type", bt ? <Link key="b" href={bt.route} className="link">{bt.name}</Link> : <span key="b">{d.building_type ?? "—"}</span>],
              ["NAICS codes", (d.naics ?? []).length ? <span key="n" className="flex flex-wrap gap-1">{(d.naics as string[]).map((c) => <Link key={c} href={`/industries/${c}`} className="num rounded border border-line px-1.5 py-0.5 text-xs hover:border-accent">{c}</Link>)}</span> : "—"],
              ["CBECS activity", d.cbecs_activity ?? "—"],
            ]} />
            <p className="mt-3 text-xs text-muted">The CBECS activity is the closest principal building activity in the EIA Commercial Buildings Energy Consumption Survey, which covers the whole commercial building stock, not only this sector.</p>
          </Card>
          {profile && (
            <Card>
              <h2 className="mb-1 text-base font-semibold">Systems viewer</h2>
              <p className="mb-2 text-sm text-muted">A conceptual, fictional massing model of this kind of building with its system layers.</p>
              <Link href={`/building-viewer?profile=${encodeURIComponent(profile)}`} className="link inline-flex items-center gap-1.5 text-sm"><Box size={14} aria-hidden />Explore this building type in the systems viewer</Link>
              <div className="mt-2"><Badge>Viewer profile: {profile}</Badge></div>
            </Card>
          )}
        </>
      );
    }} />;
}
