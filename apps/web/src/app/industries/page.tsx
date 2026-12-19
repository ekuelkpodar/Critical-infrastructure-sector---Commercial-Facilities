import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Callout, Card, CardTitle, SourceList } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { MatchBadge, PrimaryBadge, ProvenanceLine, subsectorName } from "@/components/intelligence/shared";
import { api } from "@/lib/api";
import { SUBSECTORS } from "@/lib/nav";

export const metadata: Metadata = { title: "Industries and Crosswalk", description: "The NAICS industries used to approximate the eight CISA Commercial Facilities subsectors, with establishment counts and the versioned subsector crosswalk." };

type Industry = { code: string; title: string; level: number; parent: string | null; description: string | null; establishments: number | null; establishments_status: string; subsectors: { subsector: string; match_quality: string; primary_for_counting: boolean }[] };
type Entry = { subsector: string; subsector_name: string; code: string; title: string; match_quality: string; primary_for_counting: boolean; inclusion: string | null; exclusion: string | null; overlap: string | null; version: string; effective_from: string; effective_to: string | null };

export default async function Industries() {
  const [d, cw] = await Promise.all([api<any>("/industries"), api<any>("/crosswalk")]);
  const industries: Industry[] = d.industries;
  const known = new Set(industries.map((i) => i.code));
  const entries: Entry[] = cw.entries;
  const counts = { core: 0, partial: 0, peripheral: 0 } as Record<string, number>;
  for (const e of entries) counts[e.match_quality] = (counts[e.match_quality] ?? 0) + 1;
  const depth = (i: Industry) => { let n = 0, p = i.parent; while (p) { n++; p = industries.find((x) => x.code === p)?.parent ?? null; } return n; };
  return (
    <div className="space-y-6">
      <PageHeader title="Industries and Crosswalk" crumbs={crumbsFor("/industries")}
        badges={<><Badge tone="accent">{d.classification_system.replace("NAICS", "NAICS ")}</Badge><Badge>{industries.length} industries</Badge><Badge>Crosswalk version {cw.version}</Badge><Badge>{entries.length} crosswalk entries</Badge></>}
        description="No statistical classification matches the CISA Commercial Facilities Sector. The Atlas approximates each of the eight subsectors with NAICS industries, records how well each code fits, and counts every establishment at most once." />

      <nav aria-label="On this page" className="no-print flex flex-wrap gap-2 text-sm"><a className="link" href="#tree">NAICS tree</a><span aria-hidden className="text-muted">·</span><a className="link" href="#crosswalk">Subsector crosswalk</a><span aria-hidden className="text-muted">·</span><a className="link" href="#rules">Counting rules</a><span aria-hidden className="text-muted">·</span><Link className="link" href="/ecosystem">Supporting industry ecosystem</Link></nav>

      <Card id="tree" className="scroll-mt-20">
        <CardTitle sub={`Establishments with paid employees, County Business Patterns ${d.establishments_period}. Indentation shows the hierarchy.`}>NAICS industries used by the Atlas</CardTitle>
        <Callout tone="caution" title="Counts are nested: never add them across levels">{d.note} A blank cell means the count is not available for this code and period (for example a NAICS 2022 code that CBP {d.establishments_period} does not publish on its NAICS 2017 basis), not zero.</Callout>
        <div className="mt-3 overflow-x-auto rounded-lg border border-line">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">NAICS industries with establishment counts and subsector mapping</caption>
            <thead className="bg-surface-2 text-left text-xs text-muted"><tr>
              <th scope="col" className="px-3 py-2 font-semibold">NAICS</th><th scope="col" className="px-3 py-2 font-semibold">Title</th>
              <th scope="col" className="px-3 py-2 text-right font-semibold">Establishments ({d.establishments_period})</th><th scope="col" className="px-3 py-2 font-semibold">Subsector mapping</th>
            </tr></thead>
            <tbody>
              {industries.map((i) => (
                <tr key={i.code} className="border-t border-line">
                  <td className="px-3 py-1.5 align-top"><Link className="link font-mono" href={`/industries/${i.code}`}>{i.code}</Link></td>
                  <td className="px-3 py-1.5 align-top"><span style={{ paddingLeft: depth(i) * 16 }} className={i.level <= 3 ? "font-medium" : undefined}>{i.title}</span></td>
                  <td className="num px-3 py-1.5 text-right align-top">{i.establishments === null ? <span className="text-muted" title="Not available for this period">—</span> : i.establishments.toLocaleString()}</td>
                  <td className="px-3 py-1.5 align-top"><span className="flex flex-wrap gap-1">{i.subsectors.map((s) => <span key={s.subsector} className="inline-flex items-center gap-1"><Link className="link text-xs" href={`/subsectors/${s.subsector}`}>{subsectorName(s.subsector)}</Link><MatchBadge q={s.match_quality} />{s.primary_for_counting && <PrimaryBadge primary />}</span>)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2"><ProvenanceLine p={d.establishments_provenance} /></div>
      </Card>

      <section id="crosswalk" aria-labelledby="cw-h" className="scroll-mt-20 space-y-3">
        <div>
          <h2 id="cw-h" className="text-lg font-semibold">Subsector crosswalk</h2>
          <p className="mt-1 max-w-[80ch] text-sm text-muted">Version {cw.version}, effective {cw.effective_from}, classification {cw.classification.replace("NAICS", "NAICS ")}. Each row says how well a code represents the subsector, whether it is counted in the subsector&rsquo;s footprint, and what it includes, excludes or overlaps.</p>
          <p className="mt-2 flex flex-wrap gap-1.5 text-xs"><MatchBadge q="core" /><span className="text-muted">{counts.core} codes</span><MatchBadge q="partial" /><span className="text-muted">{counts.partial} codes</span><MatchBadge q="peripheral" /><span className="text-muted">{counts.peripheral} codes</span></p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {SUBSECTORS.map((sub) => {
            const rows = entries.filter((e) => e.subsector === sub.slug);
            return (
              <Card key={sub.slug} id={`cw-${sub.slug}`} className="scroll-mt-20">
                <CardTitle sub={`${rows.length} codes · ${rows.filter((r) => r.primary_for_counting).length} counted`} action={<Link className="link text-sm" href={`/subsectors/${sub.slug}`}>Subsector dashboard</Link>}>{sub.name}</CardTitle>
                {rows.length ? (
                  <ul className="divide-y divide-line">
                    {rows.map((e) => (
                      <li key={`${e.code}-${e.subsector}`} className="py-2.5 text-sm">
                        <p className="flex flex-wrap items-center gap-1.5">
                          {known.has(e.code) ? <Link className="link font-mono" href={`/industries/${e.code}`}>{e.code}</Link> : <span className="font-mono">{e.code}</span>}
                          <span className="font-medium">{e.title}</span><MatchBadge q={e.match_quality} /><PrimaryBadge primary={e.primary_for_counting} />
                        </p>
                        {e.inclusion && <p className="mt-1"><span className="font-medium">Includes: </span>{e.inclusion}</p>}
                        {e.exclusion && <p className="mt-0.5 text-muted"><span className="font-medium text-fg">Excludes or caveat: </span>{e.exclusion}</p>}
                        {e.overlap && <p className="mt-0.5 text-muted"><span className="font-medium text-fg">Overlap: </span>{e.overlap}</p>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-muted">No NAICS code is mapped to this subsector in crosswalk version {cw.version}.</p>}
              </Card>
            );
          })}
        </div>
      </section>

      <Card id="rules" className="scroll-mt-20">
        <CardTitle sub="Applied in code whenever the Atlas builds a subsector footprint">Counting rules</CardTitle>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm">{cw.rules.map((r: string) => <li key={r}>{r}</li>)}</ol>
        <p className="mt-3 text-sm text-muted">Footprints are built from one statistical program at a time (CBP or QCEW, never mixed), and are blank whenever any counted component is withheld. See them in <Link className="link" href="/economy">Economic Intelligence</Link>.</p>
      </Card>

      <Card><SourceList sources={[...d.sources, ...cw.sources.filter((s: any) => !d.sources.some((x: any) => x.slug === s.slug))]} /></Card>
    </div>
  );
}
