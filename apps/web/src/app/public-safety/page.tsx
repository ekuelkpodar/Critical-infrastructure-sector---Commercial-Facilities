import Link from "next/link";
import type { Metadata } from "next";
import { Callout, Card } from "@atlas/ui";
import { getList } from "@/components/content";
import { HierarchyOfControls, PlanDoCheckAct } from "@/components/SafetyDiagrams";
import { ModuleList } from "@/components/security/list";

export const metadata: Metadata = { title: "Public Safety", description: "Fire and life safety, crowd and event safety, occupational safety and public health for commercial facilities, explained as defensive, educational topics." };
const CATS: [string, string][] = [["Safety management", "Systems, roles and continual improvement"], ["Fire and life safety", "Detection, suppression, egress and evacuation"], ["Event safety", "Crowds, temporary structures and event operations"], ["Public safety", "Protecting visitors in publicly accessible spaces"], ["Occupational safety", "Keeping employees and contractors safe at work"], ["Health", "Public health, sanitation and medical readiness"]];

export default async function Page({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const sp = await searchParams;
  const list = await getList("safety_controls");
  const known = new Set(CATS.map(([c]) => c));
  const extra = Array.from(new Set(list.items.map((i) => i.category).filter((c): c is string => !!c && !known.has(c))));
  const cats = [...CATS.map(([c]) => c), ...extra];
  return <ModuleList href="/public-safety" title="Public Safety" noun="safety topics" items={list.items}
    description="How commercial facilities keep guests, fans, shoppers, tenants and workers safe: safety management, fire and life safety, event and crowd safety, public safety, occupational safety and health. Each topic explains what it is, why it matters, its key elements, common pitfalls and the requirements it relates to."
    facets={[{ key: "category", label: "Category", values: cats.map((c) => ({ value: c, label: c })) }]} initial={sp.category && cats.includes(sp.category) ? { category: sp.category } : undefined}
    notice={<Callout title="Defensive and educational">General safety principles for organisations to adapt with qualified professionals and the authority having jurisdiction (usually the local fire marshal or building official). Codes are summarised, not reproduced; see the status-dated records in <Link className="link" href="/regulations">Regulations and Standards</Link>.</Callout>}
    before={<>
      <Card>
        <h2 className="text-base font-semibold">Six areas of public safety</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {CATS.map(([c, what], i) => {
            const n = list.items.filter((x) => x.category === c).length;
            return <li key={c}><Link href={`/public-safety?category=${encodeURIComponent(c)}`} className="flex h-full flex-col rounded-lg border border-line p-3 hover:border-accent" style={{ borderTop: `4px solid var(--series-${[7, 8, 2, 1, 4, 3][i]})` }}>
              <span className="text-sm font-semibold">{c}</span><span className="mt-0.5 text-xs text-muted">{what}</span><span className="mt-auto pt-2 text-xs text-muted">{n} {n === 1 ? "topic" : "topics"}</span></Link></li>;
          })}
        </ul>
      </Card>
      <section aria-label="Concepts" className="grid gap-4 lg:grid-cols-2"><PlanDoCheckAct /><HierarchyOfControls /></section>
    </>} />;
}
