import { Suspense } from "react";
import type { Metadata } from "next";
import { Badge, Callout, Loading } from "@atlas/ui";
import { getDetail, getList } from "@/components/content";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { Glossary, type GlossaryTerm } from "@/components/security/Glossary";
import { api } from "@/lib/api";
import { ALL_MODULES, SUBSECTORS } from "@/lib/nav";

export const metadata: Metadata = { title: "Glossary", description: "Plain-language definitions of the terms used across the Commercial Facilities Intelligence Atlas: real estate, hospitality, venues, retail, gaming, building systems, energy, cybersecurity, safety and statistics." };

async function inChunks<T, R>(xs: T[], size: number, f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  for (let i = 0; i < xs.length; i += size) out.push(...await Promise.all(xs.slice(i, i + size).map(f)));
  return out;
}

/** Turn a record's see-also paths into links that are known to resolve: module pages by the navigation, records via /resolve. Unknown paths are dropped, never shown as dead links. */
async function resolveLinks(paths: string[]): Promise<Map<string, { href: string; label: string }>> {
  const out = new Map<string, { href: string; label: string }>();
  const pending: string[] = [];
  for (const p of paths) {
    const mod = ALL_MODULES.find((m) => m.href === p);
    if (mod) { out.set(p, { href: p, label: mod.title }); continue; }
    const sub = SUBSECTORS.find((s) => `/${s.slug}` === p);
    if (sub) { out.set(p, { href: `/subsectors/${sub.slug}`, label: sub.name }); continue; }
    if (p.startsWith("/")) pending.push(p);
  }
  for (let i = 0; i < pending.length; i += 40) {
    const batch = pending.slice(i, i + 40);
    const r = await api<{ items: { path: string; found: boolean; title?: string }[] }>(`/resolve?paths=${encodeURIComponent(batch.join(","))}`).catch(() => ({ items: [] }));
    for (const it of r.items) if (it.found && it.title) out.set(it.path, { href: it.path, label: it.title });
  }
  return out;
}

export default async function Page() {
  const list = await getList("glossary_terms");
  const details = await inChunks(list.items, 25, (t) => getDetail("glossary_terms", t.slug).catch(() => null));
  const allPaths = Array.from(new Set(details.flatMap((d) => ((d?.details.see_also ?? []) as string[]))));
  const links = await resolveLinks(allPaths);
  const terms: GlossaryTerm[] = list.items.map((t, i) => {
    const d = details[i];
    const own = ((d?.details.see_also ?? []) as string[]).map((p) => links.get(p)).filter((x): x is { href: string; label: string } => !!x);
    const graph = (d?.related ?? []).filter((r) => r.route).map((r) => ({ href: r.route as string, label: r.label }));
    const seen = new Set<string>();
    return {
      slug: t.slug, name: t.name, category: t.category, summary: t.summary,
      definition: (d?.details.definition as string | undefined) ?? null, plain_language: (d?.details.plain_language as string | undefined) ?? null,
      links: [...own, ...graph].filter((l) => !seen.has(l.href) && seen.add(l.href)).slice(0, 8),
      sources: (d?.sources ?? []).map((s) => ({ name: s.name, url: s.url ?? null })),
    };
  });
  return (
    <div className="space-y-5">
      <PageHeader title="Glossary" crumbs={crumbsFor("/glossary")} badges={<Badge>{terms.length} terms</Badge>}
        description="Plain-language definitions of the terms used across the Atlas, from net operating income and RevPAR to building automation, egress and multifactor authentication. Search, browse A to Z, or share a link to a single term." />
      <Callout title="Definitions for learning">Definitions are written for a general audience and summarise their cited sources. Legal and technical definitions in laws, codes and standards take precedence where they differ.</Callout>
      {terms.length ? <Suspense fallback={<Loading label="Loading glossary" />}><Glossary terms={terms} /></Suspense> : <p className="text-sm text-muted">No published glossary terms yet.</p>}
    </div>
  );
}
