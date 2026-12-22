import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import type { ObservationRow } from "@atlas/types";
import { Badge, Callout, Card, CardTitle, Loading, NotAvailableCard, formatValue, suppressionLabel } from "@atlas/ui";
import { BarChart, LineChart } from "@/components/charts";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { FootprintTrend, type ProgramTrend } from "@/components/intelligence/FootprintTrend";
import { MEASURE, PROGRAM, ProvenanceLine, sourceLine, subsectorName } from "@/components/intelligence/shared";
import { ApiError, api } from "@/lib/api";
import { toSeries } from "@/lib/series";

export const metadata: Metadata = { title: "Economic Intelligence", description: "Establishments, employment, payroll, firms and pay for the NAICS industries that approximate the Commercial Facilities subsectors, from County Business Patterns, QCEW and SUSB." };

type Footprint = { program: string; program_label: string; measure: string; unit: string; region: string; period: string; sector: { value: number | null; missing: string[] }; definition: string; provenance: any;
  subsectors: { subsector: string; value: number | null; missing: string[]; components: { code: string; label: string; value: number | null; suppression_status: string }[] }[] };
type Obs = { count: number; truncated: boolean; rows: ObservationRow[]; provenance: Record<string, any> };

async function footprint(program: string, measure: string, period?: string): Promise<Footprint | null> {
  try { return await api<Footprint>(`/footprint?program=${program}&measure=${measure}&region=US${period ? `&period=${period}` : ""}`); }
  catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
}
const BEA_KEYS = ["bea:531", "bea:44RT", "bea:721", "bea:711AS", "bea:713"];
const SUSB_CODES = ["44-45", "531", "721", "711", "712", "713", "721110", "721120", "713210", "711211", "512131", "531120", "561920"];

export default async function Page({ searchParams }: { searchParams: Promise<{ measure?: string }> }) {
  const sp = await searchParams;
  const measure = sp.measure && MEASURE[sp.measure] ? sp.measure : "establishments";
  const M = MEASURE[measure];
  const [overview, metrics] = await Promise.all([api<any>("/overview"), api<{ metrics: any[] }>("/metrics")]);
  const periodsOf = (slug: string): string[] => metrics.metrics.find((m) => m.slug === slug)?.periods ?? [];
  const periods: Record<string, string[]> = { cbp: periodsOf("establishments"), qcew: periodsOf("qcew-establishments") };
  const [cbpAll, qcewAll, susbFirms, susbEst, pay, bea, sales] = await Promise.all([
    Promise.all(periods.cbp.map((p) => footprint("cbp", measure, p))),
    Promise.all(periods.qcew.map((p) => footprint("qcew", measure, p))),
    api<Obs>("/observations?metric=susb-firms&region=US&limit=500"),
    api<Obs>("/observations?metric=susb-establishments&region=US&limit=500"),
    api<Obs>(`/observations?metric=qcew-avg-annual-pay&region=US&limit=500`),
    api<Obs>("/observations?metric=bea-value-added&region=US&limit=1000"),
    api<Obs>("/observations?metric=retail-sales&region=US&limit=1000"),
  ]);
  const beaSeries = toSeries(bea.rows, "entity_key", undefined, BEA_KEYS);
  const beaLatest = Array.from(new Set(bea.rows.map((r) => r.period))).sort().at(-1);
  const salesRows = sales.rows.filter((r) => r.period >= "2015-01");
  const salesSeries = toSeries(salesRows, "entity_key", { "fred:MRTSSM44X72USS": "Retail and food services sales" });
  const series: Record<string, Footprint[]> = { cbp: cbpAll.filter(Boolean) as Footprint[], qcew: qcewAll.filter(Boolean) as Footprint[] };
  const latest = (["cbp", "qcew"] as const).map((pr) => series[pr].at(-1)).filter(Boolean) as Footprint[];
  const trend: ProgramTrend[] = (["cbp", "qcew"] as const).map((pr) => ({ program: pr, label: `${PROGRAM[pr].short} (${PROGRAM[pr].long})`, unit: M.unit, source: sourceLine(series[pr][0]?.provenance), points: series[pr].map((f) => ({ period: f.period, subsectors: f.subsectors })) }));

  // SUSB: firms and establishments side by side in a table (different units are never plotted on one axis).
  const firmsBy = new Map(susbFirms.rows.map((r) => [r.entity_key, r]));
  const estBy = new Map(susbEst.rows.map((r) => [r.entity_key, r]));
  const susbRows = SUSB_CODES.map((c) => ({ code: c, f: firmsBy.get(`naics:${c}`), e: estBy.get(`naics:${c}`) })).filter((r) => r.f || r.e);
  const susbProv = Object.values(susbFirms.provenance)[0];
  const retailF = firmsBy.get("naics:44-45"), retailE = estBy.get("naics:44-45");

  const payPeriod = Array.from(new Set(pay.rows.map((r) => r.period))).sort().at(-1);
  const payRows = pay.rows.filter((r) => r.period === payPeriod).sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const payProv = Object.values(pay.provenance)[0];
  const sumNote = (f: Footprint) => f.sector.value === null ? `Sector total not available: withheld components ${f.sector.missing.join(", ")}.` : `Sum of counted codes across all eight subsectors: ${formatValue(f.sector.value, f.unit, { compact: false })}${f.unit === "USD" ? "" : ` ${f.unit}`}.`;

  return (
    <div className="space-y-6">
      <PageHeader title="Economic Intelligence" crumbs={crumbsFor("/economy")} badges={<><Badge tone="accent">Public statistics</Badge><Badge>CBP · QCEW · SUSB · BEA · MRTS</Badge><Badge>NAICS approximation of the subsectors</Badge></>}
        description="How large the industries behind each Commercial Facilities subsector are, measured by establishments, employment and payroll. Each footprint sums the NAICS codes the crosswalk counts for a subsector, from one statistical program at a time." />

      <Callout title="Read the units before comparing">
        <ul className="list-disc space-y-1 pl-5">{overview.unit_notes.map((n: string) => <li key={n}>{n}</li>)}</ul>
        <p className="mt-1">How codes are assigned to subsectors: <Link className="link" href="/industries#crosswalk">Industries and Crosswalk</Link>.</p>
      </Callout>

      <nav aria-label="Measure" className="no-print flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-medium text-muted">Measure</span>
        {Object.entries(MEASURE).map(([k, m]) => <Link key={k} href={k === "establishments" ? "/economy" : `/economy?measure=${k}`} aria-current={k === measure ? "page" : undefined} scroll={false}
          className={`rounded-full border px-2.5 py-1 text-xs font-medium ${k === measure ? "border-transparent bg-accent text-accent-fg" : "border-line bg-surface text-muted hover:text-fg"}`}>{m.label}</Link>)}
      </nav>

      <section aria-labelledby="fp" className="space-y-3">
        <h2 id="fp" className="text-lg font-semibold">Subsector footprints, latest year</h2>
        <div className="grid gap-5 xl:grid-cols-2">
          {latest.map((f) => (
            <Card key={f.program}>
              <CardTitle sub={`${M.note[f.program]}. United States, ${f.period}.`}>{PROGRAM[f.program].short}: {M.label.toLowerCase()} by subsector</CardTitle>
              <BarChart horizontal labels title={`${M.label} footprint by subsector, ${PROGRAM[f.program].long}, ${f.period}`} unit={f.unit} source={sourceLine(f.provenance)}
                categories={f.subsectors.map((x) => subsectorName(x.subsector))} series={[{ name: `${M.label} (${PROGRAM[f.program].short} ${f.period})`, data: f.subsectors.map((x) => x.value), slot: f.program === "cbp" ? 0 : 2 }]}
                links={f.subsectors.map((x) => `/subsectors/${x.subsector}`)} />
              <p className="mt-2 text-xs text-muted">{sumNote(f)} {f.subsectors.filter((x) => x.value === null).map((x) => `${subsectorName(x.subsector)}: not available (withheld ${x.missing.join(", ")})`).join("; ")}</p>
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-accent">Components by NAICS code</summary>
                <div className="mt-2 max-h-80 overflow-auto rounded border border-line">
                  <table className="w-full text-sm">
                    <caption className="sr-only">Footprint components, {PROGRAM[f.program].short} {f.period}</caption>
                    <thead className="sticky top-0 bg-surface-2 text-left text-xs text-muted"><tr><th scope="col" className="px-2 py-1">Subsector</th><th scope="col" className="px-2 py-1">NAICS</th><th scope="col" className="px-2 py-1 text-right">{M.label}</th></tr></thead>
                    <tbody>{f.subsectors.flatMap((x) => x.components.map((c) => (
                      <tr key={`${x.subsector}-${c.code}`} className="border-t border-line"><td className="px-2 py-1">{subsectorName(x.subsector)}</td><td className="px-2 py-1"><Link className="link font-mono" href={`/industries/${c.code}`}>{c.code}</Link> {c.label}</td>
                        <td className="num px-2 py-1 text-right">{c.value === null ? <span className="text-muted">{suppressionLabel(c.suppression_status) || "Not available"}</span> : formatValue(c.value, f.unit, { compact: false })}</td></tr>
                    )))}</tbody>
                  </table>
                </div>
              </details>
            </Card>
          ))}
          {!latest.length && <Callout tone="caution" title="No footprints available">Neither CBP nor QCEW data for this measure is loaded.</Callout>}
        </div>
        {latest[0] && <p className="text-xs text-muted">{latest[0].definition}</p>}
      </section>

      <Suspense fallback={<Loading rows={2} />}><FootprintTrend programs={trend} measureLabel={M.label} /></Suspense>

      <Card>
        <CardTitle sub={susbProv ? `Statistics of U.S. Businesses, ${susbFirms.rows[0]?.period ?? ""}. United States.` : undefined}>Firms are not establishments</CardTitle>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <div className="space-y-2 text-sm">
            <p>An <strong>establishment</strong> is one physical location where business is conducted. A <strong>firm</strong> is a company under common ownership or control, which may operate many establishments. A hotel brand&rsquo;s owner company is one firm; each property it operates is an establishment.</p>
            {retailF?.value != null && retailE?.value != null && <p>In {retailF.period}, SUSB counted <strong className="num">{formatValue(retailF.value, "firms", { compact: false })}</strong> retail trade employer firms operating <strong className="num">{formatValue(retailE.value, "establishments", { compact: false })}</strong> establishments.</p>}
            <p className="text-muted">The two counts are shown in separate columns and never added, plotted on one axis or substituted for each other. SUSB is also a different program from CBP and QCEW, so its establishment counts differ from theirs.</p>
          </div>
          {susbRows.length ? (
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-sm">
                <caption className="sr-only">Employer firms and establishments by NAICS code, SUSB</caption>
                <thead className="bg-surface-2 text-left text-xs text-muted"><tr><th scope="col" className="px-3 py-1.5">NAICS</th><th scope="col" className="px-3 py-1.5 text-right">Firms</th><th scope="col" className="px-3 py-1.5 text-right">Establishments</th></tr></thead>
                <tbody>{susbRows.map((r) => (
                  <tr key={r.code} className="border-t border-line">
                    <td className="px-3 py-1"><Link className="link font-mono" href={`/industries/${r.code}`}>{r.code}</Link> {r.f?.entity_label ?? r.e?.entity_label}</td>
                    <td className="num px-3 py-1 text-right">{r.f?.value == null ? <span className="text-muted">—</span> : r.f.value.toLocaleString()}</td>
                    <td className="num px-3 py-1 text-right">{r.e?.value == null ? <span className="text-muted">—</span> : r.e.value.toLocaleString()}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="text-sm text-muted">SUSB data is not loaded.</p>}
        </div>
        <div className="mt-3"><ProvenanceLine p={susbProv} extra="Codes are nested; do not add rows." /></div>
      </Card>

      <Card>
        <CardTitle sub={`Total annual wages divided by annual average employment, private ownership, current dollars. United States, ${payPeriod ?? ""}. An average: it is not additive across codes.`}>QCEW average annual pay by NAICS code</CardTitle>
        {payRows.length ? <BarChart horizontal labels title={`QCEW average annual pay by NAICS code, United States, ${payPeriod}`} unit="USD" source={sourceLine(payProv)}
          categories={payRows.map((r) => `${r.entity_key.replace("naics:", "")} ${r.entity_label ?? ""}`)} series={[{ name: `Average annual pay (${payPeriod})`, data: payRows.map((r) => r.value), slot: 2 }]}
          links={payRows.map((r) => `/industries/${r.entity_key.replace("naics:", "")}`)} /> : <p className="text-sm text-muted">QCEW pay data is not loaded.</p>}
        {payRows.some((r) => r.value === null) && <p className="mt-2 text-xs text-caution">No bar: {payRows.filter((r) => r.value === null).map((r) => r.entity_label).join(", ")} (withheld, not zero).</p>}
        <p className="mt-2 text-sm"><Link className="link" href="/atlas?metric=qcew-avg-annual-pay&entity=naics:44-45">Average annual pay by state in the Atlas</Link></p>
      </Card>

      {beaSeries.length > 0 && (
        <Card>
          <CardTitle sub={`Annual value added (contribution to GDP), current dollars, 1997 to ${beaLatest}. United States. BEA industries are broader than the CISA subsectors: real estate includes residential leasing, and amusements include fitness centers and golf courses.`}>Value added by industry (BEA)</CardTitle>
          <LineChart title="Value added by industry, current dollars" unit="USD" series={beaSeries} source={sourceLine(Object.values(bea.provenance)[0])} />
          <p className="mt-2 text-xs text-muted">Value added is output minus intermediate inputs, not sales. Not adjusted for inflation; recent years are revised in later BEA releases.</p>
        </Card>
      )}

      {salesSeries.length > 0 && (
        <Card>
          <CardTitle sub="Monthly sales of retail trade and food services, seasonally adjusted, current dollars (Census Monthly Retail Trade Survey, as republished by FRED). United States, since January 2015.">Monthly retail and food services sales</CardTitle>
          <LineChart title="Retail and food services sales, monthly, seasonally adjusted" unit="USD" series={salesSeries} source={sourceLine(Object.values(sales.provenance)[0])} />
          <p className="mt-2 text-xs text-muted">A monthly level, not an annual rate. Includes restaurants and nonstore retailers, so it is broader than retail facilities. The latest months are preliminary.</p>
        </Card>
      )}

      <section aria-labelledby="na" className="space-y-3">
        <h2 id="na" className="text-lg font-semibold">Not available in this build</h2>
        <p className="text-sm text-muted">These indicators are not shown anywhere in the Atlas because no verified data is loaded. They are missing, not zero.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{overview.not_available.map((n: any) => <NotAvailableCard key={n.label} label={n.label} reason={n.reason} />)}</div>
        <p className="text-sm"><Link className="link" href="/data">Data and Methodology</Link> lists every dataset with its load status. More series: <Link className="link" href="/statistics">Statistics Explorer</Link>.</p>
      </section>
    </div>
  );
}
