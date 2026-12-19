import Link from "next/link";
import type { Metadata } from "next";
import { Callout, Card } from "@atlas/ui";
import { getList } from "@/components/content";
import { ModuleList } from "@/components/security/list";

export const metadata: Metadata = { title: "Cyber Threat Landscape", description: "Categories of cyber threat that matter to commercial facilities - hotels, venues, stores, offices, casinos and events - with their business consequences and the defensive controls that address them." };

const PHASES: [string, string][] = [["Prevent", "Reduce the chance a threat succeeds: strong identity, patching, segmentation, secure suppliers."], ["Detect", "Notice unusual activity early, on systems, identities and building technology."], ["Respond", "Contain, communicate and decide with a rehearsed plan and clear roles."], ["Recover", "Restore guest-facing and building services in priority order, then learn."]];

export default async function Page() {
  const [threats, controls] = await Promise.all([getList("threat_categories"), getList("security_controls")]);
  const counts = new Map<string, number>();
  for (const c of controls.items) for (const t of ((c as any).threats_addressed ?? []) as string[]) counts.set(t, (counts.get(t) ?? 0) + 1);
  const items = threats.items.map((t) => ({ ...t, controls: counts.get(t.slug) ? `${counts.get(t.slug)} linked controls` : null }));
  return <ModuleList href="/cyber" title="Cyber Threat Landscape" noun="threat categories" items={items} facets={[{ key: "category", label: "Category" }]} metaKeys={[{ key: "controls", tone: "accent" }]}
    description="The kinds of cyber threat commercial facilities plan for - from ransomware that halts check-in and ticketing to fraud, data theft and compromised building technology - what each can cost, and how organisations defend against it."
    notice={<Callout title="Defensive by design">Threats are described as categories with their defences. The Atlas contains no exploit code, no attack procedures, no scanning of real systems, and no information about weaknesses at any real organisation. To act on this material, start with the <Link className="link" href="/cyber-defense">Cyber Defense Center</Link> or the private <Link className="link" href="/assessment">self-assessment</Link>.</Callout>}
    before={<Card>
      <h2 className="text-base font-semibold">Why cyber threats matter to commercial facilities</h2>
      <p className="mt-1 max-w-[80ch] text-sm text-muted">Hotels, stadiums, malls, casinos, theaters and office buildings run on reservation, ticketing, payment, gaming and building automation systems, often operated by franchisees, managers, tenants and contractors. An outage or breach can close doors to guests, expose payment and personal data, and interrupt the building systems that keep people comfortable and safe. Each threat category below explains the consequences and the defences in four phases:</p>
      <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {PHASES.map(([p, what], i) => <li key={p} className="rounded-lg border border-line p-3" style={{ borderTop: `4px solid var(--series-${[3, 1, 4, 7][i]})` }}><span className="text-sm font-semibold">{p}</span><span className="mt-0.5 block text-xs text-muted">{what}</span></li>)}
      </ol>
    </Card>} />;
}
