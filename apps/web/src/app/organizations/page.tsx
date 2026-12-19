import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Callout, cx } from "@atlas/ui";
import { ContentBrowser } from "@/components/ContentBrowser";
import { getList } from "@/components/content";
import { PageHeader, crumbsFor } from "@/components/PageHeader";

export const metadata: Metadata = { title: "Organizations", description: "Government agencies, statistical agencies, standards bodies, trade and professional associations and partnerships that shape the Commercial Facilities Sector, summarised from public information." };

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const sp = await searchParams;
  const [list, cats] = await Promise.all([getList("organizations"), getList("organization_categories")]);
  const selected = cats.items.find((c) => c.slug === sp.type) ?? null;
  const countOf = (name: string) => list.items.filter((i) => i.org_type === name).length;
  return (
    <div className="space-y-5">
      <PageHeader title="Organizations" crumbs={crumbsFor("/organizations")} badges={<><Badge>{list.count} organizations</Badge><Badge>{cats.count} types</Badge></>}
        description="Who shapes how commercial facilities are built, run and protected: federal agencies, the statistical agencies behind the Atlas's numbers, standards bodies, trade and professional associations and sector partnerships." />
      <Callout title="Public information only">Profiles summarise what organizations publish about themselves and link to official sites. Inclusion is not an endorsement. The Atlas does not assess, rank or describe any organization&rsquo;s security posture, and does not assert relationships between named companies.</Callout>
      <nav aria-label="Organization types">
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {cats.items.map((c) => {
            const on = selected?.slug === c.slug;
            return (
              <li key={c.slug}>
                <Link href={on ? "/organizations" : `/organizations?type=${c.slug}`} scroll={false} aria-current={on ? "page" : undefined}
                  className={cx("flex h-full flex-col rounded-lg border bg-surface p-4 hover:border-accent", on ? "border-accent ring-1 ring-accent" : "border-line")}>
                  <span className="flex items-baseline justify-between gap-2"><span className="font-semibold">{c.name}</span><span className="num text-sm text-muted">{countOf(c.name)}</span></span>
                  {c.summary && <span className="mt-1 line-clamp-3 text-sm text-muted">{c.summary}</span>}
                  <span className="mt-auto pt-2 text-xs text-accent">{on ? "Showing only this type · show all" : "Show only this type"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {sp.type && !selected && <p className="text-sm text-caution">No organization type is called &ldquo;{sp.type}&rdquo;; showing all organizations.</p>}
      <section aria-label="All organizations">
        <ContentBrowser key={selected?.slug ?? "all"} items={list.items} noun="organizations" facets={[{ key: "org_type", label: "Type" }]}
          initial={selected ? { org_type: selected.name } : {}} metaKeys={[{ key: "hq_country", tone: "neutral" }]} />
      </section>
    </div>
  );
}
