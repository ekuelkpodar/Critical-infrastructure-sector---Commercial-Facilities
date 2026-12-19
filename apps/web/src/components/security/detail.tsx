import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleHelp } from "lucide-react";
import { Card, SourceList, humanize } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { Prose, RecordMeta, RelatedPanel, getDetail } from "@/components/content";
import { SubsectorLinks } from "./subsectors";

/** How a details key is presented: a heading, and optionally a list style. */
export type SectionSpec = { key: string; label: string; style?: "list" | "questions" | "numbered" | "lead" };

function isEmpty(v: unknown) { return v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length); }

/** Render record details in a fixed, readable order with plain headings. Keys not named in `sections` (and not skipped) still render at the end, so nothing is silently dropped. */
export function Sections({ details, sections, skip = [] }: { details: Record<string, unknown>; sections: SectionSpec[]; skip?: string[] }) {
  const named = new Set(sections.map((s) => s.key));
  const rest = Object.keys(details).filter((k) => !named.has(k) && !skip.includes(k) && k !== "relevant_subsectors").map((k) => ({ key: k, label: humanize(k) } as SectionSpec));
  return (
    <div className="space-y-6">
      {[...sections, ...rest].map(({ key, label, style }) => {
        const v = details[key];
        if (isEmpty(v)) return null;
        if (style === "lead" && typeof v === "string") return (
          <section key={key} className="rounded-lg bg-surface-2 p-4"><h2 className="mb-1 text-sm font-semibold uppercase tracking-wide text-muted">{label}</h2><Prose text={v} /></section>
        );
        return (
          <section key={key}>
            <h2 className="mb-1.5 text-base font-semibold">{label}</h2>
            {typeof v === "string" ? <Prose text={v} />
              : Array.isArray(v) ? (
                style === "questions" ? (
                  <ul className="max-w-[75ch] space-y-1.5 text-[0.95rem]">{v.map((x, i) => <li key={i} className="flex gap-2"><CircleHelp size={16} aria-hidden className="mt-0.5 shrink-0 text-accent" /><span>{String(x)}</span></li>)}</ul>
                ) : style === "numbered" ? (
                  <ol className="max-w-[75ch] list-decimal space-y-1 pl-5 text-[0.95rem]">{v.map((x, i) => <li key={i}>{String(x)}</li>)}</ol>
                ) : (
                  <ul className="max-w-[75ch] list-disc space-y-1 pl-5 text-[0.95rem]">{v.map((x, i) => <li key={i}>{typeof x === "string" ? x : JSON.stringify(x)}</li>)}</ul>
                )
              ) : <p className="text-sm text-muted">{String(v)}</p>}
          </section>
        );
      })}
    </div>
  );
}

/** Detail page for the Security and Safety modules: header, notice, structured sections, graph links, subsectors and sources. */
export async function SecurityDetailPage({ table, slug, moduleHref, sections, skip, notice, before, after, aside, footnote, expect }: {
  table: string; slug: string; moduleHref: string; sections: SectionSpec[]; skip?: string[]; notice?: ReactNode;
  before?: (d: any) => ReactNode; after?: (d: any) => ReactNode | Promise<ReactNode>; aside?: (d: any) => ReactNode; footnote?: string; expect?: (d: any) => boolean;
}) {
  const d = await getDetail(table, slug);
  if (!d || (expect && !expect(d))) notFound();
  const afterNode = after ? await after(d) : null;
  return (
    <article>
      <PageHeader title={d.name} description={d.summary} crumbs={crumbsFor(moduleHref, d.name)} badges={<RecordMeta d={d} />} />
      {notice && <div className="mb-4">{notice}</div>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          {before?.(d)}
          <Card><Sections details={d.details} sections={sections} skip={skip} /></Card>
          {afterNode}
          <RelatedPanel related={d.related} graphKey={d.key} />
        </div>
        <aside className="space-y-4">
          {aside?.(d)}
          {Array.isArray(d.details.relevant_subsectors) && (d.details.relevant_subsectors as string[]).length > 0 && <Card><SubsectorLinks slugs={d.details.relevant_subsectors as string[]} /></Card>}
          <Card><SourceList sources={d.sources} /><p className="mt-3 text-xs text-muted">{footnote ?? "Educational summary written for the Atlas. Check the cited sources for authoritative detail."}</p></Card>
          <p className="text-xs text-muted"><Link href={moduleHref} className="link">Back to the module</Link></p>
        </aside>
      </div>
    </article>
  );
}

/** Label-above-value facts for narrow sidebars, where a two-column grid would squeeze long values. Empty values are skipped. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="space-y-2.5 text-sm">
      {items.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => (
        <div key={k}><dt className="text-xs font-medium uppercase tracking-wide text-muted">{k}</dt><dd className="mt-0.5 break-words">{v}</dd></div>
      ))}
    </dl>
  );
}
