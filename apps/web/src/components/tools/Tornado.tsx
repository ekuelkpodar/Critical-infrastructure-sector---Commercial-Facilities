"use client";
import { EChart } from "@atlas/visualizations";

export type TornadoRow = { label: string; low: number | null; high: number | null; lowNote?: string; highNote?: string };

/**
 * One-at-a-time sensitivity ("tornado") chart. Bars show the change in the output from the base value
 * when each input is moved down (first colour) or up (second colour). One value axis; colours from the theme.
 */
export function Tornado({ rows, base, format, title, description, source, lowName, highName, height }: {
  rows: TornadoRow[]; base: number; format: (v: number) => string; title: string; description?: string; source?: string;
  lowName: string; highName: string; height?: number;
}) {
  // Largest swing first, as in a conventional tornado chart.
  const sorted = [...rows].sort((a, b) => swing(b) - swing(a));
  const delta = (v: number | null) => (v === null ? null : v - base);
  const signed = (v: number) => `${v >= 0 ? "+" : "−"}${format(Math.abs(v))}`;
  const table = {
    columns: ["Input", lowName, "Output (low)", highName, "Output (high)"],
    rows: sorted.map((r) => [r.label, r.lowNote ?? "", r.low, r.highNote ?? "", r.high]),
  };
  return (
    <EChart title={title} description={description ?? `Change in the output from its base value of ${format(base)} when each input is moved down or up.`} source={source}
      height={height ?? Math.max(200, sorted.length * 46 + 70)} table={table} deps={[rows, base]}
      option={(t) => ({
        grid: { left: 16, right: 28, top: 34, bottom: 30, containLabel: true },
        legend: { top: 0, left: 0, icon: "roundRect", itemWidth: 12, itemHeight: 8, textStyle: { color: t.muted, fontSize: 12 } },
        tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.fg, fontSize: 12 }, confine: true,
          formatter: (ps: any[]) => {
            const r = sorted[ps[0]?.dataIndex ?? 0];
            if (!r) return "";
            const line = (name: string, v: number | null, note?: string) => v === null ? `${name}: —` : `${name}${note ? ` (${note})` : ""}: <b>${format(v)}</b> (${signed(v - base)})`;
            return `<b>${r.label}</b><br/>${line(lowName, r.low, r.lowNote)}<br/>${line(highName, r.high, r.highNote)}<br/>Base: ${format(base)}`;
          } },
        xAxis: { type: "value", name: "Change from base", nameLocation: "middle", nameGap: 30, nameTextStyle: { color: t.muted, fontSize: 11 },
          axisLabel: { color: t.muted, fontSize: 11, formatter: (v: number) => signed(v) }, splitLine: { lineStyle: { color: t.line, opacity: 0.6 } }, axisLine: { show: false } },
        yAxis: { type: "category", inverse: true, data: sorted.map((r) => r.label), axisTick: { show: false }, axisLine: { lineStyle: { color: t.line } },
          axisLabel: { color: t.muted, fontSize: 11, width: 190, overflow: "break" } },
        series: [
          { name: lowName, type: "bar", barGap: "-100%", barMaxWidth: 26, data: sorted.map((r) => delta(r.low)), itemStyle: { color: t.series[0], opacity: 0.9 },
            markLine: { silent: true, symbol: "none", lineStyle: { color: t.fg, width: 1 }, label: { show: false }, data: [{ xAxis: 0 }] } },
          { name: highName, type: "bar", barMaxWidth: 26, data: sorted.map((r) => delta(r.high)), itemStyle: { color: t.series[1], opacity: 0.9 } },
        ],
      })} />
  );
}

function swing(r: TornadoRow) { return r.low === null || r.high === null ? 0 : Math.abs(r.high - r.low); }
