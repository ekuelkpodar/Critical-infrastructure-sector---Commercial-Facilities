import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Callout, Card, SourceList } from "@atlas/ui";
import { getList } from "@/components/content";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { api } from "@/lib/api";

export const metadata: Metadata = { title: "Supporting Industry Ecosystem", description: "The service providers, contractors, owners and intermediaries around Commercial Facilities, each cross-referenced to the NAICS codes that classify them." };

type Eco = { slug: string; name: string; summary: string; route: string; crosswalk: { system: string; code: string; title: string; note: string | null }[] };

export default async function Ecosystem() {
  const [d, list] = await Promise.all([api<any>("/industries"), getList("industry_categories")]);
  const known = new Set<string>(d.industries.map((i: any) => i.code));
  const eco = new Map<string, Eco>(d.ecosystem.map((e: Eco) => [e.slug, e]));
  const categories = list.categories.map((c) => c.name);
  return (
    <div className="space-y-6">
      <PageHeader title="Supporting Industry Ecosystem" crumbs={crumbsFor("/industries", "Supporting ecosystem")}
        badges={<><Badge tone="accent">NAICS 2022 cross-references</Badge><Badge>{list.count} categories</Badge><Badge>{categories.length} groups</Badge></>}
        description="Commercial facilities depend on a wide ring of other businesses: facility services, security contractors, property managers, owners and lessors, promoters, food service contractors, payment processors, builders and designers." />
      <Callout title="Supporting industries are counted separately">{d.note} Several of these categories sit inside codes already counted in a subsector footprint (for example property managers within NAICS 531), so their statistics must never be added to subsector totals. See <Link className="link" href="/industries#crosswalk">the crosswalk</Link> for what is counted.</Callout>
      {categories.map((cat) => (
        <section key={cat} aria-labelledby={`cat-${cat}`}>
          <h2 id={`cat-${cat}`} className="text-lg font-semibold">{cat}</h2>
          <ul className="mt-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.items.filter((i) => i.category === cat).map((i) => {
              const e = eco.get(i.slug);
              return (
                <li key={i.slug}>
                  <Card className="flex h-full flex-col">
                    <h3 className="font-semibold"><Link className="hover:text-accent" href={i.route}>{i.name}</Link></h3>
                    {i.summary && <p className="mt-1 text-sm text-muted">{i.summary}</p>}
                    {e?.crosswalk?.length ? <ul className="mt-auto flex flex-wrap gap-1.5 pt-3">{e.crosswalk.map((c) => <li key={c.code}>{known.has(c.code)
                      ? <Link href={`/industries/${c.code}`} title={c.title}><Badge tone="accent">NAICS {c.code}</Badge></Link>
                      : <Badge title={c.title}>NAICS {c.code}</Badge>}</li>)}</ul> : null}
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <Card><SourceList sources={d.sources} /></Card>
    </div>
  );
}
