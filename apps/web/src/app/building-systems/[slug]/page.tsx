import Link from "next/link";
import { Callout, Card, DefinitionList } from "@atlas/ui";
import { detailMetadata } from "@/components/content";
import { RecordPage } from "@/components/facilities/RecordPage";
import { SYSTEM_LAYERS } from "@/components/facilities/layers";
import { TECH_SECTIONS } from "@/components/facilities/sections";
import { viewerLayerFor } from "@/components/facilities/viewer-model";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("building_systems", (await params).slug); }

export default async function Page({ params }: P) {
  const { slug } = await params;
  return <RecordPage table="building_systems" slug={slug} moduleHref="/building-systems" sections={TECH_SECTIONS}
    notice={() => <Callout title="Generic description">This explains a category of building system. It contains no device locations, configurations, network or vulnerability details for any real building; security notes are defensive principles.</Callout>}
    aside={(d) => {
      const layer = SYSTEM_LAYERS.find((l) => l.key === (d.layer ?? d.details.layer));
      const vl = layer ? viewerLayerFor(layer.key) : null;
      return (
        <Card>
          <h2 className="mb-2 text-base font-semibold">At a glance</h2>
          <DefinitionList items={[
            ["Layer", layer ? <span key="l" className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block size-2.5 rounded-sm" style={{ background: layer.color }} /><Link href={`/building-systems?layer=${layer.key}`} className="link">{layer.label}</Link></span> : String(d.details.layer ?? "—")],
            ["Group", d.category ?? "—"],
          ]} />
          {vl && <p className="mt-3 text-sm"><Link href={`/building-viewer?layer=${vl}`} className="link">See this layer in the Building Systems Viewer</Link></p>}
        </Card>
      );
    }} />;
}
