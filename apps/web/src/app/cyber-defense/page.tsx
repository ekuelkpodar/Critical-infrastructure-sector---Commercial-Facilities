import Link from "next/link";
import type { Metadata } from "next";
import type { ContentListItem } from "@atlas/types";
import { Callout, Card } from "@atlas/ui";
import { getList } from "@/components/content";
import { ModuleList } from "@/components/security/list";

export const metadata: Metadata = { title: "Cyber Defense Center", description: "A library of defensive cybersecurity controls for commercial facilities - hotels, venues, retail, offices, casinos and events -, organised by the six functions of the NIST Cybersecurity Framework 2.0." };
const FUNCTIONS: [string, string][] = [["Govern", "Set strategy, roles, policy and oversight"], ["Identify", "Understand assets, suppliers and risks"], ["Protect", "Safeguard systems, identities and data"], ["Detect", "Find and analyse possible attacks"], ["Respond", "Act on a detected incident"], ["Recover", "Restore operations and learn"]];

export default async function Page({ searchParams }: { searchParams: Promise<{ category?: string; function?: string }> }) {
  const sp = await searchParams;
  const items: ContentListItem[] = (await getList("security_controls")).items;
  return <ModuleList href="/cyber-defense" items={items} title="Cyber Defense Center" noun="controls"
    description="Practical defensive controls for the reservation, ticketing, payment, gaming, corporate and building technology that commercial facilities depend on. Each has its objective, implementation guidance, the evidence that shows it works, a maturity ladder and its limits. Organised by the six functions of the NIST Cybersecurity Framework 2.0."
    facets={[{ key: "csf_function", label: "CSF function", values: FUNCTIONS.map(([f]) => ({ value: f, label: f })) }, { key: "category", label: "Control family" }]}
    initial={{ ...(sp.category ? { category: sp.category } : {}), ...(sp.function ? { csf_function: sp.function } : {}) }} metaKeys={[{ key: "csf_function" }]}
    notice={<Callout title="Guidance, not certification">Controls are educational summaries aligned editorially to NIST CSF 2.0 for orientation. Changes that touch building automation, fire and life-safety interfaces or other building technology should be planned with facilities teams, system vendors and the authority having jurisdiction where life safety is involved. Ready to measure yourself? Try the private <Link className="link" href="/assessment">maturity self-assessment</Link>.</Callout>}
    before={(
      <Card>
        <h2 className="text-base font-semibold">The six functions</h2>
        <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {FUNCTIONS.map(([f, what], n) => (
            <li key={f}><Link href={`/cyber-defense?function=${f}`} className="flex h-full flex-col rounded-lg border border-line p-3 hover:border-accent" style={{ borderTop: `4px solid var(--series-${[7, 1, 3, 4, 2, 6][n]})` }}>
              <span className="text-sm font-semibold">{f}</span><span className="mt-0.5 text-xs text-muted">{what}</span>
              <span className="num mt-auto pt-2 text-xl font-semibold">{items.filter((i) => (i as any).csf_function === f).length}<span className="ml-1 text-xs font-normal text-muted">controls</span></span>
            </Link></li>
          ))}
        </ol>
      </Card>
    )} />;
}
