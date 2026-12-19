import Link from "next/link";
import type { Metadata } from "next";
import type { Kpi } from "@atlas/types";
import { Badge, Callout, Card, CardTitle, NotAvailableCard, SourceList, StatCard, formatValue } from "@atlas/ui";
import { BarChart, LineChart } from "@/components/charts";
import { FootprintChart, type Footprint } from "@/components/Footprint";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { Tour } from "@/components/Tour";
import { Icon } from "@/components/Icon";
import { api } from "@/lib/api";
import { SUBSECTORS } from "@/lib/nav";
import { getObs, sourceLine, toSeries } from "@/lib/series";

export const metadata: Metadata = { title: "National Overview", description: "Executive dashboard for the U.S. Commercial Facilities Sector: establishments, employment, wages, buildings and construction, each with its source, period and limits." };

type Overview = {
  sector: { name: string; description: string; srma: string; sources: any[] };
  subsectors: { slug: string; name: string; summary: string; route: string }[];
  kpis: Kpi[]; footprints: Record<string, Footprint>; not_available: { label: string; reason: string }[];
  unit_notes: string[]; coverage: Record<string, any>; datasets: any[];
};

const C30_KEYS = ["c30:lodging", "c30:office", "c30:multi-retail", "c30:amusement-and-recreation"];
const CBECS_KEYS = ["cbecs:office", "cbecs:mercantile", "cbecs:retail-other-than-mall", "cbecs:public-assembly", "cbecs:lodging", "cbecs:enclosed-and-strip-malls", "cbecs:food-service", "cbecs:religious-worship"];

export default async function OverviewPage() {
  const [o, cbecs, c30] = await Promise.all([
    api<Overview>("/overview"),
    getObs("metric=cbecs-buildings&region=US&limit=200"),
    getObs("metric=construction-spending&region=US&limit=5000"),
  ]);
  const names = Object.fromEntries(SUBSECTORS.map((s) => [s.slug, s.name]));
  const groups = Array.from(new Set(o.kpis.map((k) => k.group)));
  const cbecsRows = CBECS_KEYS.map((k) => cbecs.rows.find((r) => r.entity_key === k)).filter(Boolean) as typeof cbecs.rows;
  const allBuildings = cbecs.rows.find((r) => r.entity_key === "cbecs:all-buildings");
  const c30Series = toSeries(c30.rows.filter((r) => r.period >= "2019-01"), "entity_key", undefined, C30_KEYS);

  return (
    <div className="space-y-6">
      <PageHeader title="National Overview" crumbs={crumbsFor("/overview")}
        description={<>The U.S. Commercial Facilities Sector at a glance. Every figure is a dated observation from a named public program; open <em>Definition and source</em> on any card to see how it was measured and what it does not cover.</>}
        badges={<><Badge tone="accent">Public statistics</Badge><Badge>{o.coverage.observations.toLocaleString()} observations · {o.coverage.first_year}–{o.coverage.last_year}</Badge><Badge>{o.coverage.datasets_loaded} of {o.coverage.datasets_registered} registered datasets loaded</Badge></>} />
      <Tour />

      <Card id="tour-sector">
        <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
          <div>
            <h2 className="text-base font-semibold">What is the Commercial Facilities Sector?</h2>
            <p className="mt-1 max-w-[80ch] text-[0.95rem]">{o.sector.description}</p>
            <p className="mt-2 text-sm text-muted">Sector Risk Management Agency: {o.sector.srma}</p>
          </div>
          <dl className="grid grid-cols-3 gap-4 self-start text-center lg:w-80">
            {[[o.coverage.subsectors, "subsectors"], [o.coverage.archetypes, "facility archetypes"], [o.coverage.crosswalk_entries, "crosswalk entries"]].map(([v, l]) => (
              <div key={l as string} className="rounded-md bg-surface-2 px-2 py-3"><dd className="num text-xl font-semibold">{v}</dd><dt className="text-xs text-muted">{l}</dt></div>
            ))}
          </dl>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {SUBSECTORS.map((s) => (
            <li key={s.slug}><Link href={`/subsectors/${s.slug}`} className="flex items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-medium hover:border-accent hover:text-accent"><Icon name={s.icon} className="text-accent" />{s.name}</Link></li>
          ))}
        </ul>
      </Card>

      <Callout tone="caution" title="Units are never mixed">
        <ul className="list-disc space-y-1 pl-5">{o.unit_notes.map((n) => <li key={n}>{n}</li>)}</ul>
      </Callout>

      {groups.map((g, i) => (
        <section key={g} aria-labelledby={`g-${i}`} id={i === 0 ? "tour-kpis" : undefined}>
          <h2 id={`g-${i}`} className="mb-2 text-lg font-semibold">{g}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{o.kpis.filter((k) => k.group === g).map((k) => <StatCard key={k.id} kpi={k} />)}</div>
        </section>
      ))}

      <section aria-labelledby="fp" id="tour-charts">
        <h2 id="fp" className="mb-1 text-lg font-semibold">Subsector footprints</h2>
        <p className="mb-3 max-w-[85ch] text-sm text-muted">There is no official count of commercial facilities. These footprints add up the NAICS industries the crosswalk assigns to each subsector, using one program at a time. Each NAICS code is counted in at most one subsector, so the eight bars can be summed without double counting.</p>
        <div className="grid gap-5 xl:grid-cols-2">
          {o.footprints.cbp_establishments && <FootprintChart f={o.footprints.cbp_establishments} names={names} title="Establishments by subsector (CBP)" />}
          {o.footprints.cbp_employment && <FootprintChart f={o.footprints.cbp_employment} names={names} title="Employment by subsector (CBP)" />}
          {o.footprints.qcew_employment && <FootprintChart f={o.footprints.qcew_employment} names={names} title="Employment by subsector (QCEW)" />}
          <Card>
            <CardTitle sub={`Commercial buildings over 1,000 sq ft by principal activity, CBECS ${allBuildings?.period ?? "2018"}. All commercial buildings: ${formatValue(allBuildings?.value, "buildings")}.`} action={<Link className="link text-sm" href="/building-types">Building types</Link>}>The commercial building stock, by activity</CardTitle>
            <BarChart title="Commercial buildings by principal building activity, CBECS 2018" unit="buildings" horizontal labels categories={cbecsRows.map((r) => r.entity_label ?? r.entity_key)}
              series={[{ name: "Buildings", data: cbecsRows.map((r) => r.value) }]} source={sourceLine(cbecs.provenance["eia-cbecs-2018"])} />
            <p className="mt-2 text-xs text-muted">CBECS describes the whole commercial building stock, including categories outside this sector. Buildings are not establishments: a mall is one building with many establishments.</p>
          </Card>
        </div>
      </section>

      {c30Series.length > 0 && (
        <Card>
          <CardTitle sub="Value of private construction put in place, seasonally adjusted annual rate, current dollars (Census C30). Selected categories related to commercial facilities." action={<Link className="link text-sm" href="/construction">Construction</Link>}>Construction spending since 2019</CardTitle>
          <LineChart title="Private construction spending by type, SAAR" unit="USD" series={c30Series} source={sourceLine(Object.values(c30.provenance)[0])} />
          <p className="mt-2 text-xs text-muted">A seasonally adjusted annual rate is a monthly estimate scaled to a yearly pace; do not add months together. Not adjusted for inflation.</p>
        </Card>
      )}

      <section aria-labelledby="na">
        <h2 id="na" className="mb-1 text-lg font-semibold">Not yet available</h2>
        <p className="mb-3 text-sm text-muted">These indicators are part of the dashboard design but have no verified data loaded. They are shown as missing, never as zero or an estimate.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{o.not_available.map((n) => <NotAvailableCard key={n.label} label={n.label} reason={n.reason} />)}</div>
      </section>

      <Card>
        <CardTitle sub="Which datasets feed this dashboard" action={<Link className="link text-sm" href="/data">Data and methodology</Link>}>Data coverage</CardTitle>
        <ul className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
          {o.datasets.map((d) => (
            <li key={d.slug} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line/60 py-1">
              <span className="min-w-0 truncate">{d.name}</span>
              {d.loaded ? <Badge tone="positive">{formatValue(d.row_count, undefined, { compact: false })} rows · {d.retrieved_at}</Badge> : <Badge tone="caution">Not loaded</Badge>}
            </li>
          ))}
        </ul>
        <div className="mt-4"><SourceList sources={o.sector.sources} title="Sector definition sources" /></div>
      </Card>
    </div>
  );
}
