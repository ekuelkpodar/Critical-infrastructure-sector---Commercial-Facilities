"use client";
import { useMemo } from "react";
import type { ObservationRow } from "@atlas/types";
import { Badge, Card, CardTitle, cx, formatPeriod, formatValue } from "@atlas/ui";
import { LineChart } from "@/components/charts";
import { monthRange } from "@/components/intelligence/shared";
import { useUrlState } from "@/lib/urlstate";

const DEFAULT = "c30:commercial,c30:lodging,c30:office,c30:amusement-and-recreation";
const MAX = 6;

export function ConstructionExplorer({ rows, source }: { rows: ObservationRow[]; source?: string }) {
  const [s, set] = useUrlState({ cats: DEFAULT, from: "2015" });
  const cats = useMemo(() => { const m = new Map<string, string>(); for (const r of rows) m.set(r.entity_key, r.entity_label ?? r.entity_key); return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1])); }, [rows]);
  const chosen = s.cats.split(",").filter((k) => cats.some(([c]) => c === k));
  const active = chosen.length ? chosen : cats.slice(0, 1).map(([k]) => k);
  const periods = useMemo(() => Array.from(new Set(rows.map((r) => r.period))).sort(), [rows]);
  const years = Array.from(new Set(periods.map((p) => p.slice(0, 4))));
  const months = periods.length ? monthRange(periods[0] < `${s.from}-01` ? `${s.from}-01` : periods[0], periods[periods.length - 1]) : [];
  const missingMonths = months.filter((m) => !periods.includes(m));
  const slotOf = (k: string) => cats.findIndex(([c]) => c === k) % 8;
  const toggle = (k: string) => { const next = active.includes(k) ? active.filter((x) => x !== k) : [...active, k].slice(-MAX); set({ cats: next.join(",") }); };
  const series = active.map((k) => {
    const map = new Map(rows.filter((r) => r.entity_key === k).map((r) => [r.period, r.value]));
    // Every month in the range, so an unpublished month stays a gap rather than being joined over.
    return { name: cats.find(([c]) => c === k)?.[1] ?? k, slot: slotOf(k), data: months.map((m) => [m, map.has(m) ? map.get(m)! : null] as [string, number | null]) };
  });
  const latest = active.map((k) => rows.filter((r) => r.entity_key === k && r.value !== null).sort((a, b) => b.period.localeCompare(a.period))[0]).filter(Boolean);

  return (
    <div className="space-y-5">
      <Card className="no-print">
        <div role="group" aria-label="Construction categories" className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-muted">Categories (up to {MAX})</span>
          {cats.map(([k, label]) => <button key={k} type="button" aria-pressed={active.includes(k)} onClick={() => toggle(k)} className={cx("rounded-full border px-2.5 py-1 text-xs font-medium", active.includes(k) ? "border-transparent bg-accent text-accent-fg" : "border-line bg-surface text-muted hover:text-fg")}>{label}</button>)}
        </div>
        <label className="mt-3 flex max-w-xs flex-col gap-1 text-xs font-medium text-muted">Start year
          <select className="rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm font-normal text-fg" value={s.from} onChange={(e) => set({ from: e.target.value })}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>
        </label>
      </Card>

      <section aria-label="Latest values" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {latest.map((r) => (
          <article key={r.entity_key} className="rounded-lg border border-line bg-surface p-4">
            <h3 className="text-sm font-medium text-muted">{r.entity_label}</h3>
            <p className="num mt-1 text-2xl font-semibold tracking-tight">{formatValue(r.value, "USD")}</p>
            <p className="mt-1 text-xs text-muted"><span className="font-medium text-fg">{formatPeriod(r.period)}</span> · seasonally adjusted annual rate · U.S. Census Bureau</p>
            <p className="mt-2 flex flex-wrap gap-1.5">{r.quality_flag === "preliminary" ? <Badge tone="caution" title="Recent months are revised as more reports arrive">Preliminary</Badge> : <Badge>Revised estimate</Badge>}<Badge>Version {r.version}</Badge></p>
          </article>
        ))}
      </section>

      <Card>
        <CardTitle sub={`Value of private construction put in place, seasonally adjusted annual rate, current dollars. ${months.length ? `${formatPeriod(months[0])} to ${formatPeriod(months[months.length - 1])}` : ""}.`}>Monthly spending by category</CardTitle>
        {series.length ? <LineChart title="Private construction spending by category, seasonally adjusted annual rate" unit="USD" zeroBased source={source} series={series} height={380} /> : <p className="py-8 text-center text-sm text-muted">Choose at least one category.</p>}
        {missingMonths.length > 0 && <p className="mt-2 text-xs text-caution">Not in the loaded data: {missingMonths.map((m) => formatPeriod(m)).join(", ")}. These months are shown as gaps, not zero.</p>}
        <p className="mt-2 text-xs text-muted">Categories overlap: for example Shopping center and Shopping mall are parts of Multi-retail, which is part of Commercial, and Sports, Fitness and Theme/amusement park are parts of Amusement and recreation. Compare categories; do not add them.</p>
      </Card>
    </div>
  );
}
