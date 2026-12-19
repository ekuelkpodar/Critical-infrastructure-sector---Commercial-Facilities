"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Copy, Plus, Trash2 } from "lucide-react";
import type { SimulationParam, SimulationResult } from "@atlas/types";
import { Badge, Button, Callout, Card, CardTitle, ErrorState, Loading, SyntheticBadge, cx, humanize, inputClass } from "@atlas/ui";
import { downloadBlob, toCsv } from "@atlas/visualizations";
import { LineChart } from "@/components/charts";
import { Tornado } from "@/components/tools/Tornado";
import { apiSend, useApi } from "@/lib/client";
import { useUrlState } from "@/lib/urlstate";

type Details = { method?: string; how_it_works?: string; assumptions?: string[]; outputs?: string[]; interpretation?: string; safeguards?: string[]; limitations?: string };
type Model = { slug: string; name: string; category: string; summary: string; details: Details; parameters: SimulationParam[] };
type ModelList = { models: Model[]; notice: string; methods_available: string[]; methods_planned: string[] };
type Sens = { base_result: number; method?: string; rows: { parameter: string; title: string; low_setting: number; high_setting: number; low_result: number; high_result: number }[] };
type CompareScenario = { name: string; params: Record<string, number>; headline: SimulationResult["headline"]; summary: Record<string, unknown>; time: number[]; series: SimulationResult["series"] };
type Compare = { model: string; seed: number; scenarios: CompareScenario[]; method: string; notice: string };
type Scenario = { id: number; name: string; params: Record<string, number> };
type Related = { key: string; label: string; type: string; route: string | null };

const SOURCE = "Synthetic model output on a fictional system, Commercial Facilities Intelligence Atlas";
const FICTIONAL = "Fictional system - not a prediction for any real facility or market.";
const MAX_SCENARIOS = 4;

const fmtNum = (v: unknown) => typeof v === "number" ? (Math.abs(v) >= 100 ? v.toLocaleString(undefined, { maximumFractionDigits: 0 }) : v.toLocaleString(undefined, { maximumFractionDigits: 3 })) : v === null || v === undefined ? "—" : String(v);
const tidyTime = (t: number) => Number.isInteger(t) ? t : Number(t.toFixed(3));
const clamp = (p: SimulationParam, v: number) => Math.min(p.max, Math.max(p.min, p.type === "integer" ? Math.round(v) : v));
const centre = (b: SimulationResult["series"][string]) => b.p50 ?? b.mean;

export function SimulationLab() {
  const [u, setU] = useUrlState({ model: "supply-chain-resilience", seed: "42", p: "" });
  const list = useApi<ModelList>("/simulations");
  const model = list.data?.models.find((m) => m.slug === u.model) ?? list.data?.models[0];
  const content = useApi<{ related?: Related[]; sources?: { slug: string; name: string }[] }>(model ? `/content/simulation_models/${model.slug}` : null);
  const fromUrl = useMemo(() => { const o: Record<string, number> = {}; for (const kv of u.p.split(",")) { const [k, v] = kv.split(":"); if (k && v !== undefined && v !== "" && !Number.isNaN(Number(v))) o[k] = Number(v); } return o; }, [u.p]);
  const [params, setParams] = useState<Record<string, number>>({});
  const [seed, setSeed] = useState(Number(u.seed) || 42);
  const [result, setResult] = useState<(SimulationResult & { method?: string }) | null>(null);
  const [sens, setSens] = useState<Sens | null>(null);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [nextId, setNextId] = useState(1);
  const [compare, setCompare] = useState<Compare | null>(null);
  const [busy, setBusy] = useState<"run" | "sens" | "compare" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reset when the model changes; parameters start from the defaults overlaid with any (clamped) values in the URL.
  useEffect(() => {
    if (!model) return;
    const init: Record<string, number> = {};
    for (const p of model.parameters) init[p.name] = fromUrl[p.name] !== undefined ? clamp(p, fromUrl[p.name]) : p.default;
    setParams(init); setResult(null); setSens(null); setScenarios([]); setCompare(null); setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model?.slug]);

  if (list.loading) return <Loading label="Loading models" />;
  if (list.error || !model || !list.data) return <ErrorState message={list.error ?? "No simulation models are available"} onRetry={list.reload} />;
  const data = list.data;
  const m = model;

  const changed = m.parameters.filter((p) => params[p.name] !== undefined && params[p.name] !== p.default);
  const syncUrl = () => setU({ model: m.slug, seed: String(seed), p: changed.map((p) => `${p.name}:${params[p.name]}`).join(",") });

  async function run() {
    setBusy("run"); setError(null); setSens(null);
    try { setResult(await apiSend<SimulationResult & { method?: string }>("POST", `/simulations/${m.slug}/run`, { params, seed })); syncUrl(); }
    catch (e: any) { setError(e.message); } finally { setBusy(null); }
  }
  async function runSensitivity() {
    setBusy("sens"); setError(null);
    try { setSens(await apiSend<Sens>("POST", `/simulations/${m.slug}/sensitivity`, { params, seed })); } catch (e: any) { setError(e.message); } finally { setBusy(null); }
  }
  async function runCompare() {
    setBusy("compare"); setError(null);
    try { setCompare(await apiSend<Compare>("POST", `/simulations/${m.slug}/compare`, { scenarios: scenarios.map((s) => ({ name: s.name.trim() || `Scenario ${s.id}`, params: s.params })), seed })); }
    catch (e: any) { setError(e.message); } finally { setBusy(null); }
  }
  function reset() {
    const init: Record<string, number> = {};
    for (const p of m.parameters) init[p.name] = p.default;
    setParams(init); setSeed(42); setResult(null); setSens(null); setU({ model: m.slug, seed: "42", p: "" });
  }
  function addScenario() {
    if (scenarios.length >= MAX_SCENARIOS) return;
    setScenarios((s) => [...s, { id: nextId, name: s.length === 0 ? "Baseline" : `Scenario ${String.fromCharCode(65 + s.length)}`, params: { ...params } }]);
    setNextId((n) => n + 1); setCompare(null);
  }
  const editScenario = (id: number, patch: Partial<Scenario>) => { setScenarios((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x))); setCompare(null); };
  function exportResult(kind: "json" | "csv") {
    if (!result) return;
    if (kind === "json") return downloadBlob(`${result.model}-seed${result.seed}.json`, new Blob([JSON.stringify(result, null, 2)], { type: "application/json" }));
    const names = Object.keys(result.series);
    const cols = [result.time_label ?? "time", ...names.flatMap((n) => Object.keys(result.series[n]).map((b) => `${n}_${b}`))];
    const rows = result.time.map((t, i) => [t, ...names.flatMap((n) => Object.values(result.series[n]).map((arr) => (arr as number[] | undefined)?.[i] ?? null))]);
    downloadBlob(`${result.model}-seed${result.seed}.csv`, new Blob([`# SYNTHETIC DATA - ${result.notice}\n` + toCsv(cols, rows)], { type: "text/csv" }));
  }

  const xName = result?.time_label ?? "Time";
  const d = m.details;
  const related = (content.data?.related ?? []).filter((r) => r.route && !r.route.startsWith("/simulation"));
  const uniqueRelated = Array.from(new Map(related.map((r) => [r.route, r])).values()).slice(0, 8);

  return (
    <div className="space-y-5">
      <Callout tone="synthetic" title={FICTIONAL}>{data.notice}</Callout>

      <nav aria-label="Simulation models" className="no-print">
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {data.models.map((x) => (
            <li key={x.slug}><button type="button" aria-pressed={x.slug === m.slug} onClick={() => setU({ model: x.slug, p: "", seed: "42" })}
              className={cx("h-full w-full rounded-lg border px-3 py-2 text-left text-sm", x.slug === m.slug ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-accent")}>
              <span className="block font-semibold">{x.name}</span><span className="block text-xs text-muted">{x.category}</span></button></li>
          ))}
        </ul>
      </nav>

      <div className="grid gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card>
            <div className="flex flex-wrap items-center gap-1.5"><SyntheticBadge label="Fictional system" /><Badge>{m.category}</Badge></div>
            <h2 className="mt-2 text-base font-semibold">{m.name}</h2>
            <p className="mt-1 text-sm text-muted">{m.summary}</p>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium text-accent">How the model works</summary>
              <div className="mt-2 space-y-3 text-muted">
                {d.method && <p><span className="font-medium text-fg">Method. </span>{d.method}</p>}
                {d.how_it_works && <p>{d.how_it_works}</p>}
                {d.assumptions?.length ? <div><h3 className="font-medium text-fg">Assumptions</h3><ul className="mt-1 list-disc space-y-0.5 pl-5">{d.assumptions.map((a) => <li key={a}>{a}</li>)}</ul></div> : null}
                {d.outputs?.length ? <div><h3 className="font-medium text-fg">Outputs</h3><ul className="mt-1 list-disc space-y-0.5 pl-5">{d.outputs.map((a) => <li key={a}>{a}</li>)}</ul></div> : null}
                {d.interpretation && <p><span className="font-medium text-fg">How to read it. </span>{d.interpretation}</p>}
                {d.safeguards?.length ? <div><h3 className="font-medium text-fg">Safeguards</h3><ul className="mt-1 list-disc space-y-0.5 pl-5">{d.safeguards.map((a) => <li key={a}>{a}</li>)}</ul></div> : null}
                {d.limitations && <p><span className="font-medium text-fg">Limitations. </span>{d.limitations}</p>}
              </div>
            </details>
            {uniqueRelated.length > 0 && (
              <div className="mt-3"><h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Related in the Atlas</h3>
                <ul className="mt-1 flex flex-wrap gap-1.5">{uniqueRelated.map((r) => <li key={r.route}><Link href={r.route!} className="inline-block rounded-full border border-line px-2.5 py-0.5 text-xs hover:border-accent">{r.label}</Link></li>)}</ul></div>
            )}
          </Card>

          <Card>
            <form onSubmit={(e) => { e.preventDefault(); run(); }}>
              <h2 className="text-base font-semibold">Assumptions</h2>
              <p className="mt-0.5 text-xs text-muted">Each value is bounded by the model. <span className="font-medium text-positive">Green labels</span> are defensive or managerial levers; only these are varied in the sensitivity analysis.</p>
              <div className="mt-3 space-y-3">
                {m.parameters.map((p) => <ParamInput key={p.name} p={p} value={params[p.name] ?? p.default} onChange={(v) => setParams((s) => ({ ...s, [p.name]: v }))} idPrefix="p" />)}
                <div>
                  <label htmlFor="sim-seed" className="block text-sm font-medium">Random seed</label>
                  <input id="sim-seed" type="number" min={0} max={2147483647} step={1} className={cx(inputClass, "mt-1")} value={seed} aria-describedby="sim-seed-help"
                    onChange={(e) => setSeed(Math.max(0, Math.min(2147483647, Math.floor(Number(e.target.value) || 0))))} />
                  <p id="sim-seed-help" className="mt-1 text-xs text-muted">The same seed and assumptions always give the same result.</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button type="submit" variant="primary" disabled={busy !== null}>{busy === "run" ? "Running…" : "Run simulation"}</Button>
                <Button onClick={runSensitivity} disabled={busy !== null || !m.parameters.some((p) => p.lever)}>{busy === "sens" ? "Analysing…" : "Sensitivity analysis"}</Button>
                <Button onClick={addScenario} disabled={scenarios.length >= MAX_SCENARIOS}><Plus size={14} aria-hidden />Copy into a scenario</Button>
                <Button variant="ghost" onClick={reset} disabled={busy !== null}>Reset to defaults</Button>
              </div>
              {scenarios.length >= MAX_SCENARIOS && <p className="mt-2 text-xs text-muted">Up to {MAX_SCENARIOS} scenarios can be compared. Remove one to add another.</p>}
            </form>
          </Card>
        </div>

        <div className="min-w-0 space-y-5" aria-live="polite">
          {error && <ErrorState message={error} />}
          {!result && !error && <Card><p className="py-12 text-center text-sm text-muted">{busy === "run" ? "Running the model…" : "Set the assumptions and select “Run simulation” to see results."}</p></Card>}
          {result && (
            <>
              <Card>
                <CardTitle sub={`${result.method ?? m.category} · ${result.units} · seed ${result.seed}`} action={<><Button size="sm" onClick={() => exportResult("csv")}>CSV</Button><Button size="sm" onClick={() => exportResult("json")}>JSON</Button></>}>Result <SyntheticBadge /></CardTitle>
                <p className="text-sm text-muted">{result.headline.label}</p>
                <p className="num text-3xl font-semibold">{fmtNum(result.headline.value)}<span className="ml-1 text-base font-normal text-muted">{result.headline.unit}</span></p>
                <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  {Object.entries(result.summary).map(([k, v]) => (
                    <div key={k} className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1"><dt className="text-muted">{humanize(k)}</dt>
                      <dd className="num text-right font-medium">{v && typeof v === "object" ? <>{fmtNum((v as any).mean)} <span className="text-xs font-normal text-muted">(5th–95th: {fmtNum((v as any).p5)}–{fmtNum((v as any).p95)})</span></> : fmtNum(v)}</dd></div>
                  ))}
                </dl>
                <p className="mt-3 text-xs font-medium text-synthetic">{FICTIONAL}</p>
              </Card>
              <div className="grid gap-5 2xl:grid-cols-2">
                {Object.entries(result.series).map(([name, band]) => {
                  const hasBand = !!(band.p5 && band.p95);
                  return (
                    <Card key={name}>
                      <CardTitle sub={hasBand ? "Line: median of all runs. Shaded band: 5th to 95th percentile of runs." : "Deterministic run: a single path, no uncertainty band."}>{humanize(name)}</CardTitle>
                      <LineChart title={`${humanize(name)} - synthetic simulation output`} xName={xName} height={260} source={SOURCE}
                        series={[{ name: hasBand ? "Median" : humanize(name), slot: 0, data: result.time.map((t, i) => [tidyTime(t), centre(band)[i] ?? null] as [number, number | null]), band: hasBand ? { low: band.p5!, high: band.p95! } : undefined }]} />
                    </Card>
                  );
                })}
              </div>
              {result.network && <NetworkSketch net={result.network} />}
            </>
          )}
          {sens && (
            <Card>
              <CardTitle sub={`${sens.method ?? "Each defensive lever is moved down and up while the others stay at your settings."} Headline measure at your settings: ${fmtNum(sens.base_result)}.`}>Which defensive levers matter most <SyntheticBadge /></CardTitle>
              <Tornado title="One-at-a-time sensitivity of the headline measure" source={SOURCE} base={sens.base_result} format={(v) => fmtNum(Number(v.toPrecision(4)))}
                lowName="Lever lowered" highName="Lever raised"
                rows={sens.rows.map((r) => ({ label: r.title, low: r.low_result, high: r.high_result, lowNote: `set to ${fmtNum(r.low_setting)}`, highNote: `set to ${fmtNum(r.high_setting)}` }))} />
              <p className="mt-2 text-xs text-muted">Sensitivity is explored only for defensive and managerial choices. The model never searches for the most damaging disruption. The base value can differ slightly from the main run because the analysis may use fewer runs per setting.</p>
            </Card>
          )}
        </div>
      </div>

      <ScenarioPanel model={m} scenarios={scenarios} compare={compare} busy={busy} seed={seed} onAdd={addScenario} onEdit={editScenario}
        onRemove={(id) => { setScenarios((s) => s.filter((x) => x.id !== id)); setCompare(null); }}
        onLoad={(s) => setParams({ ...s.params })} onCompare={runCompare} />

      <Card>
        <h2 className="text-base font-semibold">Methods</h2>
        <p className="mt-1 text-sm text-muted">Available now: {data.methods_available.join(", ")}.</p>
        {data.methods_planned.length > 0 && <p className="mt-1 text-sm text-muted"><Badge>Planned</Badge> Not yet implemented: {data.methods_planned.join(", ")}.</p>}
      </Card>
    </div>
  );
}

function ParamInput({ p, value, onChange, idPrefix, compact }: { p: SimulationParam; value: number; onChange: (v: number) => void; idPrefix: string; compact?: boolean }) {
  const id = `${idPrefix}-${p.name}`;
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = (raw: string) => { const n = Number(raw); if (raw.trim() !== "" && Number.isFinite(n)) onChange(clamp(p, n)); else setText(String(value)); };
  return (
    <div>
      <label htmlFor={id} className={cx("block text-sm", p.lever ? "font-medium text-positive" : "font-medium")}>{p.title}{p.lever && <span className="sr-only"> (defensive lever)</span>}</label>
      <div className="mt-1 flex items-center gap-2">
        {!compact && <input type="range" aria-label={`${p.title} slider`} className="min-w-0 flex-1 accent-[var(--accent)]" min={p.min} max={p.max} step={p.step} value={value} onChange={(e) => onChange(clamp(p, Number(e.target.value)))} />}
        <div className={compact ? "w-full" : "w-28 shrink-0"}><input id={id} type="number" inputMode="decimal" min={p.min} max={p.max} step={p.step} className={cx(inputClass, "num")} value={text}
          onChange={(e) => setText(e.target.value)} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") commit((e.target as HTMLInputElement).value); }} /></div>
      </div>
      <p className="mt-0.5 text-xs text-muted">Range {fmtNum(p.min)} to {fmtNum(p.max)} · default {fmtNum(p.default)}</p>
    </div>
  );
}

function ScenarioPanel({ model, scenarios, compare, busy, seed, onAdd, onEdit, onRemove, onLoad, onCompare }: {
  model: Model; scenarios: Scenario[]; compare: Compare | null; busy: string | null; seed: number;
  onAdd: () => void; onEdit: (id: number, patch: Partial<Scenario>) => void; onRemove: (id: number) => void; onLoad: (s: Scenario) => void; onCompare: () => void;
}) {
  const seriesNames = compare ? Object.keys(compare.scenarios[0]?.series ?? {}) : [];
  const [seriesName, setSeriesName] = useState<string>("");
  const [bands, setBands] = useState(false);
  const shown = seriesNames.includes(seriesName) ? seriesName : seriesNames[0];
  const base = compare?.scenarios[0];
  const headlineKeys = base ? Object.keys(base.summary).filter((k) => typeof base.summary[k] === "number" || (base.summary[k] && typeof base.summary[k] === "object")).slice(0, 4) : [];
  const summaryVal = (v: unknown) => (v && typeof v === "object" ? (v as any).mean : v) as number | string | null | undefined;

  return (
    <Card>
      <CardTitle sub={<>Copy the current assumptions into up to {MAX_SCENARIOS} named scenarios, edit them, then compare them side by side. All scenarios use the same seed ({seed}), so they share <strong>common random numbers</strong>: every scenario faces the same simulated demand, disruptions and failures, and the differences you see come from your parameter changes rather than from chance.</>}
        action={<Button size="sm" onClick={onAdd} disabled={scenarios.length >= MAX_SCENARIOS}><Copy size={14} aria-hidden />Copy current settings</Button>}>Scenario comparison <SyntheticBadge /></CardTitle>
      {scenarios.length === 0 ? <p className="text-sm text-muted">No scenarios yet. Set the assumptions above and choose “Copy into a scenario”. Add at least two to compare.</p> : (
        <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-4">
          {scenarios.map((s, i) => {
            const diff = model.parameters.filter((p) => scenarios[0] && i > 0 && s.params[p.name] !== scenarios[0].params[p.name]);
            return (
              <li key={s.id} className="rounded-lg border border-line p-3">
                <label htmlFor={`sc-name-${s.id}`} className="sr-only">Scenario name</label>
                <div className="flex items-center gap-2">
                  <input id={`sc-name-${s.id}`} className={cx(inputClass, "font-medium")} maxLength={40} value={s.name} onChange={(e) => onEdit(s.id, { name: e.target.value })} />
                  <button type="button" className="rounded p-1.5 text-muted hover:bg-surface-2 hover:text-danger" aria-label={`Remove ${s.name}`} onClick={() => onRemove(s.id)}><Trash2 size={15} aria-hidden /></button>
                </div>
                <p className="mt-1 text-xs text-muted">{i === 0 ? "Reference scenario" : diff.length ? `Differs from ${scenarios[0].name} in: ${diff.map((p) => p.title).join("; ")}` : `Same settings as ${scenarios[0].name}`}</p>
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer font-medium text-accent">Edit parameters</summary>
                  <div className="mt-2 space-y-2">{model.parameters.map((p) => <ParamInput key={p.name} compact p={p} idPrefix={`sc${s.id}`} value={s.params[p.name] ?? p.default} onChange={(v) => onEdit(s.id, { params: { ...s.params, [p.name]: v } })} />)}</div>
                </details>
                <Button size="sm" className="mt-2" onClick={() => onLoad(s)}>Load into the controls</Button>
              </li>
            );
          })}
        </ul>
      )}
      {scenarios.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="primary" onClick={onCompare} disabled={busy !== null || scenarios.length < 2}>{busy === "compare" ? "Comparing…" : `Compare ${scenarios.length} scenarios`}</Button>
          {scenarios.length < 2 && <span className="text-xs text-muted">Add one more scenario to compare.</span>}
        </div>
      )}
      {compare && base && (
        <div className="mt-5 space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="mb-1 text-left text-xs text-muted">{compare.method}</caption>
              <thead className="text-left text-xs text-muted"><tr>
                <th scope="col" className="py-1.5 pr-3">Scenario</th><th scope="col" className="py-1.5 pr-3 text-right">{base.headline.label} ({base.headline.unit})</th><th scope="col" className="py-1.5 pr-3 text-right">Difference from {base.name}</th>
                {headlineKeys.map((k) => <th key={k} scope="col" className="py-1.5 pr-3 text-right">{humanize(k)}</th>)}
              </tr></thead>
              <tbody>{compare.scenarios.map((s, i) => {
                const dv = s.headline.value !== null && base.headline.value !== null ? s.headline.value - base.headline.value : null;
                return (
                  <tr key={`${s.name}-${i}`} className="border-t border-line">
                    <th scope="row" className="py-1.5 pr-3 text-left font-medium">{s.name}</th>
                    <td className="num py-1.5 pr-3 text-right">{fmtNum(s.headline.value)}</td>
                    <td className="num py-1.5 pr-3 text-right">{i === 0 ? "reference" : dv === null ? "—" : `${dv >= 0 ? "+" : ""}${fmtNum(Number(dv.toFixed(3)))}`}</td>
                    {headlineKeys.map((k) => <td key={k} className="num py-1.5 pr-3 text-right">{fmtNum(summaryVal(s.summary[k]))}</td>)}
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
          {shown && (
            <div>
              <div className="no-print mb-2 flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm"><span>Series</span>
                  <select className="rounded-md border border-line bg-surface px-2 py-1 text-sm" value={shown} onChange={(e) => setSeriesName(e.target.value)}>{seriesNames.map((n) => <option key={n} value={n}>{humanize(n)}</option>)}</select></label>
                {base.series[shown]?.p5 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={bands} onChange={(e) => setBands(e.target.checked)} />Show 5th–95th percentile bands</label>}
              </div>
              <LineChart title={`${humanize(shown)} by scenario - synthetic simulation output`} height={320} source={SOURCE} xName={undefined}
                series={compare.scenarios.map((s, i) => {
                  const b = s.series[shown];
                  return { name: s.name, slot: i, dashed: i > 0 && i % 2 === 0, data: s.time.map((t, k) => [tidyTime(t), b ? centre(b)[k] ?? null : null] as [number, number | null]),
                    band: bands && b?.p5 && b?.p95 ? { low: b.p5, high: b.p95 } : undefined };
                })} />
              <p className="mt-1 text-xs text-muted">Lines show the median (or the single deterministic path) for each scenario. {FICTIONAL}</p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function NetworkSketch({ net }: { net: NonNullable<SimulationResult["network"]> }) {
  const layers = Array.from(new Set(net.nodes.map((n) => n.layer))).sort((a, b) => a - b);
  const layerName = (l: number) => { const n = net.nodes.find((x) => x.layer === l); const base = n ? n.label.replace(/\s*\d+$/, "") : `Tier ${l + 1}`; return base.endsWith("s") ? base : `${base}s`; };
  const pos = new Map<string, [number, number]>();
  for (const l of layers) { const ns = net.nodes.filter((n) => n.layer === l); ns.forEach((n, i) => pos.set(n.id, [70 + layers.indexOf(l) * (460 / Math.max(1, layers.length - 1)), 24 + (i + 0.5) * (212 / ns.length)])); }
  const added = net.edges.filter((e) => e.added).length;
  return (
    <Card>
      <CardTitle sub="One randomly generated fictional dependency network. Solid lines are baseline links; dashed lines are the redundant links added by the redundancy lever.">The fictional network <SyntheticBadge /></CardTitle>
      <svg viewBox="0 0 600 275" role="img" aria-label={`Fictional dependency network with ${net.nodes.length} nodes in ${layers.length} tiers (${layers.map(layerName).join(", ")}) and ${net.edges.length} links, of which ${added} are added redundant links.`} className="w-full">
        {net.edges.map((e, i) => { const a = pos.get(e.source), b = pos.get(e.target); return a && b ? <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={e.added ? "var(--series-3)" : "var(--line)"} strokeWidth={e.added ? 1.6 : 1} strokeDasharray={e.added ? "4 3" : undefined} /> : null; })}
        {net.nodes.map((n) => { const p = pos.get(n.id)!; return <circle key={n.id} cx={p[0]} cy={p[1]} r="5" fill={`var(--series-${(layers.indexOf(n.layer) % 4) + 1})`} stroke="var(--surface)" strokeWidth="1.5"><title>{n.label}</title></circle>; })}
        {layers.map((l, i) => <text key={l} x={70 + i * (460 / Math.max(1, layers.length - 1))} y="266" textAnchor="middle" className="fill-[var(--muted)] text-[11px]">{layerName(l)}</text>)}
      </svg>
    </Card>
  );
}
