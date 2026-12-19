import type { ReactNode } from "react";
import Link from "next/link";
import type { ContentListItem } from "@atlas/types";
import { Badge, Card } from "@atlas/ui";
import { ContentBrowser, type Facet } from "@/components/ContentBrowser";
import { PageHeader, crumbsFor } from "@/components/PageHeader";

/** A module index whose items may be enriched on the server (for example with counts of linked controls) before browsing. */
export function ModuleList({ href, title, description, items, noun, notice, facets, metaKeys, before, after, initial, badges }: {
  href: string; title: string; description: string; items: ContentListItem[]; noun: string; notice?: ReactNode; facets?: Facet[];
  metaKeys?: { key: string; label?: string; tone?: "accent" | "neutral" | "caution" }[]; before?: ReactNode; after?: ReactNode; initial?: Record<string, string>; badges?: ReactNode;
}) {
  return (
    <div className="space-y-5">
      <PageHeader title={title} description={description} crumbs={crumbsFor(href)} badges={<><Badge>{items.length} {noun}</Badge>{badges}</>} />
      {notice}
      {before}
      <section aria-label={`All ${noun}`}>
        {items.length ? <ContentBrowser key={JSON.stringify(initial ?? {})} items={items} noun={noun} facets={facets} metaKeys={metaKeys} initial={initial} />
          : <Card><p className="text-sm text-muted">No published {noun} are available yet. Records appear here once an administrator publishes them.</p></Card>}
      </section>
      {after}
    </div>
  );
}

/** A compact list of links to records in another module. Renders nothing when empty. */
export function LinkList({ title, items, description, more }: { title: string; items: { href: string; label: string; meta?: string }[]; description?: ReactNode; more?: { href: string; label: string } }) {
  if (!items.length) return null;
  return (
    <Card>
      <h2 className="text-base font-semibold">{title}</h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {items.map((i) => <li key={i.href}><Link href={i.href} className="link">{i.label}</Link>{i.meta && <span className="text-xs text-muted"> · {i.meta}</span>}</li>)}
      </ul>
      {more && <p className="mt-3 text-sm"><Link href={more.href} className="link">{more.label}</Link></p>}
    </Card>
  );
}
