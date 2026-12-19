"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Badge, Button, Callout, Card, CardTitle, ErrorState, Loading, cx, inputClass } from "@atlas/ui";
import { Tornado } from "@/components/tools/Tornado";
import { apiSend, useApi } from "@/lib/client";
import { useUrlState } from "@/lib/urlstate";

type Input = { key: string; label: string; unit: string; min: number; max: number; step: number; example: number; help: string };
type Calc = {
  slug: string; name: string; category: string; formula: string; output: { label: string; unit: string }; inputs: Input[];
  cash_flows: boolean; example_cash_flows: number[] | null; worked_example: { inputs: Record<string, number>; cash_flows: number[] | null; value: number; note: string };
  interpretation: string; limitations: string; related: string[];
};
type Result = { value: number | null; unit: string; label: string; warnings: string[]; notice: string;
  sensitivity?: { base: number; percent: number; method: string; rows: { input: string; label: string; low: number | null; high: number | null; low_input: number | null; high_input: number | null }[] } };

const PCTS = ["5", "10", "20"];

/** Display-only formatting by unit. All arithmetic happens in the API. */
export function formatUnit(v: number | null | undefined, unit: string): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  if (unit === "USD") return `${v < 0 ? "−" : ""}$${a.toLocaleString("en-US", { minimumFractionDigits: a < 1000 ? 2 : 0, maximumFractionDigits: a < 1000 ? 2 : 0 })}`;
  if (unit === "%") return `${v.toLocaleString("en-US", { maximumFractionDigits: a < 1 ? 4 : 2 })}%`;
  if (unit === "x") return `${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}×`;
  return `${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ""}`;
}
const unitHint = (u: string) => (u === "USD" ? "US dollars" : u === "%" ? "percent" : u === "x" ? "multiple" : u);

export function Calculators() {
  const [u, setU] = useUrlState({ calc: "noi", pct: "10" });
  const list = useApi<{ calculators: Calc[]; notice: string }>("/calculators");
  const calcs = list.data?.calculators ?? [];
  const calc = calcs.find((c) => c.slug === u.calc) ?? calcs[0];
  const groups = useMemo(() => {
    const g = new Map<string, Calc[]>();
    for (const c of calcs) g.set(c.category, [...(g.get(c.category) ?? []), c]);
    return Array.from(g.entries());
  }, [calcs]);

  if (list.loading) return <Loading label="Loading calculators" />;
  if (list.error || !calc || !list.data) return <ErrorState message={list.error ?? "No calculators are available"} onRetry={list.reload} />;
  const pct = PCTS.includes(u.pct) ? u.pct : "10";

  return (
    <div className="space-y-5">
      <Callout tone="caution" title="Educational calculators">{list.data.notice}</Callout>
      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav aria-label="Calculators" className="no-print">
          <label className="mb-3 block lg:hidden"><span className="text-sm font-medium">Calculator</span>
            <select className={cx(inputClass, "mt-1")} value={calc.slug} onChange={(e) => setU({ calc: e.target.value })}>
              {groups.map(([cat, cs]) => <optgroup key={cat} label={cat}>{cs.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</optgroup>)}
            </select></label>
          <div className="hidden space-y-4 lg:block">
            {groups.map(([cat, cs]) => (
              <div key={cat}>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">{cat}</h2>
                <ul className="mt-1 space-y-0.5">{cs.map((c) => (
                  <li key={c.slug}><button type="button" aria-current={c.slug === calc.slug ? "page" : undefined} onClick={() => setU({ calc: c.slug })}
                    className={cx("w-full rounded-md px-2 py-1.5 text-left text-sm", c.slug === calc.slug ? "bg-accent-soft font-medium text-accent" : "text-fg hover:bg-surface-2")}>{c.name}</button></li>
                ))}</ul>
              </div>
            ))}
          </div>
        </nav>
        <CalculatorView key={calc.slug} calc={calc} all={calcs} pct={pct} onPct={(p) => setU({ pct: p })} />
      </div>
    </div>
  );
}

function CalculatorView({ calc, all, pct, onPct }: { calc: Calc; all: Calc[]; pct: string; onPct: (p: string) => void }) {
  const example = () => Object.fromEntries(calc.inputs.map((i) => [i.key, String(calc.worked_example.inputs[i.key] ?? i.example)]));
  const exampleFlows = () => (calc.worked_example.cash_flows ?? calc.example_cash_flows ?? []).map(String);
  const [values, setValues] = useState<Record<string, string>>(example);
  const [flows, setFlows] = useState<string[]>(exampleFlows);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);

  // Client-side checks only catch empty or non-numeric fields; range and logic validation come from the API.
  const localErrors = useMemo(() => {
    const out: Record<string, string> = {};
    for (const i of calc.inputs) { const v = values[i.key]; if (v === undefined || v.trim() === "" || !Number.isFinite(Number(v))) out[i.key] = "Enter a number."; }
    flows.forEach((f, k) => { if (f.trim() === "" || !Number.isFinite(Number(f))) out[`cf${k}`] = "Enter a number."; });
    return out;
  }, [values, flows, calc.inputs]);
  const valid = Object.keys(localErrors).length === 0 && (!calc.cash_flows || flows.length >= 2);

  useEffect(() => {
    if (!valid) { setResult(null); setError(calc.cash_flows && flows.length < 2 ? "Enter at least two cash flows." : null); return; }
    const id = ++seq.current;
    const body: Record<string, unknown> = { inputs: Object.fromEntries(calc.inputs.map((i) => [i.key, Number(values[i.key])])), sensitivity_percent: Number(pct) };
    if (calc.cash_flows) body.cash_flows = flows.map(Number);
    const t = setTimeout(() => {
      setBusy(true);
      apiSend<Result>("POST", `/calculators/${calc.slug}`, body)
        .then((r) => { if (id === seq.current) { setResult(r); setError(null); } })
        .catch((e) => { if (id === seq.current) { setResult(null); setError(e.message); } })
        .finally(() => { if (id === seq.current) setBusy(false); });
    }, 300);
    return () => clearTimeout(t);
  }, [values, flows, pct, valid, calc]);

  const loadExample = () => { setValues(example()); setFlows(exampleFlows()); };
  const unit = calc.output.unit;
  const related = calc.related.map((s) => all.find((c) => c.slug === s)).filter((c): c is Calc => !!c);
  const labelFor = (key: string) => calc.inputs.find((i) => i.key === key);

  return (
    <div className="min-w-0 space-y-5">
      <Card>
        <div className="flex flex-wrap items-center gap-1.5"><Badge>{calc.category}</Badge><Badge tone="accent">Output in {unitHint(unit)}</Badge></div>
        <h2 className="mt-2 text-lg font-semibold">{calc.name}</h2>
        <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">Formula</h3>
        <pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded-md bg-surface-2 p-3 font-mono text-sm">{calc.formula}</pre>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardTitle sub="Prefilled with the fictional worked example. The result updates as you type." action={<Button size="sm" onClick={loadExample}>Reset to worked example</Button>}>Inputs</CardTitle>
          <form className="space-y-3" onSubmit={(e) => e.preventDefault()} noValidate>
            {calc.inputs.map((i) => {
              const id = `in-${i.key}`, err = localErrors[i.key];
              return (
                <div key={i.key}>
                  <label htmlFor={id} className="block text-sm font-medium">{i.label} <span className="font-normal text-muted">({unitHint(i.unit)})</span></label>
                  <div className="mt-1 flex items-center gap-2">
                    {i.unit === "USD" && <span aria-hidden className="text-sm text-muted">$</span>}
                    <input id={id} type="number" inputMode="decimal" step={i.step} min={i.min} max={i.max} className={cx(inputClass, "num", err && "!border-danger")} value={values[i.key] ?? ""}
                      aria-invalid={!!err} aria-describedby={`${id}-help`} onChange={(e) => setValues((s) => ({ ...s, [i.key]: e.target.value }))} />
                    {i.unit && i.unit !== "USD" && <span aria-hidden className="text-sm text-muted">{i.unit}</span>}
                  </div>
                  <p id={`${id}-help`} className={cx("mt-0.5 text-xs", err ? "text-danger" : "text-muted")}>{err ?? (i.help || `Allowed range ${formatUnit(i.min, i.unit)} to ${formatUnit(i.max, i.unit)}.`)}</p>
                </div>
              );
            })}
            {calc.cash_flows && (
              <fieldset>
                <legend className="text-sm font-medium">Cash flows (US dollars per period)</legend>
                <p className="text-xs text-muted">Period 0 is usually the negative initial investment. The last period can include a sale value.</p>
                <ol className="mt-2 space-y-1.5">
                  {flows.map((f, k) => (
                    <li key={k} className="flex items-center gap-2">
                      <label htmlFor={`cf-${k}`} className="w-20 shrink-0 text-xs text-muted">Period {k}</label>
                      <input id={`cf-${k}`} type="number" inputMode="decimal" step={1000} className={cx(inputClass, "num", localErrors[`cf${k}`] && "!border-danger")} value={f} aria-invalid={!!localErrors[`cf${k}`]}
                        onChange={(e) => setFlows((s) => s.map((x, j) => (j === k ? e.target.value : x)))} />
                      <button type="button" aria-label={`Remove period ${k}`} disabled={flows.length <= 2} className="rounded p-1.5 text-muted hover:bg-surface-2 hover:text-danger disabled:opacity-40"
                        onClick={() => setFlows((s) => s.filter((_, j) => j !== k))}><Trash2 size={14} aria-hidden /></button>
                    </li>
                  ))}
                </ol>
                <Button size="sm" className="mt-2" disabled={flows.length >= 60} onClick={() => setFlows((s) => [...s, "0"])}><Plus size={14} aria-hidden />Add period</Button>
              </fieldset>
            )}
          </form>
        </Card>

        <div className="space-y-5">
          <Card aria-live="polite">
            <CardTitle sub={busy ? "Calculating…" : undefined}>{calc.output.label}</CardTitle>
            {error ? <p role="alert" className="rounded-md bg-danger-soft p-2 text-sm text-danger">{error}</p>
              : <p className="num text-3xl font-semibold">{formatUnit(result?.value ?? null, unit)}</p>}
            {result?.warnings.length ? <ul className="mt-3 space-y-1">{result.warnings.map((w) => <li key={w} className="rounded-md bg-caution-soft px-2 py-1 text-sm text-caution">{w}</li>)}</ul> : null}
            <p className="mt-3 text-sm"><span className="font-medium">How to read it. </span><span className="text-muted">{calc.interpretation}</span></p>
            <p className="mt-2 text-sm"><span className="font-medium">Limitations. </span><span className="text-muted">{calc.limitations}</span></p>
          </Card>
          <Card>
            <CardTitle sub={calc.worked_example.note}>Worked example <Badge>Fictional numbers</Badge></CardTitle>
            <dl className="space-y-1 text-sm">
              {Object.entries(calc.worked_example.inputs).map(([k, v]) => { const i = labelFor(k); return <div key={k} className="flex justify-between gap-3 border-b border-line/60 py-1"><dt className="text-muted">{i?.label ?? k}</dt><dd className="num">{formatUnit(v, i?.unit ?? "")}</dd></div>; })}
              {calc.worked_example.cash_flows && <div className="flex justify-between gap-3 border-b border-line/60 py-1"><dt className="text-muted">Cash flows (periods 0–{calc.worked_example.cash_flows.length - 1})</dt><dd className="num text-right">{calc.worked_example.cash_flows.map((v) => formatUnit(v, "USD")).join(", ")}</dd></div>}
              <div className="flex justify-between gap-3 py-1 font-medium"><dt>{calc.output.label}</dt><dd className="num">{formatUnit(calc.worked_example.value, unit)}</dd></div>
            </dl>
          </Card>
        </div>
      </div>

      <Card>
        <CardTitle sub={result?.sensitivity?.method ?? "Each input is moved down and up by the chosen percentage while the others stay at their entered values."}
          action={<div role="group" aria-label="Sensitivity range" className="flex gap-1">{PCTS.map((p) => <Button key={p} size="sm" variant={p === pct ? "primary" : "secondary"} aria-pressed={p === pct} onClick={() => onPct(p)}>±{p}%</Button>)}</div>}>Sensitivity</CardTitle>
        {result?.sensitivity && result.sensitivity.rows.length > 0 ? (
          <Tornado title={`${calc.name}: sensitivity to each input (±${pct}%)`} base={result.sensitivity.base} format={(v) => formatUnit(v, unit)}
            lowName={`Input lowered ${pct}%`} highName={`Input raised ${pct}%`} source="Calculated from your inputs; educational only"
            rows={result.sensitivity.rows.map((r) => {
              const i = labelFor(r.input);
              return { label: r.label, low: r.low, high: r.high, lowNote: r.low_input !== null ? formatUnit(r.low_input, i?.unit ?? "") : `all later cash flows −${pct}%`, highNote: r.high_input !== null ? formatUnit(r.high_input, i?.unit ?? "") : `all later cash flows +${pct}%` };
            })} />
        ) : <p className="text-sm text-muted">{error ? "Fix the inputs to see the sensitivity analysis." : "The sensitivity analysis appears once a result is calculated."}</p>}
      </Card>

      {related.length > 0 && (
        <Card>
          <h2 className="text-base font-semibold">Related calculators</h2>
          <ul className="mt-2 flex flex-wrap gap-2">{related.map((c) => <li key={c.slug}><Link href={`/calculators?calc=${c.slug}${pct !== "10" ? `&pct=${pct}` : ""}`} scroll={false} className="inline-block rounded-full border border-line px-3 py-1 text-sm hover:border-accent">{c.name}</Link></li>)}</ul>
        </Card>
      )}
    </div>
  );
}
