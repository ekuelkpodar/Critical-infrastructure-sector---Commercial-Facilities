import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Callout, Card, CardTitle, formatValue } from "@atlas/ui";
import { FootprintChart, type Footprint } from "@/components/Footprint";
import { Icon } from "@/components/Icon";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { api } from "@/lib/api";
import { SUBSECTORS } from "@/lib/nav";

export const metadata: Metadata = { title: "All Subsectors", description: "Compare the eight CISA Commercial Facilities subsectors: what each covers, its NAICS crosswalk and its establishment and employment footprint." };

type Crosswalk = { version: string; entries: { subsector: string; code: string; title: string; match_quality: string; primary_for_counting: boolean }[] } | { subsector: string; code: string; title: string; match_quality: string; primary_for_counting: boolean }[];

export default async function Page() {
  const [o, emp, wages, cw] = await Promise.all([
    api<{ subsectors: { slug: string; name: string; summary: string }[]; footprints: Record<string, Footprint> }>("/overview"),
    api<Footprint>("/footprint?program=cbp&measure=employment"),
    api<Footprint>("/footprint?program=qcew&measure=payroll").catch(() => null),
    api<Crosswalk>("/crosswalk"),
  ]);
  const names = Object.fromEntries(SUBSECTORS.map((s) => [s.slug, s.name]));
  const icon = Object.fromEntries(SUBSECTORS.map((s) => [s.slug, s.icon]));
  const est = o.footprints.cbp_establishments;
  const cwRows = Array.isArray(cw) ? cw : cw.entries;
  const val = (f: Footprint | null | undefined, slug: string) => f?.subsectors.find((s) => s.subsector === slug)?.value ?? null;

  return (
    <div className="space-y-6">
      <PageHeader title="All Subsectors" crumbs={crumbsFor("/subsectors")}
        description="CISA divides the Commercial Facilities Sector into eight subsectors. Each has a dashboard, an encyclopedia entry, its own slice of the knowledge graph and a learning pathway. Statistics describe the NAICS industries mapped to each subsector, never a count of facilities."
        badges={<><Badge tone="accent">8 subsectors</Badge><Badge>{cwRows.length} crosswalk entries</Badge></>} />

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {o.subsectors.map((s) => (
          <li key={s.slug}>
            <Link href={`/subsectors/${s.slug}`} className="group flex h-full flex-col rounded-lg border border-line bg-surface p-4 hover:border-accent">
              <span className="flex items-center gap-2.5"><span className="grid h-9 w-9 place-items-center rounded-md bg-accent-soft text-accent"><Icon name={icon[s.slug] ?? "Building"} size={18} /></span><span className="font-semibold group-hover:text-accent">{s.name}</span></span>
              <span className="mt-2 line-clamp-4 text-sm text-muted">{s.summary}</span>
              <span className="mt-auto pt-3 text-xs text-muted">Establishments (CBP {est?.period}): <span className="num font-semibold text-fg">{formatValue(val(est, s.slug), "establishments")}</span></span>
            </Link>
          </li>
        ))}
      </ul>

      <Card>
        <CardTitle sub="Side by side, with each program in its own column. CBP and QCEW measure employment differently, so the columns are not interchangeable.">Comparison table</CardTitle>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Subsector footprints by program</caption>
            <thead><tr className="border-b border-line text-left text-xs text-muted">
              <th scope="col" className="py-1.5 pr-3">Subsector</th>
              <th scope="col" className="py-1.5 pr-3 text-right">Establishments (CBP {est?.period})</th>
              <th scope="col" className="py-1.5 pr-3 text-right">Employment (CBP {emp.period})</th>
              {wages && <th scope="col" className="py-1.5 pr-3 text-right">Total wages (QCEW {wages.period})</th>}
              <th scope="col" className="py-1.5 text-right">Primary NAICS codes</th>
            </tr></thead>
            <tbody>
              {SUBSECTORS.map((s) => (
                <tr key={s.slug} className="border-b border-line/60">
                  <th scope="row" className="py-1.5 pr-3 text-left font-medium"><Link className="link" href={`/subsectors/${s.slug}`}>{s.name}</Link></th>
                  <td className="num py-1.5 pr-3 text-right">{formatValue(val(est, s.slug), "establishments", { compact: false })}</td>
                  <td className="num py-1.5 pr-3 text-right">{formatValue(val(emp, s.slug), "employees", { compact: false })}</td>
                  {wages && <td className="num py-1.5 pr-3 text-right">{formatValue(val(wages, s.slug), "USD")}</td>}
                  <td className="num py-1.5 text-right">{cwRows.filter((r) => r.subsector === s.slug && r.primary_for_counting).map((r) => r.code).join(", ") || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">A dash means the value is suppressed, not published or not yet loaded. It is never a zero.</p>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        {est && <FootprintChart f={est} names={names} title="Establishments by subsector (CBP)" />}
        <FootprintChart f={emp} names={names} title="Employment by subsector (CBP)" />
      </div>

      <Callout title="Why some subsectors look small">
        NAICS classifies businesses by what they mainly do, not by the buildings they occupy. A stadium is counted under its team or operator, a convention center may be run by a government agency that CBP does not cover, and many outdoor events are organized by businesses classified elsewhere. The <Link className="link" href="/industries">crosswalk</Link> records how good each match is.
      </Callout>
    </div>
  );
}
