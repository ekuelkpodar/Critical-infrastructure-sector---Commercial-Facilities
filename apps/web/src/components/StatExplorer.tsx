"use client";
import { useMemo } from "react";
import Link from "next/link";
import type { ObservationRow } from "@atlas/types";
import { Badge, Callout, Card, CardTitle, EmptyState, ErrorState, Loading, Select, buttonClass, cx, formatPeriod } from "@atlas/ui";
import { useApi } from "@/lib/client";
import { useUrlState } from "@/lib/urlstate";
import { BarChart, LineChart } from "./charts";
import { ObsTable } from "./tables";

type Metric = { slug: string; name: string; definition: string; unit: string; domain: string; methodology: string | null; limitations: string | null; observations: number; entities: { key: string; label: string }[]; levels: string[]; periods: string[] };
type Obs = { count: number; truncated: boolean; rows: ObservationRow[]; provenance: Record<string, any> };
const MAX_SERIES = 6;
const LIMIT = 5000;
const LEVELS: Record<string, string> = { nation: "United States", state: "States", division: "Census divisions", region: "Census regions" };
const DOMAIN_LABEL: Record<string, string> = { economic: "Economy", employment: "Employment", building: "Buildings (CBECS)", energy: "Energy (CBECS)", construction: "Construction" };
const ATLAS_LEVELS = new Set(["state", "division", "region"]);

/**
 * Explore every ingested indicator. Nation level: series over time for chosen entities. Sub-national levels: one entity and one
 * period compared across areas. Datasets are never mixed in one chart; missing values stay missing.
 */
export function StatExplorer({ domains, defaultMetric, emptyHint }: { domains?: string[]; defaultMetric?: string; emptyHint?: string }) {
  const [s, set] = useUrlState({ metric: "", level: "", entity: "", period: "", dataset: "", series: "" });
  const metrics = useApi<{ metrics: Metric[] }>("/metrics");
  const inScope = (m: Metric) => !domains || domains.includes(m.domain);
  const avail = useMemo(() => (metrics.data?.metrics ?? []).filter((m) => inScope(m) && m.observations > 0), [metrics.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const unavailable = useMemo(() => (metrics.data?.metrics ?? []).filter((m) => inScope(m) && m.observations === 0), [metrics.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const metric = avail.find((m) => m.slug === s.metric) ?? avail.find((m) => m.slug === defaultMetric) ?? avail[0];
  const levels = metric ? ["nation", "state", "division", "region"].filter((l) => metric.levels.includes(l)) : [];
  const level = levels.includes(s.level) ? s.level : levels[0] ?? "nation";
  const national = level === "nation";
  const entity = metric ? (metric.entities.find((e) => e.key === s.entity) ?? metric.entities[0]) : undefined;
  const period = metric ? (metric.periods.includes(s.period) ? s.period : metric.periods[metric.periods.length - 1]) : "";
  const query = metric ? (national ? `metric=${metric.slug}&level=nation` : `metric=${metric.slug}&level=${level}&entity=${encodeURIComponent(entity?.key ?? "")}&period=${period}`) : null;
  const obs = useApi<Obs>(query ? `/observations?${query}&limit=${LIMIT}` : null);

  const datasets = useMemo(() => Array.from(new Set((obs.data?.rows ?? []).map((r) => r.dataset))), [obs.data]);
  const dataset = datasets.includes(s.dataset) ? s.dataset : datasets.slice().sort((a, b) => count(obs.data!.rows, b) - count(obs.data!.rows, a))[0];
  const rows = useMemo(() => (obs.data?.rows ?? []).filter((r) => r.dataset === dataset), [obs.data, dataset]);
  const entities = useMemo(() => { const m = new Map<string, string>(); for (const r of rows) m.set(r.entity_key, r.entity_label ?? r.entity_key); return [...m.entries()]; }, [rows]);
  const chosen = s.series ? s.series.split(",").filter((k) => entities.some(([e]) => e === k)) : [];
  const active = chosen.length ? chosen : entities.slice(0, Math.min(4, entities.length)).map(([k]) => k);
  const shown = national ? rows.filter((r) => active.includes(r.entity_key)) : rows;
  const periods = Array.from(new Set(shown.map((r) => r.period))).sort();
  const prov = dataset ? obs.data?.provenance[dataset] : null;
  const toggle = (k: string) => { const next = active.includes(k) ? active.filter((x) => x !== k) : [...active, k].slice(-MAX_SERIES); set({ series: next.join(",") }); };

  if (metrics.loading) return <Loading label="Loading indicators" />;
  if (metrics.error) return <ErrorState message={metrics.error} onRetry={metrics.reload} />;
  if (!metric) return <EmptyState title="No statistics are loaded">{emptyHint ?? "Load a dataset with the ingestion commands described in Data and Methodology."}</EmptyState>;
  const src = prov ? `${prov.source.publisher ?? prov.source.name}, ${prov.dataset.name} (retrieved ${prov.version.retrieved_at})` : undefined;
  // An entity's colour slot is fixed by its position in the full entity list, so toggling a series never repaints the others.
  const slotOf = (k: string) => entities.findIndex(([e]) => e === k) % 8;
  const labelOf = (k: string) => entities.find(([e]) => e === k)?.[1] ?? k;
  const csv = `/api/v1/observations?${query}${dataset ? `&dataset=${dataset}` : ""}&format=csv&limit=${LIMIT}`;
  const domainsShown = Array.from(new Set(avail.map((m) => m.domain)));
  const atlasHref = ATLAS_LEVELS.has(level) || metric.levels.some((l) => ATLAS_LEVELS.has(l))
    ? `/atlas?metric=${metric.slug}${entity ? `&entity=${encodeURIComponent(entity.key)}` : ""}${ATLAS_LEVELS.has(level) ? `&level=${level}&period=${period}` : ""}` : null;
  const areaRows = national ? [] : [...rows].sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));

  return (
    <div className="space-y-5">
      <Card className="no-print">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted sm:col-span-2">Indicator
            <select className="w-full rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm font-normal text-fg" value={metric.slug} onChange={(e) => set({ metric: e.target.value, level: "", entity: "", period: "", dataset: "", series: "" })}>
              {domainsShown.map((dm) => <optgroup key={dm} label={DOMAIN_LABEL[dm] ?? dm}>{avail.filter((m) => m.domain === dm).map((m) => <option key={m.slug} value={m.slug}>{m.name} ({m.unit})</option>)}</optgroup>)}
            </select>
          </label>
          <Select label="Geography" value={level} onChange={(v) => set({ level: v, series: "" })} options={levels.map((l) => ({ value: l, label: LEVELS[l] ?? l }))} />
          {!national && <Select label="Period" value={period} onChange={(v) => set({ period: v })} options={[...metric.periods].reverse().map((p) => ({ value: p, label: formatPeriod(p) }))} />}
          {!national && metric.entities.length > 1 && <Select className="sm:col-span-2" label="Industry, activity or category" value={entity?.key ?? ""} onChange={(v) => set({ entity: v })} options={metric.entities.map((e) => ({ value: e.key, label: e.key.startsWith("naics:") ? `${e.key.slice(6)} ${e.label}` : e.label }))} />}
          {datasets.length > 1 && <Select label="Dataset (never mixed)" value={dataset} onChange={(v) => set({ dataset: v, series: "" })} options={datasets.map((d) => ({ value: d, label: obs.data?.provenance[d]?.dataset.name ?? d }))} />}
        </div>
        <p className="mt-3 text-sm text-muted"><span className="font-medium text-fg">{metric.name}.</span> {metric.definition}</p>
        {national && entities.length > 1 && (
          <div role="group" aria-label="Series" className="mt-3 flex max-h-40 flex-wrap items-center gap-1.5 overflow-y-auto">
            <span className="mr-1 text-xs font-medium text-muted">Series (up to {MAX_SERIES})</span>
            {entities.map(([k, label]) => <button key={k} type="button" aria-pressed={active.includes(k)} onClick={() => toggle(k)} className={cx("rounded-full border px-2.5 py-1 text-xs font-medium", active.includes(k) ? "border-transparent bg-accent text-accent-fg" : "border-line bg-surface text-muted hover:text-fg")}>{k.startsWith("naics:") ? `${k.slice(6)} ` : ""}{label}</button>)}
          </div>
        )}
        {national && entities.some(([k]) => k.startsWith("naics:")) && <p className="mt-2 text-xs text-muted">NAICS codes are nested (a parent includes its children); compare series, do not add them.</p>}
      </Card>

      <Card>
        <CardTitle sub={national ? `United States · ${periods[0] ? formatPeriod(periods[0]) : ""}${periods.length > 1 ? ` to ${formatPeriod(periods[periods.length - 1])}` : ""} · ${metric.unit}` : `${LEVELS[level]} · ${entity?.label ?? ""} · ${formatPeriod(period)} · ${metric.unit}`}
          action={<><a className={buttonClass("secondary", "sm")} href={csv} download>Download CSV</a>{atlasHref && <Link className={buttonClass("secondary", "sm")} href={atlasHref}>Open in the Atlas</Link>}</>}>{metric.name}</CardTitle>
        {obs.loading && !obs.data ? <Loading rows={2} /> : obs.error ? <ErrorState message={obs.error} onRetry={obs.reload} /> : shown.length === 0 ? <p className="py-8 text-center text-sm text-muted">No observations for this selection.</p>
          : national ? (periods.length > 3
            ? <LineChart title={`${metric.name}, United States`} unit={metric.unit} source={src} zeroBased={metric.unit !== "ratio"} series={active.map((k) => ({ name: labelOf(k), slot: slotOf(k), data: shown.filter((r) => r.entity_key === k).map((r) => [r.period, r.value] as [string, number | null]) }))} />
            : <BarChart title={`${metric.name}, United States`} unit={metric.unit} source={src} horizontal={active.length > 4} categories={active.map(labelOf)}
                series={periods.map((p, i) => ({ name: formatPeriod(p), slot: i, data: active.map((k) => shown.find((r) => r.entity_key === k && r.period === p)?.value ?? null) }))} />)
          : <BarChart horizontal title={`${metric.name}, ${entity?.label ?? ""}, by ${level}, ${period}`} unit={metric.unit} source={src} categories={areaRows.map((r) => r.region_name)} series={[{ name: `${metric.name} (${formatPeriod(period)})`, data: areaRows.map((r) => r.value) }]} />}
        {!national && areaRows.some((r) => r.value === null) && <p className="mt-2 text-xs text-caution">No bar for {areaRows.filter((r) => r.value === null).length} areas: withheld or not available, not zero.</p>}
        {obs.data?.truncated && <p className="mt-2 text-xs text-caution">Showing the first {LIMIT.toLocaleString()} observations; narrow the selection or download the CSV.</p>}
      </Card>

      {prov && (
        <Card>
          <CardTitle>Source, methodology and limitations</CardTitle>
          <div className="grid gap-4 text-sm md:grid-cols-2">
            <div className="space-y-2">
              <p><span className="font-medium">Source. </span>{prov.source.url ? <a className="link" href={prov.source.url} target="_blank" rel="noreferrer noopener">{prov.source.name}</a> : prov.source.name} — {prov.source.publisher}</p>
              <p><span className="font-medium">Dataset. </span>{prov.dataset.name}, version {prov.version.label}. Retrieved {prov.version.retrieved_at}; last verified {prov.version.last_verified ?? "not yet verified"}. <Link className="link" href={`/data?dataset=${prov.dataset.slug}`}>Dataset record</Link></p>
              {prov.dataset.coverage && <p><span className="font-medium">Coverage. </span>{prov.dataset.coverage}</p>}
              <p className="flex flex-wrap gap-1.5"><Badge>{prov.dataset.update_frequency ?? "Irregular"} updates</Badge>{prov.source.license && <Badge>{prov.source.license}</Badge>}</p>
            </div>
            <div className="space-y-2">
              {(prov.dataset.methodology || metric.methodology) && <p><span className="font-medium">Methodology. </span>{prov.dataset.methodology ?? metric.methodology}</p>}
              <p><span className="font-medium">Limitations. </span>{[metric.limitations, prov.dataset.limitations].filter(Boolean).join(" ") || "None recorded."}</p>
            </div>
          </div>
        </Card>
      )}

      <Card>
        <CardTitle sub="Each observation keeps its own period, area and source flag. Missing values are labelled, never shown as zero.">Observations</CardTitle>
        <ObsTable caption={`${metric.name} observations`} labelHeader={national ? "Series" : "Area"} rows={(national ? [...shown].reverse() : areaRows).map((r) => ({ label: national ? (r.entity_label ?? r.entity_key) : r.region_name, period: r.period, value: r.value, unit: r.unit, suppression_status: r.suppression_status, quality_flag: r.quality_flag }))} />
      </Card>

      {unavailable.length > 0 && <Callout tone="caution" title="Defined but not loaded">{unavailable.map((m) => m.name).join("; ")}. These indicators are in the data dictionary but have no verified observations in this database, so nothing is shown for them. See <Link className="link" href="/data">Data and Methodology</Link> for why.</Callout>}
    </div>
  );
}
const count = (rows: ObservationRow[], d: string) => rows.filter((r) => r.dataset === d).length;
