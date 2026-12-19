import Link from "next/link";
import { Callout, Card, DefinitionList } from "@atlas/ui";
import { detailMetadata, getList } from "@/components/content";
import { RecordPage } from "@/components/facilities/RecordPage";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("building_types", (await params).slug); }

export default async function Page({ params }: P) {
  const { slug } = await params;
  const archetypes = await getList("facility_archetypes").catch(() => null);
  const mine = (archetypes?.items ?? []).filter((a) => a.building_type === slug);
  return <RecordPage table="building_types" slug={slug} moduleHref="/building-types"
    sections={[
      { key: "plain_language", title: "In plain language" }, { key: "technical", title: "Technical description" },
      { key: "typical_uses", title: "Typical uses" }, { key: "energy_profile", title: "Energy profile" },
    ]}
    after={() => (
      <Card>
        <h2 className="text-base font-semibold">Facility archetypes of this type</h2>
        {mine.length ? (
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">{mine.map((a) => <li key={a.slug}><Link href={a.route} className="link">{a.name}</Link></li>)}</ul>
        ) : <p className="mt-1 text-sm text-muted">No published archetype is assigned to this building type yet.</p>}
      </Card>
    )}
    aside={(d) => (
      <Card>
        <h2 className="mb-2 text-base font-semibold">CBECS alignment</h2>
        <DefinitionList items={[["CBECS principal building activity", d.cbecs_activity ?? "—"]]} />
        {d.details.cbecs_coverage_note && <p className="mt-3 text-sm">{d.details.cbecs_coverage_note}</p>}
        <div className="mt-3"><Callout title="Whole commercial stock">CBECS covers the whole U.S. commercial building stock, not only the Commercial Facilities sector, so its figures are not sector counts.</Callout></div>
      </Card>
    )} />;
}
