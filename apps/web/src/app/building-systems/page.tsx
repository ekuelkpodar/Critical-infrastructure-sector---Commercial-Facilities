import Link from "next/link";
import type { Metadata } from "next";
import type { ContentListItem } from "@atlas/types";
import { Callout, Card } from "@atlas/ui";
import { Library } from "@/components/Library";
import { getList } from "@/components/content";
import { SYSTEM_LAYERS } from "@/components/facilities/layers";

export const metadata: Metadata = { title: "Building Systems Library", description: "Plain-language explanations of the building systems commercial facilities depend on - envelope, HVAC, electrical and energy, water, vertical transport, life safety and building automation - with lifecycle, maintenance, reliability and defensive security principles." };

export default async function Page({ searchParams }: { searchParams: Promise<{ layer?: string }> }) {
  const sp = await searchParams;
  const list = await getList("building_systems").catch(() => null);
  const present = new Set((list?.items ?? []).map((i) => String((i as any).layer ?? "")));
  return <Library href="/building-systems" table="building_systems" title="Building Systems Library" noun="systems"
    description="What each building system does, why it matters to a commercial facility, how it is maintained over its life and how to protect the digital controls that increasingly run it."
    facets={[{ key: "layer", label: "Layer", values: SYSTEM_LAYERS.filter((l) => present.has(l.key)).map((l) => ({ value: l.key, label: l.label })) }]}
    initial={sp.layer ? { layer: sp.layer } : {}}
    notice={<Callout title="Generic and defensive">Descriptions are generic and educational. The Atlas holds no device inventories, network details, configurations or layouts for any real building. Security notes describe defensive principles only. See the systems in context in the <Link href="/building-viewer" className="link">Building Systems Viewer</Link>.</Callout>}
    before={(items: ContentListItem[]) => (
      <Card>
        <h2 className="text-base font-semibold">Systems by layer</h2>
        <p className="mt-1 text-sm text-muted">Layers group systems by the job they do in a building.</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {SYSTEM_LAYERS.map((l) => {
            const inLayer = items.filter((i) => (i as any).layer === l.key);
            if (!inLayer.length) return null;
            return (
              <li key={l.key} className="rounded-lg border border-line p-3" style={{ borderLeft: `4px solid ${l.color}` }}>
                <h3 className="text-sm font-semibold"><Link href={`/building-systems?layer=${l.key}`} className="hover:text-accent">{l.label}</Link> <span className="num text-xs font-normal text-muted">{inLayer.length}</span></h3>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">{inLayer.map((i) => <li key={i.slug}><Link href={i.route} className="rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-xs font-medium hover:border-accent">{i.name}</Link></li>)}</ul>
              </li>
            );
          })}
        </ul>
      </Card>
    )} />;
}
