"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import type { AtlasRow, Observation } from "@atlas/types";
import { Badge, Button, Callout, Card, CardTitle, DataTable, DefinitionList, EmptyState, ErrorState, Loading, Select, formatValue, suppressionLabel } from "@atlas/ui";
import { downloadBlob, toCsv } from "@atlas/visualizations";
import { LineChart } from "@/components/charts";
import { AtlasMap, type MapCell, type MapScale } from "@/components/intelligence/AtlasMap";
import { FIPS_BY_ABBREV, ProvenanceLine, STATES, subsectorName } from "@/components/intelligence/shared";
import { type ApiState, useApi } from "@/lib/client";
import { useUrlState } from "@/lib/urlstate";

type Entity = { key: string; label: string };
type Layer = { metric: string; name: string; unit: string; domain: string; definition?: string; limitations?: string | null; periods: string[]; entities: Entity[]; levels?: string[]; base_metric?: string };
type Options = { layers: Layer[]; derived: Layer[]; default: { metric: string; entity: string }; geography: string; normalization: string; planned_layers: string[] };
type Row = AtlasRow & { members?: string[] };
type Data = { metric: any; period: string; level: string; entity: Entity; rows: Row[]; national: Row | null; coverage?: string | null; provenance: any; derived: boolean; diverging: boolean; midpoint?: number | null };

const LEVEL_LABEL: Record<string, string> = { state: "States", division: "Census divisions", region: "Census regions" };
const DOMAINS: [string, string][] = [["employment", "Employment"], ["economic", "Establishments, firms and pay"], ["building", "Buildings (CBECS)"], ["energy", "Energy (CBECS)"]];

export function AtlasExplorer() {
  const [s, set] = useUrlState({ metric: "", entity: "", period: "", level: "", base: "", region: "US" });
  const opts = useApi<Options>("/atlas/options");
  const o = opts.data;
  const derived = useMemo(() => (o?.derived ?? []).map((d) => ({ ...d, levels: ["state"], definition: d.definition ?? `Percentage change between two years, computed by the Atlas from published ${d.base_metric} values. Shown only where both years are disclosed.` })), [o]);
  const all: Layer[] = useMemo(() => [...(o?.layers ?? []), ...derived], [o, derived]);
  const layer = all.find((l) => l.metric === s.metric) ?? all.find((l) => l.metric === o?.default.metric) ?? all[0];
  const isDerived = !!layer?.base_metric;
  const levels = layer?.levels?.length ? layer.levels : ["state"];
  const level = levels.includes(s.level) ? s.level : levels.includes("state") ? "state" : levels[0];
  const entity = layer ? (layer.entities.find((e) => e.key === s.entity) ?? layer.entities.find((e) => e.key === o?.default.entity) ?? layer.entities[0]) : undefined;
  const periods = layer?.periods ?? [];
  const period = periods.includes(s.period) ? s.period : periods[periods.length - 1];
  const base = isDerived ? (periods.includes(s.base) && s.base < period ? s.base : periods.find((p) => p < period)) : undefined;
  const ready = !!layer && !!entity && !!period && (!isDerived || !!base);
  const data = useApi<Data>(ready ? `/atlas/data?metric=${layer!.metric}&entity=${encodeURIComponent(entity!.key)}&period=${period}&level=${level}${isDerived ? `&base_period=${base}` : ""}` : null);
  const region = useApi<any>(s.region ? `/atlas/region/${encodeURIComponent(s.region)}` : null);
  const d = data.data;
  const unit: string = d?.metric?.unit ?? layer?.unit ?? "";

  // Per-state cells. At division or region level every member state carries its group's value, labelled as the group's.
  const { cells, breakValues } = useMemo(() => {
    const cells = new Map<string, MapCell>();
    const vals: number[] = [];
    for (const r of d?.rows ?? []) {
      if (r.value !== null) vals.push(r.value);
      if (d!.level === "state") cells.set(r.code, { value: r.value, status: r.suppression_status, detail: r.detail });
      else for (const a of r.members ?? []) { const f = FIPS_BY_ABBREV[a]; if (f) cells.set(f, { value: r.value, status: r.suppression_status, group: r.name, groupCode: r.code, detail: r.detail }); }
    }
    return { cells, breakValues: vals };
  }, [d]);
  const scale: MapScale = d?.diverging ? { kind: "diverging", midpoint: d.midpoint ?? 0 } : { kind: "sequential" };
  const fmt = (v: number | null) => (v === null ? "—" : unit === "ratio" ? v.toFixed(2) : formatValue(v, unit, { compact: false }));
  const groupOfState = (fips: string) => cells.get(fips)?.groupCode;
  const selectFromMap = (fips: string) => set({ region: level === "state" ? fips : groupOfState(fips) ?? fips });

  if (opts.loading) return <Loading label="Loading map layers" />;
  if (opts.error || !o) return <ErrorState message={opts.error ?? "No layers available"} onRetry={opts.reload} />;
  if (!all.length || !layer) return <EmptyState title="No geographic data is loaded">Load state-level statistics with the ingestion commands described in Data and Methodology.</EmptyState>;

  function exportCsv() {
    if (!d) return;
    downloadBlob(`atlas-${layer!.metric}-${d.level}-${d.period.replace("/", "-")}.csv`, new Blob([toCsv(["code", "name", "level", "members", "value", "unit", "suppression_status", "source_flag", "period", "entity", "source", "dataset_version"],
      d.rows.map((r) => [r.code, r.name, d.level, (r.members ?? []).join(" "), r.value, unit, r.suppression_status, r.quality_flag, d.period, d.entity.label, d.provenance?.source?.name, d.provenance?.version?.label]))], { type: "text/csv" }));
  }
  const selectedForMap = s.region.startsWith("D-") || s.region.startsWith("R-") ? { group: s.region } : { fips: s.region };
  const missing = d ? d.rows.filter((r) => r.value === null) : [];

  return (
    <div className="space-y-5">
      <Card className="no-print">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted lg:col-span-2">Layer
            <select className="w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm font-normal text-fg" value={layer.metric} onChange={(e) => set({ metric: e.target.value, period: "", base: "", level: "", entity: "" })}>
              {DOMAINS.map(([dom, label]) => { const ls = o.layers.filter((l) => l.domain === dom); return ls.length ? <optgroup key={dom} label={label}>{ls.map((l) => <option key={l.metric} value={l.metric}>{l.name}</option>)}</optgroup> : null; })}
              {o.layers.some((l) => !DOMAINS.some(([dm]) => dm === l.domain)) && <optgroup label="Other">{o.layers.filter((l) => !DOMAINS.some(([dm]) => dm === l.domain)).map((l) => <option key={l.metric} value={l.metric}>{l.name}</option>)}</optgroup>}
              {derived.length > 0 && <optgroup label="Change between two years (computed)">{derived.map((l) => <option key={l.metric} value={l.metric}>{l.name}</option>)}</optgroup>}
            </select>
          </label>
          {layer.entities.length > 1 ? <Select label="Industry or activity" value={entity?.key ?? ""} onChange={(v) => set({ entity: v })} options={layer.entities.map((e) => ({ value: e.key, label: e.key.startsWith("naics:") ? `${e.key.slice(6)} ${e.label}` : e.label }))} />
            : <div className="text-xs font-medium text-muted">Industry or activity<p className="mt-1.5 text-sm font-normal text-fg">{entity?.label}</p></div>}
          {levels.length > 1 ? <Select label="Geography" value={level} onChange={(v) => set({ level: v, region: "US" })} options={levels.map((l) => ({ value: l, label: LEVEL_LABEL[l] ?? l }))} />
            : <div className="text-xs font-medium text-muted">Geography<p className="mt-1.5 text-sm font-normal text-fg">{LEVEL_LABEL[level] ?? level} only</p></div>}
          <div className="flex gap-2">
            {isDerived && <Select className="flex-1" label="Base year" value={base ?? ""} onChange={(v) => set({ base: v })} options={periods.filter((p) => p < period).map((p) => ({ value: p, label: p }))} />}
            <Select className="flex-1" label={isDerived ? "Compare year" : "Year"} value={period} onChange={(v) => set({ period: v })} options={(isDerived ? periods.slice(1) : periods).map((p) => ({ value: p, label: p }))} />
          </div>
        </div>
        <p className="mt-3 text-sm text-muted"><span className="font-medium text-fg">{layer.name}.</span> {layer.definition} {layer.limitations}</p>
        {isDerived && <p className="mt-1 text-xs text-muted">A change layer needs a base year: the map shows the percentage change from the base year to the compare year.</p>}
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardTitle sub={d ? `${d.entity.label} · ${LEVEL_LABEL[d.level] ?? d.level} · ${d.period.replace("/", " to ")}${unit ? ` · ${unit}` : ""}` : undefined}
            action={d ? <Button size="sm" onClick={exportCsv}>Download CSV</Button> : undefined}>{d?.metric?.name ?? layer.name}</CardTitle>
          {data.loading && !d ? <Loading rows={3} label="Loading layer" /> : data.error ? <ErrorState message={data.error} onRetry={data.reload} /> : d ? (
            <>
              <AtlasMap cells={cells} breakValues={breakValues} scale={scale} unit={unit} title={`${d.metric?.name ?? layer.name}, ${d.entity.label}, ${d.period}`} selected={selectedForMap} onSelect={selectFromMap} />
              {d.level !== "state" && <Callout title={`Values belong to the ${d.level === "division" ? "Census division" : "Census region"}, not the state`}>Each state is shaded with the value of the {d.level} it belongs to. The source publishes this statistic only for {LEVEL_LABEL[d.level]?.toLowerCase()}; it cannot be split into states.</Callout>}
              {d.diverging && <p className="mt-2 text-xs text-muted">{d.midpoint === 1 ? "Diverging scale centred on 1.0: above 1.0 the industry is more concentrated in the state than in the nation, below 1.0 less." : "Diverging scale centred on zero: growth in one direction, decline in the other."}</p>}
              {d.national && <p className="mt-2 text-sm">United States: <span className="num font-semibold">{fmt(d.national.value)}</span>{unit && unit !== "USD" && unit !== "percent" && unit !== "ratio" ? ` ${unit}` : ""}{d.national.detail && <span className="text-muted"> ({d.national.detail})</span>}</p>}
              {missing.length > 0 && <p className="mt-1 text-xs text-caution">{missing.length} {d.level === "state" ? "states" : "areas"} have no published value ({Array.from(new Set(missing.map((r) => suppressionLabel(r.suppression_status) || "not available"))).join("; ").toLowerCase()}). They are not zero.</p>}
            </>
          ) : null}
          <label className="no-print mt-3 flex max-w-sm flex-col gap-1 text-xs font-medium text-muted">Profile of
            <select className="w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm font-normal text-fg" value={s.region} onChange={(e) => set({ region: e.target.value })}>
              <option value="US">United States</option>
              {d && d.level !== "state" && <optgroup label={LEVEL_LABEL[d.level]}>{d.rows.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</optgroup>}
              <optgroup label="States">{STATES.map(([f, , n]) => <option key={f} value={f}>{n}</option>)}</optgroup>
            </select>
          </label>
        </Card>
        <RegionPanel region={region} onSelect={(code) => set({ region: code })} />
      </div>

      {d && (
        <Card>
          <CardTitle sub="Sortable. Withheld and unavailable values are labelled, never shown as zero.">Values by {d.level === "state" ? "state" : d.level}</CardTitle>
          <DataTable caption={`${d.metric?.name ?? layer.name} by ${d.level}`} rows={d.rows} pageSize={d.level === "state" ? 51 : 15} dense initialSort={{ key: "value", dir: "desc" }} columns={[
            { key: "name", header: d.level === "state" ? "State" : "Area", cell: (r) => <button type="button" className="link text-left" onClick={() => set({ region: r.code })}>{r.name}</button>, value: (r) => r.name },
            ...(d.level !== "state" ? [{ key: "members", header: "Member states", cell: (r: Row) => (r.members ?? []).join(", "), value: (r: Row) => (r.members ?? []).join(" ") }] : []),
            { key: "value", header: d.metric?.name ?? "Value", align: "right" as const, cell: (r: Row) => r.value === null ? <span className="text-muted">{suppressionLabel(r.suppression_status) || "Not available"}</span> : fmt(r.value), value: (r: Row) => r.value },
            { key: "detail", header: "Detail", cell: (r: Row) => r.detail ? <span className="text-xs text-muted">{r.detail}</span> : null, value: (r: Row) => r.detail },
            { key: "quality_flag", header: "Source flag" },
          ]} />
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardTitle>Provenance</CardTitle>
          {d?.provenance ? (
            <div className="space-y-2 text-sm">
              <ProvenanceLine p={d.provenance} />
              <DefinitionList items={[
                ["Definition", d.metric?.definition], ["Period", d.period.replace("/", " to ")], ["Coverage", d.coverage ?? d.provenance.dataset?.coverage],
                ["Methodology", d.provenance.dataset?.methodology], ["Limitations", [d.metric?.limitations, d.provenance.dataset?.limitations].filter(Boolean).join(" ") || null],
                ["Last verified", d.provenance.version?.last_verified ?? "Not yet verified"], ["Computed by the Atlas", d.derived ? "Yes: percentage change between two published values" : null],
              ]} />
              <p><Link className="link" href={`/data?dataset=${d.provenance.dataset?.slug ?? ""}`}>Dataset record in Data and Methodology</Link></p>
            </div>
          ) : <p className="text-sm text-muted">Choose a layer to see its source.</p>}
        </Card>
        <Card>
          <CardTitle>Geography and normalisation</CardTitle>
          <div className="space-y-2 text-sm">
            <p>{o.geography}</p>
            <p>{o.normalization}</p>
            {o.planned_layers.length > 0 && <div><h3 className="text-sm font-semibold">Planned layers</h3><ul className="mt-1 flex flex-wrap gap-1.5">{o.planned_layers.map((p) => <li key={p} className="max-w-full"><Badge tone="caution" className="!whitespace-normal">Planned · {p}</Badge></li>)}</ul><p className="mt-1 text-xs text-muted">Not available yet; nothing is shown for them.</p></div>}
          </div>
        </Card>
      </div>
    </div>
  );
}

function ObsList({ rows, caption }: { rows: Observation[]; caption: string }) {
  const sources = Array.from(new Map(rows.map((o) => [o.dataset.slug, o])).values());
  return (
    <div>
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <tbody>{rows.map((o) => (
          <tr key={o.id} className="border-t border-line align-top">
            <th scope="row" className="py-1 pr-2 text-left font-normal">{o.metric.name}<span className="block text-xs text-muted">{o.entity.label ?? o.entity.key} · {o.period}</span></th>
            <td className="num py-1 text-right">{o.value === null ? <span className="text-muted">{suppressionLabel(o.suppression_status) || "Not available"}</span> : o.unit === "ratio" ? o.value.toFixed(2) : formatValue(o.value, o.unit, { compact: false })}{o.value !== null && o.unit !== "USD" && o.unit !== "ratio" && <span className="block text-xs text-muted">{o.unit}</span>}</td>
          </tr>
        ))}</tbody>
      </table>
      <div className="mt-1 space-y-0.5">{sources.map((o) => <ProvenanceLine key={o.dataset.slug} p={o} />)}</div>
    </div>
  );
}

function HistoryChart({ history, regionName }: { history: any[]; regionName: string }) {
  const [i, setI] = useState(0);
  const h = history[Math.min(i, history.length - 1)];
  return (
    <section>
      <h3 className="mb-1 text-sm font-semibold">Over time</h3>
      {history.length > 1 && <Select label="Series" value={String(i)} onChange={(v) => setI(Number(v))} options={history.map((x, n) => ({ value: String(n), label: `${x.name} · ${x.entity}` }))} />}
      <LineChart height={180} title={`${h.name}, ${h.entity}, ${regionName}`} unit={h.unit === "ratio" ? "" : h.unit} zeroBased={h.unit !== "USD" && h.unit !== "ratio"} series={[{ name: `${h.name} (${h.entity})`, data: h.series.map((p: any) => [p.period, p.value]) }]} />
    </section>
  );
}

function RegionPanel({ region, onSelect }: { region: ApiState<any>; onSelect: (code: string) => void }) {
  const r = region.data;
  return (
    <Card aria-live="polite" className="min-w-0">
      {region.loading && !r ? <Loading rows={3} label="Loading profile" /> : region.error ? <ErrorState message={region.error} onRetry={region.reload} /> : r ? (
        <div className="space-y-4">
          <div>
            <p className="text-xs text-muted">{r.region.level === "nation" ? "Nation" : r.region.level === "state" ? "State" : r.region.level === "division" ? "Census division" : "Census region"}</p>
            <h2 className="text-lg font-semibold">{r.region.name}</h2>
            {r.region.level === "state" && <p className="mt-1 text-xs text-muted">
              {r.region.census_division && <button type="button" className="link" onClick={() => onSelect(`D-${r.region.census_division}`)}>{r.region.census_division} division</button>}
              {r.region.census_region && <> · <button type="button" className="link" onClick={() => onSelect(`R-${r.region.census_region}`)}>{r.region.census_region} region</button></>}</p>}
            {r.region.members?.length > 0 && <p className="mt-1 text-xs text-muted">Member states: {r.region.members.map((a: string, i: number) => <span key={a}>{i > 0 && ", "}<button type="button" className="link" onClick={() => onSelect(FIPS_BY_ABBREV[a])}>{a}</button></span>)}</p>}
            {r.region.code !== "US" && <button type="button" className="link mt-1 text-xs" onClick={() => onSelect("US")}>Back to the United States</button>}
          </div>
          {r.headline.length > 0 && <section><h3 className="text-sm font-semibold">Headline statistics</h3><ObsList rows={r.headline} caption={`Headline statistics, ${r.region.name}`} /></section>}
          {r.history.length > 0 && <HistoryChart key={r.region.code} history={r.history} regionName={r.region.name} />}
          {r.footprints.length > 0 && <section><h3 className="text-sm font-semibold">Subsector footprints</h3><p className="mb-1 text-xs text-muted">Sum of each subsector&rsquo;s primary NAICS codes. One program per table; a dash means a component is withheld.</p>
            {r.footprints.map((f: any) => (
              <table key={`${f.program}-${f.measure}`} className="mb-3 w-full text-sm">
                <caption className="mb-1 text-left text-xs font-medium text-muted">{f.program_label}, {f.measure} ({f.period})</caption>
                <tbody>{f.subsectors.map((x: any) => <tr key={x.subsector} className="border-t border-line"><th scope="row" className="py-1 pr-2 text-left font-normal">{subsectorName(x.subsector)}</th><td className="num py-1 text-right">{x.value === null ? <span className="text-muted" title={x.missing?.length ? `Withheld components: ${x.missing.join(", ")}` : undefined}>—</span> : formatValue(x.value, f.unit, { compact: false })}</td></tr>)}</tbody>
              </table>
            ))}</section>}
          {r.buildings.length > 0 && <section><h3 className="text-sm font-semibold">Commercial buildings (CBECS 2018)</h3><p className="text-xs text-muted">All commercial buildings: the whole stock, not the CISA sector. Activities: <Link className="link" href="/energy">Buildings and Energy</Link>.</p>
            <ObsList rows={r.buildings.filter((o: Observation) => o.entity.key === "cbecs:all-buildings")} caption={`CBECS 2018, ${r.region.name}`} /></section>}
          {r.region.level === "state" && r.region.census_division && <p className="text-xs text-muted">CBECS publishes building statistics only for regions and divisions. <button type="button" className="link" onClick={() => onSelect(`D-${r.region.census_division}`)}>See the {r.region.census_division} division</button>.</p>}
          {!r.headline.length && !r.footprints.length && !r.buildings.length && <p className="text-sm text-muted">No statistics are published for this area in the loaded datasets.</p>}
          <p className="text-xs text-muted">{r.note}</p>
        </div>
      ) : <p className="text-sm text-muted">Select a state on the map or in the list to see its profile.</p>}
    </Card>
  );
}
