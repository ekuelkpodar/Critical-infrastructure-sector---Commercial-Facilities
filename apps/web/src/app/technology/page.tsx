import Link from "next/link";
import type { Metadata } from "next";
import type { ContentListItem } from "@atlas/types";
import { Callout, Card } from "@atlas/ui";
import { Library } from "@/components/Library";
import { TECH_LAYERS } from "@/components/facilities/layers";

export const metadata: Metadata = { title: "Business Technology", description: "The business applications and IT, cloud, IoT and operational technology that hotels, stores, venues, casinos and property owners run on - what each does, why it matters and how to protect it." };

const LAYER_TEXT: Record<string, string> = {
  "business-application": "Software that runs the business: reservations, ticketing, point of sale, property and maintenance management.",
  "enterprise-it": "Shared IT foundations: networks, identity, enterprise resource planning and guest Wi-Fi.",
  cloud: "Hosted infrastructure and services that more and more commercial applications run on.",
  iot: "Connected sensors and devices that report on spaces, equipment and conditions.",
  ot: "Technology that monitors or controls physical equipment and production, from building controls to broadcast systems.",
};

export default function Page() {
  const layers = TECH_LAYERS.filter((l) => l.key !== "emerging");
  return <Library href="/technology" table="technologies" title="Business Technology" noun="technologies" filter={(i) => i.category !== "Emerging technologies"}
    description="The applications and infrastructure that commercial facilities depend on every day - property management, ticketing, point of sale, casino management, maintenance software, networks, identity, cloud and operational technology."
    facets={[{ key: "layer", label: "Layer", values: layers.map((l) => ({ value: l.key, label: l.label })) }, { key: "category", label: "Category" }]}
    notice={<Callout title="Generic and defensive">Everything here describes a category of technology. The Atlas holds no network diagrams, device configurations, addresses or vendor details for any real organisation. Emerging technologies such as AI and digital twins have their own page: <Link href="/emerging-tech" className="link">Emerging Technologies</Link>.</Callout>}
    before={(items: ContentListItem[]) => (
      <Card>
        <h2 className="text-base font-semibold">Technology layers</h2>
        <p className="mt-1 text-sm text-muted">A simplified way to group technologies by the role they play. Real environments mix and connect these layers.</p>
        <ul className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {layers.map((l) => {
            const inLayer = items.filter((i) => (i as any).layer === l.key);
            if (!inLayer.length) return null;
            return (
              <li key={l.key} className="rounded-lg border border-line p-3" style={{ borderLeft: `4px solid ${l.color}` }}>
                <h3 className="text-sm font-semibold">{l.label} <span className="num text-xs font-normal text-muted">{inLayer.length}</span></h3>
                <p className="text-sm text-muted">{LAYER_TEXT[l.key]}</p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">{inLayer.map((i) => <li key={i.slug}><Link href={i.route} className="rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-xs font-medium hover:border-accent">{i.name.replace(/\s*\(.+\)$/, "")}</Link></li>)}</ul>
              </li>
            );
          })}
        </ul>
      </Card>
    )} />;
}
