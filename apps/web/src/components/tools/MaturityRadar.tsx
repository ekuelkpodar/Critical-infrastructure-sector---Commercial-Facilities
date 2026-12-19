"use client";
import { EChart } from "@atlas/visualizations";

/**
 * Radar-style profile drawn on polar coordinates so that a domain with no answers is a real gap in the line.
 * (A standard ECharts radar series plots a missing value at the centre, which would read as level 0.)
 */
export function MaturityRadar({ domains, max = 5, reference, title, height = 400 }: {
  domains: { name: string; average: number | null; answered: number; not_applicable: number }[]; max?: number; reference?: { level: number; label: string }; title: string; height?: number;
}) {
  const n = domains.length;
  const step = 360 / n;
  const point = (i: number, v: number | null) => [v, i * step] as [number | null, number];
  const values = domains.map((d, i) => point(i, d.average));
  if (n > 0) values.push(point(n, domains[0].average));   // close the loop
  const wrap = (s: string) => s.split(" ").reduce<string[]>((lines, w) => { const l = lines[lines.length - 1]; if (l !== undefined && (l + " " + w).length <= 14) lines[lines.length - 1] = `${l} ${w}`; else lines.push(w); return lines; }, []).join("\n");
  const unanswered = domains.filter((d) => d.average === null).length;
  return (
    <EChart title={title} height={height} deps={[domains, reference]}
      description={`Average self-rated level (0 to ${max}) for each of ${n} domains.${unanswered ? ` ${unanswered} domains have no rated practices and are left as gaps, not plotted as zero.` : ""}`}
      table={{ columns: ["Domain", "Average level", "Practices rated", "Not applicable"], rows: domains.map((d) => [d.name, d.average === null ? null : Number(d.average.toFixed(2)), d.answered, d.not_applicable]) }}
      option={(t) => ({
        legend: { show: !!reference, top: 0, left: 0, icon: "roundRect", itemWidth: 12, itemHeight: 8, textStyle: { color: t.muted, fontSize: 12 } },
        tooltip: { trigger: "item", backgroundColor: t.surface, borderColor: t.line, textStyle: { color: t.fg, fontSize: 12 }, confine: true,
          formatter: (p: any) => { const d = domains[Math.round(p.value[1] / step) % n]; return d ? `<b>${d.name}</b><br/>${p.seriesName}: ${p.value[0] === null ? "—" : Number(p.value[0]).toFixed(1)}` : ""; } },
        polar: { radius: "62%", center: ["50%", "55%"] },
        angleAxis: { type: "value", min: 0, max: 360, interval: step, startAngle: 90, clockwise: true, axisTick: { show: false }, axisLine: { lineStyle: { color: t.line } },
          splitLine: { show: true, lineStyle: { color: t.line, opacity: 0.7 } },
          axisLabel: { color: t.muted, fontSize: 10, lineHeight: 12, formatter: (v: number) => { const i = Math.round(v / step); return i < n ? wrap(domains[i].name) + (domains[i].average === null ? "\n(no answers)" : "") : ""; } } },
        radiusAxis: { min: 0, max, interval: 1, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: t.muted, fontSize: 9 }, splitLine: { lineStyle: { color: t.line } } },
        series: [
          { name: "Your average level", type: "line", coordinateSystem: "polar", data: values, connectNulls: false, symbolSize: 7, lineStyle: { width: 2, color: t.series[0] }, itemStyle: { color: t.series[0] } },
          ...(reference ? [{ name: reference.label, type: "line", coordinateSystem: "polar", silent: true, symbol: "none", data: Array.from({ length: n + 1 }, (_, i) => point(i, reference.level)),
            lineStyle: { width: 1.5, type: "dashed", color: t.series[2] }, itemStyle: { color: t.series[2] } }] : []),
        ],
      })} />
  );
}
