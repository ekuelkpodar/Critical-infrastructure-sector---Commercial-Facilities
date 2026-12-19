import Link from "next/link";
import { Badge, Callout, Card } from "@atlas/ui";
import { detailMetadata, getList } from "@/components/content";
import { Facts, SecurityDetailPage } from "@/components/security/detail";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("security_controls", (await params).slug); }

function MaturityLadder({ levels }: { levels?: string[] }) {
  if (!levels?.length) return null;
  return (
    <Card>
      <h2 className="text-base font-semibold">Maturity levels</h2>
      <p className="mt-1 text-sm text-muted">A qualitative ladder for self-reflection, not a score. Use the private <Link href="/assessment" className="link">maturity self-assessment</Link> to record where you are.</p>
      <ol className="mt-3 space-y-2">
        {levels.map((l, i) => {
          const m = /^(\d+)\s+([^:]+):\s*(.*)$/.exec(l);
          return (
            <li key={i} className="flex gap-3 rounded-md border border-line p-3 text-[0.95rem]" style={{ borderLeft: `4px solid var(--series-${[8, 4, 1, 3, 6][i % 5]})` }}>
              {m ? <><span className="num w-5 shrink-0 font-semibold">{m[1]}</span><span><span className="font-medium">{m[2]}.</span> {m[3]}</span></> : <span>{l}</span>}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

export default async function Page({ params }: P) {
  const { slug } = await params;
  const threatNames = new Map((await getList("threat_categories")).items.map((t) => [t.slug, t.name]));
  return <SecurityDetailPage table="security_controls" slug={slug} moduleHref="/cyber-defense" skip={["csf_function", "threats_addressed", "maturity_levels", "building_technology_note", "responsible_role", "review_frequency", "asset_categories"]}
    sections={[{ key: "plain_language", label: "In plain language", style: "lead" }, { key: "objective", label: "Objective" }, { key: "business_justification", label: "Why it matters" },
      { key: "implementation_guidance", label: "Implementation guidance", style: "numbered" }, { key: "expected_evidence", label: "Evidence that it is working" }, { key: "success_metrics", label: "Ways to measure success" },
      { key: "framework_mappings", label: "Framework references (summarised)" }, { key: "limitations", label: "Limitations" }]}
    before={(d) => d.details.building_technology_note ? <Callout title="Building technology">{String(d.details.building_technology_note)}</Callout> : null}
    after={(d) => <MaturityLadder levels={d.details.maturity_levels as string[] | undefined} />}
    aside={(d) => (
      <Card>
        <h2 className="mb-2 text-base font-semibold">At a glance</h2>
        <Facts items={[
          ["NIST CSF 2.0 function", <Link key="f" href={`/cyber-defense?function=${d.csf_function}`}><Badge tone="accent">{d.csf_function}</Badge></Link>],
          ["Control family", d.category],
          ["Responsible role", d.details.responsible_role as string],
          ["Review", d.details.review_frequency as string],
          ["Assets in scope", (d.details.asset_categories as string[] | undefined)?.length ? (d.details.asset_categories as string[]).join(", ") : null],
          ["Threat categories addressed", (d.threats_addressed ?? []).length ? <span key="t" className="flex flex-wrap gap-1">{(d.threats_addressed as string[]).filter((t) => threatNames.has(t)).map((t) => <Link key={t} href={`/cyber/${t}`} className="rounded-full border border-line px-2 py-0.5 text-xs hover:border-accent">{threatNames.get(t)}</Link>)}</span> : null],
        ]} />
        <p className="mt-3 text-xs text-muted">Mapping to the NIST Cybersecurity Framework is editorial and for orientation. It is not an official NIST mapping or a compliance statement.</p>
      </Card>
    )} />;
}
