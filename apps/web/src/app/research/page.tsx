import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge, Callout, Card, EmptyState, SourceList, cx, inputClass } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { api } from "@/lib/api";

export const metadata: Metadata = { title: "Research Library", description: "Scholarly works on hospitality, retail, commercial real estate, building energy, smart buildings, crowd safety, venue resilience, building cybersecurity and business continuity, indexed from OpenAlex." };

type Work = { id: string; title: string; year: number | null; venue: string | null; authors: string[]; cited_by_count: number; topics: string[]; is_open_access: boolean; url: string | null; doi: string | null; theme: string; openalex_url: string };
type Res = { count: number; items: Work[]; themes: { name: string; count: number }[]; retrieved_at: string | null; sources: any[]; note: string };
type SP = { q?: string; theme?: string; year_from?: string; open_access?: string };

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 200);
  const theme = (sp.theme ?? "").slice(0, 100);
  const yearFrom = /^\d{4}$/.test(sp.year_from ?? "") ? sp.year_from! : "";
  const oa = sp.open_access === "true";
  const qs = new URLSearchParams();
  if (q) qs.set("q", q); if (theme) qs.set("theme", theme); if (yearFrom) qs.set("year_from", yearFrom); if (oa) qs.set("open_access", "true");
  const filtered = qs.toString().length > 0;
  const [all, d] = await Promise.all([api<Res>("/research"), filtered ? api<Res>(`/research?${qs}`) : null]);
  const res = d ?? all;
  const link = (patch: Partial<Record<keyof SP, string>>) => {
    const n = new URLSearchParams(qs);
    for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k); }
    const s = n.toString();
    return s ? `/research?${s}` : "/research";
  };
  const chip = (on: boolean) => cx("inline-block rounded-full border px-2.5 py-1 text-xs font-medium", on ? "border-transparent bg-accent text-accent-fg" : "border-line bg-surface text-muted hover:text-fg");
  const thisYear = new Date().getFullYear();

  return (
    <div className="space-y-5">
      <PageHeader title="Research Library" crumbs={crumbsFor("/research")} badges={<><Badge>{all.count} works</Badge><Badge>{all.themes.length} themes</Badge>{all.retrieved_at && <Badge tone="accent">Retrieved {all.retrieved_at}</Badge>}</>}
        description="A starting point into the scholarly literature behind the topics in this Atlas - hospitality, retail, commercial real estate, building energy, smart buildings, crowd safety, venue resilience, building cybersecurity and business continuity. Records come from OpenAlex, an open scholarly index; follow the links to read the work itself." />
      <Callout title="How this list is built">{all.note} Citation counts reflect the index on the retrieval date. The Atlas does not summarise or interpret these works, and because selection is automated some highly cited results are only loosely related to commercial facilities - judge relevance from the title and venue.</Callout>
      {all.count === 0 ? <EmptyState title="No works are loaded">Run <code>atlas ingest openalex</code> to retrieve them, then publish the dataset from the review queue.</EmptyState> : (
        <>
          <Card className="no-print">
            <form action="/research" method="get" role="search" className="flex flex-wrap items-end gap-3">
              {theme && <input type="hidden" name="theme" value={theme} />}
              <label className="block min-w-[16rem] flex-1"><span className="text-sm font-medium">Search titles</span><input name="q" type="search" defaultValue={q} maxLength={200} placeholder="For example: crowd, hotel, energy, ransomware" className={cx(inputClass, "mt-1")} /></label>
              <label className="block w-36"><span className="text-sm font-medium">Published from</span>
                <input name="year_from" type="number" min={1900} max={thisYear} step={1} defaultValue={yearFrom} placeholder="Any year" className={cx(inputClass, "mt-1")} /></label>
              <label className="flex items-center gap-2 pb-1.5 text-sm"><input type="checkbox" name="open_access" value="true" defaultChecked={oa} />Open access only</label>
              <button type="submit" className="rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-accent-fg">Apply</button>
              {filtered && <Link href="/research" className="pb-1.5 text-sm link">Clear all filters</Link>}
            </form>
            <div role="group" aria-label="Theme" className="mt-3 flex flex-wrap gap-1.5">
              <Link href={link({ theme: "" })} aria-current={!theme ? "true" : undefined} className={chip(!theme)}>All themes</Link>
              {all.themes.map((t) => <Link key={t.name} href={link({ theme: theme === t.name ? "" : t.name })} aria-current={theme === t.name ? "true" : undefined} className={chip(theme === t.name)}>{t.name} <span className="num opacity-70">{t.count}</span></Link>)}
            </div>
          </Card>
          <p role="status" className="text-xs text-muted">Showing {res.items.length} of {all.count} works{filtered ? " matching your filters" : ""}, most cited first within each theme.</p>
          {res.items.length === 0 ? <EmptyState title="No works match">Try a broader word, an earlier year or a different theme. Search matches words in titles.</EmptyState> : (
            <ul className="space-y-2">
              {res.items.map((w) => (
                <li key={`${w.theme}-${w.id}`} className="rounded-lg border border-line bg-surface p-4">
                  <h2 className="font-medium">{w.url ? <a className="hover:text-accent" href={w.url} target="_blank" rel="noreferrer noopener">{w.title}<ExternalLink size={12} aria-hidden className="ml-1 inline" /><span className="sr-only"> (opens in a new tab)</span></a> : w.title}</h2>
                  <p className="mt-0.5 text-sm text-muted">{w.authors.slice(0, 4).join(", ")}{w.authors.length > 4 ? " et al." : ""}{w.venue ? ` · ${w.venue}` : ""}{w.year ? ` · ${w.year}` : ""}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-1.5"><Badge tone="accent">{w.theme}</Badge>{w.is_open_access && <Badge tone="positive">Open access</Badge>}<Badge>{w.cited_by_count.toLocaleString()} citations</Badge>
                    {w.topics.slice(0, 2).map((t) => <Badge key={t}>{t}</Badge>)}<a className="link ml-auto text-xs" href={w.openalex_url} target="_blank" rel="noreferrer noopener">OpenAlex record</a></p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <Card><SourceList sources={all.sources} /></Card>
    </div>
  );
}
