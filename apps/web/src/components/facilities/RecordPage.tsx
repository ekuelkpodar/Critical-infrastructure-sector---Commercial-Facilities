import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { Card, SourceList } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { RecordMeta, RelatedPanel, getDetail } from "@/components/content";
import { Bullets, SlugChips, SubsectorChips, type RefMap } from "./links";

/** A section spec: details key, heading, and how to render it (prose/bullets by default, linked slugs, or subsector links). */
export type Section = { key: string; title: string; maps?: RefMap[]; subsectors?: boolean; ordered?: boolean };

/** Render `details` in the given order with explicit headings. Empty values are skipped; nothing is invented. */
export function Sections({ details, sections }: { details: Record<string, unknown>; sections: Section[] }) {
  return (
    <div className="space-y-5">
      {sections.map((s) => {
        const v = details[s.key];
        if (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length)) return null;
        let body: ReactNode;
        if (s.subsectors) body = <SubsectorChips slugs={v} />;
        else if (s.maps) body = <SlugChips slugs={v} maps={s.maps} label={s.title} />;
        else if (typeof v === "string") body = <p className="max-w-[75ch] text-[0.95rem] leading-relaxed">{v}</p>;
        else if (Array.isArray(v) && s.ordered) body = <ol className="max-w-[75ch] list-decimal space-y-1.5 pl-6 text-[0.95rem]">{(v as string[]).map((x, i) => <li key={i}>{x}</li>)}</ol>;
        else body = <Bullets items={v} />;
        return <section key={s.key}><h2 className="mb-1.5 text-base font-semibold">{s.title}</h2>{body}</section>;
      })}
    </div>
  );
}

/** Detail page in the ContentDetailPage design language, with a fully controlled body (linked slug lists, headings). */
export async function RecordPage({ table, slug, moduleHref, sections, notice, before, after, aside }: {
  table: string; slug: string; moduleHref: string; sections: Section[]; notice?: (d: any) => ReactNode; before?: (d: any) => ReactNode; after?: (d: any) => ReactNode; aside?: (d: any) => ReactNode;
}) {
  const d = await getDetail(table, slug);
  if (!d) notFound();
  return (
    <article>
      <PageHeader title={d.name} description={d.summary} crumbs={crumbsFor(moduleHref, d.name)} badges={<RecordMeta d={d} />} />
      {notice && <div className="mb-4">{notice(d)}</div>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          {before?.(d)}
          <Card><Sections details={d.details} sections={sections} /></Card>
          {after?.(d)}
          <RelatedPanel related={d.related} graphKey={d.key} />
        </div>
        <aside className="space-y-4">
          {aside?.(d)}
          <Card><SourceList sources={d.sources} /><p className="mt-3 text-xs text-muted">Educational summary written for the Atlas. Check the cited sources for authoritative detail.</p></Card>
        </aside>
      </div>
    </article>
  );
}
