import Link from "next/link";
import type { Metadata } from "next";
import type { ObservationRow } from "@atlas/types";
import { Badge, Callout, Card, CardTitle, SourceList, formatValue, suppressionLabel } from "@atlas/ui";
import { BarChart } from "@/components/charts";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { ProvenanceLine, sourceLine } from "@/components/intelligence/shared";
import { api } from "@/lib/api";

export const metadata: Metadata = { title: "Buildings and Energy", description: "The U.S. commercial building stock and its energy use from the EIA Commercial Buildings Energy Consumption Survey (CBECS) 2018, by building activity, Census region and division." };

type Obs = { rows: ObservationRow[]; provenance: Record<string, any> };
const METRICS = ["cbecs-buildings", "cbecs-floorspace", "cbecs-workers", "cbecs-energy-major-fuels", "cbecs-energy-electricity-site", "cbecs-energy-natural-gas", "cbecs-energy-fuel-oil", "cbecs-energy-district-heat",
  "cbecs-mean-floorspace-per-building", "cbecs-mean-floorspace-per-worker", "cbecs-mean-operating-hours"] as const;
const FUELS = [["cbecs-energy-electricity-site", "Electricity (site)"], ["cbecs-energy-natural-gas", "Natural gas"], ["cbecs-energy-fuel-oil", "Fuel oil"], ["cbecs-energy-district-heat", "District heat"]] as const;
// CBECS publishes these activities as parts of a broader activity; they are listed under their parent and never added to it.
const PART_OF: Record<string, string> = { "cbecs:enclosed-and-strip-malls": "cbecs:mercantile", "cbecs:retail-other-than-mall": "cbecs:mercantile", "cbecs:inpatient": "cbecs:health-care", "cbecs:outpatient": "cbecs:health-care" };
// Building activities whose occupants overlap the Commercial Facilities subsectors (an orientation aid, not a mapping of counts).
const CF_RELATED = new Set(["cbecs:mercantile", "cbecs:enclosed-and-strip-malls", "cbecs:retail-other-than-mall", "cbecs:lodging", "cbecs:public-assembly", "cbecs:office", "cbecs:food-sales", "cbecs:food-service"]);

export default async function Page() {
  const res = await Promise.all(METRICS.map((m) => api<Obs>(`/observations?metric=${m}&limit=500`)));
  const by = Object.fromEntries(METRICS.map((m, i) => [m, res[i]])) as Record<(typeof METRICS)[number], Obs>;
  const prov = Object.values(by["cbecs-buildings"].provenance)[0];
  const nat = (m: (typeof METRICS)[number]) => by[m].rows.filter((r) => r.region === "US");
  const val = (m: (typeof METRICS)[number], entity: string, region = "US") => by[m].rows.find((r) => r.entity_key === entity && r.region === region) ?? null;
  const activities = nat("cbecs-buildings").filter((r) => r.entity_key !== "cbecs:all-buildings");
  const parents = activities.filter((r) => !PART_OF[r.entity_key]).sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  const ordered = parents.flatMap((p) => [p, ...activities.filter((c) => PART_OF[c.entity_key] === p.entity_key)]);
  const label = (r: ObservationRow) => r.entity_label ?? r.entity_key;
  const cats = parents.map(label);
  const src = sourceLine(prov);
  const geo = (level: "D-" | "R-") => Array.from(new Set(by["cbecs-buildings"].rows.filter((r) => r.region.startsWith(level)).map((r) => r.region)));
  const divisions = geo("D-"), regions = geo("R-");
  const regionName = (code: string) => by["cbecs-buildings"].rows.find((r) => r.region === code)?.region_name ?? code;
  const all = (m: (typeof METRICS)[number], code: string) => val(m, "cbecs:all-buildings", code)?.value ?? null;
  const missingCount = METRICS.reduce((n, m) => n + by[m].rows.filter((r) => r.value === null).length, 0);
  const cell = (r: ObservationRow | null, unit: string) => !r ? <span className="text-muted">—</span> : r.value === null ? <span className="text-muted" title={suppressionLabel(r.suppression_status)}>— <span className="sr-only">{suppressionLabel(r.suppression_status)}</span></span> : formatValue(r.value, unit, { compact: false });

  return (
    <div className="space-y-6">
      <PageHeader title="Buildings and Energy" crumbs={crumbsFor("/energy")} badges={<><Badge tone="accent">EIA CBECS 2018</Badge><Badge>National, Census regions and divisions</Badge><Badge tone="caution">Whole commercial building stock</Badge></>}
        description="How many commercial buildings the United States has, how much floorspace they hold, how many people work in them and how much energy they use, from the most recent completed Commercial Buildings Energy Consumption Survey." />

      <Callout tone="caution" title="CBECS is not the Commercial Facilities Sector">
        CBECS covers every U.S. commercial building over 1,000 square feet: offices, schools, hospitals, warehouses, places of worship, public order buildings and vacant buildings as well as stores, hotels and venues. Building counts are structures, not establishments or firms, so they cannot be compared with or added to the NAICS footprints in <Link className="link" href="/economy">Economic Intelligence</Link>. The activities closest to the CISA subsectors are marked below as an orientation aid only. Published tables do not cross building activity with geography.
      </Callout>

      <section aria-labelledby="act" className="space-y-3">
        <h2 id="act" className="text-lg font-semibold">By principal building activity, United States</h2>
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardTitle sub="Number of buildings, 2018. Sub-activities (malls, inpatient and outpatient) are listed in the table under their parent.">Buildings</CardTitle>
            <BarChart horizontal labels title="Commercial buildings by principal building activity, 2018" unit="buildings" source={src} categories={cats} series={[{ name: "Buildings", data: parents.map((r) => r.value) }]} />
          </Card>
          <Card>
            <CardTitle sub="Total floorspace, square feet, 2018">Floorspace</CardTitle>
            <BarChart horizontal labels title="Commercial floorspace by principal building activity, 2018" unit="sq ft" source={src} categories={cats} series={[{ name: "Floorspace (sq ft)", data: parents.map((r) => val("cbecs-floorspace", r.entity_key)?.value ?? null), slot: 2 }]} />
          </Card>
          <Card>
            <CardTitle sub="Site consumption of electricity, natural gas, fuel oil and district heat, trillion Btu, 2018">Energy consumption, major fuels</CardTitle>
            <BarChart horizontal labels title="Major fuel consumption by principal building activity, 2018" unit="trillion Btu" source={src} categories={cats} series={[{ name: "Major fuels (trillion Btu)", data: parents.map((r) => val("cbecs-energy-major-fuels", r.entity_key)?.value ?? null), slot: 3 }]} />
          </Card>
          <Card>
            <CardTitle sub="Stacked by fuel, trillion Btu, 2018. A missing segment means the estimate is withheld by EIA, not zero.">Energy by fuel and activity</CardTitle>
            <BarChart horizontal stacked title="Energy consumption by fuel and principal building activity, 2018" unit="trillion Btu" source={src} categories={cats}
              series={FUELS.map(([m, name], i) => ({ name, slot: [0, 1, 3, 6][i], data: parents.map((r) => val(m, r.entity_key)?.value ?? null) }))} />
          </Card>
        </div>
        <Card>
          <CardTitle sub="All CBECS 2018 activity estimates. Rows marked “part of” are already included in their parent row. A dash is a withheld or unpublished estimate.">Activity table</CardTitle>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-sm">
              <caption className="sr-only">CBECS 2018 estimates by principal building activity</caption>
              <thead className="bg-surface-2 text-left text-xs text-muted"><tr>
                <th scope="col" className="px-3 py-2">Activity</th><th scope="col" className="px-3 py-2 text-right">Buildings</th><th scope="col" className="px-3 py-2 text-right">Floorspace (sq ft)</th>
                <th scope="col" className="px-3 py-2 text-right">Workers</th><th scope="col" className="px-3 py-2 text-right">Major fuels (trillion Btu)</th><th scope="col" className="px-3 py-2 text-right">Mean sq ft per building</th><th scope="col" className="px-3 py-2 text-right">Mean weekly hours</th>
              </tr></thead>
              <tbody>
                {[...nat("cbecs-buildings").filter((r) => r.entity_key === "cbecs:all-buildings"), ...ordered].map((r) => {
                  const k = r.entity_key, child = !!PART_OF[k], total = k === "cbecs:all-buildings";
                  return (
                    <tr key={k} className={`border-t border-line ${total ? "font-semibold" : ""}`}>
                      <th scope="row" className="px-3 py-1.5 text-left font-normal"><span className={child ? "pl-5 text-muted" : total ? "font-semibold" : ""}>{child ? `part of ${label(activities.find((p) => p.entity_key === PART_OF[k])!)}: ` : ""}{label(r)}</span>{CF_RELATED.has(k) && <Badge className="ml-1.5" tone="accent" title="Activity whose occupants overlap Commercial Facilities subsectors (orientation only)">CF-related</Badge>}</th>
                      <td className="num px-3 py-1.5 text-right">{cell(r, "buildings")}</td><td className="num px-3 py-1.5 text-right">{cell(val("cbecs-floorspace", k), "sq ft")}</td>
                      <td className="num px-3 py-1.5 text-right">{cell(val("cbecs-workers", k), "workers")}</td><td className="num px-3 py-1.5 text-right">{cell(val("cbecs-energy-major-fuels", k), "trillion Btu")}</td>
                      <td className="num px-3 py-1.5 text-right">{cell(val("cbecs-mean-floorspace-per-building", k), "sq ft")}</td><td className="num px-3 py-1.5 text-right">{cell(val("cbecs-mean-operating-hours", k), "hours")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted">Workers are people working in the buildings during the main shift; not an employment statistic comparable with CBP or QCEW. {missingCount > 0 && `${missingCount} estimates in these tables are withheld by EIA (flagged Q, N or *) and stored as missing.`}</p>
        </Card>
      </section>

      <section aria-labelledby="fuel" className="space-y-3">
        <h2 id="fuel" className="text-lg font-semibold">Energy by fuel, all commercial buildings</h2>
        <Card>
          <BarChart horizontal labels title="Commercial building energy consumption by fuel, United States, 2018" unit="trillion Btu" source={src} categories={FUELS.map(([, n]) => n)}
            series={[{ name: "Consumption (trillion Btu)", data: FUELS.map(([m]) => all(m, "US")) }]} height={200} />
          <p className="mt-2 text-xs text-muted">Site energy. Electricity is measured at the meter, not at the power plant, so it is not comparable with primary energy totals. Major fuels total: {formatValue(all("cbecs-energy-major-fuels", "US"), "trillion Btu", { compact: false })} trillion Btu.</p>
        </Card>
      </section>

      <section aria-labelledby="geo" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="geo" className="text-lg font-semibold">By Census region and division (all buildings)</h2>
          <Link className="link text-sm" href="/atlas?metric=cbecs-buildings&entity=cbecs:all-buildings&level=division&period=2018">Open the division map in the Atlas</Link>
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardTitle sub="Number of buildings, 2018">Buildings by Census division</CardTitle>
            <BarChart horizontal labels title="Commercial buildings by Census division, 2018" unit="buildings" source={src} categories={divisions.map((c) => regionName(c).replace(" (Census division)", ""))} series={[{ name: "Buildings", data: divisions.map((c) => all("cbecs-buildings", c)) }]} />
          </Card>
          <Card>
            <CardTitle sub="Major fuels, trillion Btu, 2018">Energy consumption by Census division</CardTitle>
            <BarChart horizontal labels title="Commercial building major fuel consumption by Census division, 2018" unit="trillion Btu" source={src} categories={divisions.map((c) => regionName(c).replace(" (Census division)", ""))} series={[{ name: "Major fuels (trillion Btu)", data: divisions.map((c) => all("cbecs-energy-major-fuels", c)), slot: 3 }]} />
          </Card>
        </div>
        <Card>
          <CardTitle sub="Regions contain divisions; do not add the two tables together.">Regions and divisions</CardTitle>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-sm">
              <caption className="sr-only">CBECS 2018 all-building estimates by Census region and division</caption>
              <thead className="bg-surface-2 text-left text-xs text-muted"><tr><th scope="col" className="px-3 py-2">Area</th><th scope="col" className="px-3 py-2 text-right">Buildings</th><th scope="col" className="px-3 py-2 text-right">Floorspace (sq ft)</th><th scope="col" className="px-3 py-2 text-right">Workers</th><th scope="col" className="px-3 py-2 text-right">Major fuels (trillion Btu)</th><th scope="col" className="px-3 py-2 text-right">Electricity (trillion Btu)</th><th scope="col" className="px-3 py-2 text-right">Natural gas (trillion Btu)</th></tr></thead>
              <tbody>
                {[...regions, ...divisions].map((c) => (
                  <tr key={c} className="border-t border-line">
                    <th scope="row" className="px-3 py-1.5 text-left font-normal"><Link className="link" href={`/atlas?metric=cbecs-buildings&entity=cbecs:all-buildings&level=${c.startsWith("D-") ? "division" : "region"}&period=2018&region=${encodeURIComponent(c)}`}>{regionName(c)}</Link></th>
                    {(["cbecs-buildings", "cbecs-floorspace", "cbecs-workers", "cbecs-energy-major-fuels", "cbecs-energy-electricity-site", "cbecs-energy-natural-gas"] as const).map((m) => <td key={m} className="num px-3 py-1.5 text-right">{cell(val(m, "cbecs:all-buildings", c), "")}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <Card>
        <CardTitle>Source and method</CardTitle>
        <div className="space-y-2 text-sm">
          <ProvenanceLine p={prov} />
          {prov?.dataset?.methodology && <p><span className="font-medium">Methodology. </span>{prov.dataset.methodology}</p>}
          {prov?.dataset?.limitations && <p><span className="font-medium">Limitations. </span>{prov.dataset.limitations}</p>}
          <p>CBECS estimates are survey-based and rounded; EIA publishes relative standard errors with each table. <Link className="link" href="/data?dataset=eia-cbecs-2018">Dataset record</Link> · <Link className="link" href="/building-types">Building types</Link></p>
          {prov?.source && <SourceList sources={[prov.source]} />}
        </div>
      </Card>
    </div>
  );
}
