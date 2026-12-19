import Link from "next/link";
import type { Metadata } from "next";
import type { ContentListItem } from "@atlas/types";
import { Callout, Card } from "@atlas/ui";
import { Library } from "@/components/Library";
import { getList } from "@/components/content";
import { SUBSECTOR_NAME, subsectorFacetValues } from "@/components/facilities/links";

export const metadata: Metadata = { title: "Facility Archetypes", description: "Generic teaching profiles of the kinds of facilities in the Commercial Facilities sector: what each is for, how it runs, the building systems and technology it relies on, and how safety, accessibility, cybersecurity and continuity apply." };

export default async function Page({ searchParams }: { searchParams: Promise<{ subsector?: string; building_type?: string; category?: string }> }) {
  const sp = await searchParams;
  const types = await getList("building_types").catch(() => null);
  const typeValues = (types?.items ?? []).map((t) => ({ value: t.slug, label: t.name }));
  return <Library href="/facilities" table="facility_archetypes" title="Facility Archetypes" noun="archetypes"
    description="Generic profiles of the kinds of places that make up the Commercial Facilities sector - hotels, arenas, malls, theaters, office towers, fairgrounds and more. Each explains what the facility is for, how it typically runs, and which building systems, technologies and responsibilities come with it."
    facets={[
      { key: "subsectors", label: "Subsector", values: subsectorFacetValues },
      { key: "building_type", label: "Building type", values: typeValues.length ? typeValues : undefined },
      { key: "category", label: "Primary subsector group" },
    ]}
    initial={{ ...(sp.subsector ? { subsectors: sp.subsector } : {}), ...(sp.building_type ? { building_type: sp.building_type } : {}), ...(sp.category ? { category: sp.category } : {}) }}
    metaKeys={[{ key: "cbecs_activity", label: "CBECS:", tone: "neutral" }]}
    notice={<Callout title="Generic teaching models, not real sites">Every archetype describes a <em>kind</em> of facility. None describes a real building, operator, floor plan, occupancy or security arrangement, and the Atlas holds no facility-level data. Use them to learn how facilities of each type generally work.</Callout>}
    before={(items: ContentListItem[]) => (
      <Card>
        <h2 className="text-base font-semibold">Archetypes by subsector</h2>
        <p className="mt-1 text-sm text-muted">Many archetypes belong to more than one subsector, so these counts overlap. Select a subsector to filter the library below.</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {subsectorFacetValues.map((s) => (
            <li key={s.value}><Link href={`/facilities?subsector=${s.value}`} className="flex h-full items-baseline justify-between gap-2 rounded-lg border border-line p-3 hover:border-accent">
              <span className="text-sm font-semibold">{SUBSECTOR_NAME[s.value]}</span>
              <span className="num text-lg font-semibold">{items.filter((i) => ((i as any).subsectors ?? []).includes(s.value)).length}</span>
            </Link></li>
          ))}
        </ul>
        <p className="mt-3 text-sm">See how these building forms work inside: <Link href="/building-viewer" className="link">Building Systems Viewer</Link> · <Link href="/building-types" className="link">Building types</Link></p>
      </Card>
    )} />;
}
