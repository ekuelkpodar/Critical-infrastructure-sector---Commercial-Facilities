import Link from "next/link";
import { Badge, Callout, Card } from "@atlas/ui";
import { ExternalLinkRow, detailMetadata, getList } from "@/components/content";
import { Facts, SecurityDetailPage } from "@/components/security/detail";
import { LinkList } from "@/components/security/list";
import { subsectorName } from "@/components/security/subsectors";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("incidents", (await params).slug); }
const KIND: Record<string, string> = { defensive_recommendation: "Defensive recommendation", safety_lesson: "Safety lesson", cyber_lesson: "Cybersecurity lesson", resilience_lesson: "Resilience lesson", organizational_lesson: "Organisational lesson" };
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

export default async function Page({ params }: P) {
  const { slug } = await params;
  return <SecurityDetailPage table="incidents" slug={slug} moduleHref="/incidents" skip={["subsector", "applicable_controls", "confidence"]}
    sections={[{ key: "documented_facts", label: "Documented facts" }, { key: "timeline", label: "Timeline" }, { key: "business_impact", label: "Business impact" }, { key: "public_impact", label: "Public impact" },
      { key: "findings", label: "Findings of the official record" }, { key: "recovery", label: "Recovery" }, { key: "unknowns", label: "What remains unknown" }]}
    notice={<Callout title="A case study for learning">This summary reports what official investigations and primary sources document. It does not speculate about causes and does not describe how to reproduce the event.</Callout>}
    after={async (d) => {
      const wanted = (d.details.applicable_controls ?? []) as string[];
      const [sec, safe] = wanted.length ? await Promise.all([getList("security_controls"), getList("safety_controls")]) : [{ items: [] }, { items: [] }];
      const controls = [...sec.items, ...safe.items].filter((c) => wanted.includes(c.slug));
      return <>
        {d.lessons?.length ? (
          <Card>
            <h2 className="mb-2 text-base font-semibold">Lessons</h2>
            <ul className="space-y-2.5">{d.lessons.map((l: any, i: number) => (
              <li key={i} className="rounded-md border border-line p-3 text-[0.95rem]"><p>{l.lesson}</p>
                <p className="mt-1.5 flex flex-wrap gap-1.5"><Badge>{KIND[l.kind] ?? String(l.kind).replace(/_/g, " ")}</Badge><Badge tone={l.evidence_status === "verified" ? "positive" : "caution"}>{l.evidence_status === "verified" ? "From the official record" : `Evidence: ${String(l.evidence_status).replace(/_/g, " ")}`}</Badge></p></li>
            ))}</ul>
          </Card>
        ) : null}
        <LinkList title="Controls that address these lessons" description="Defensive controls and safety topics in the Atlas linked to this case study." items={controls.map((c) => ({ href: c.route, label: c.name, meta: c.category ?? undefined }))} />
      </>;
    }}
    aside={(d) => (
      <Card>
        <h2 className="mb-2 text-base font-semibold">Record</h2>
        <Facts items={[["Date", d.date ?? "—"], ["Incident type", d.incident_category], ["Subsector", d.details.subsector ? <Link key="s" className="link" href={`/subsectors/${d.details.subsector}`}>{subsectorName(String(d.details.subsector))}</Link> : null],
          ["Investigation status", d.investigation_status ?? "—"], ["Source confidence", d.details.confidence ? String(d.details.confidence) : null],
          ["Official source", d.official_url ? <ExternalLinkRow href={d.official_url}>{host(d.official_url)}</ExternalLinkRow> : "No single official URL"]]} />
      </Card>
    )} />;
}
