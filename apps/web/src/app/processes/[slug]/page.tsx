import Link from "next/link";
import { Callout, Card } from "@atlas/ui";
import { detailMetadata } from "@/components/content";
import { SubsectorChips, refMap } from "@/components/facilities/links";
import { RecordPage } from "@/components/facilities/RecordPage";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("business_processes", (await params).slug); }

export default async function Page({ params }: P) {
  const { slug } = await params;
  // systems_used may name a building system or a technology: resolve against both published lists.
  const [systems, tech, controls] = await Promise.all([refMap("building_systems"), refMap("technologies"), refMap("security_controls")]);
  return <RecordPage table="business_processes" slug={slug} moduleHref="/processes"
    sections={[
      { key: "plain_language", title: "In plain language" },
      { key: "steps", title: "Steps", ordered: true },
      { key: "systems_used", title: "Systems and technology used", maps: [systems, tech] },
      { key: "roles", title: "Roles involved" },
      { key: "key_metrics", title: "Key metrics" },
      { key: "continuity_considerations", title: "Continuity considerations" },
      { key: "related_controls", title: "Related defensive controls", maps: [controls] },
    ]}
    notice={() => <Callout title="Generic process">A general description of how this process works across many organisations. It is not any organisation&apos;s procedure.</Callout>}
    aside={(d) => (
      <Card>
        <h2 className="mb-2 text-base font-semibold">At a glance</h2>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Process family</p>
        <p className="mb-3 text-sm"><Link href={`/processes?category=${encodeURIComponent(d.category ?? "")}`} className="link">{d.category ?? "—"}</Link></p>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Subsectors</p>
        <SubsectorChips slugs={d.subsectors} />
      </Card>
    )} />;
}
