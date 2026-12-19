"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatValue, suppressionLabel } from "@atlas/ui";

/** The value drawn for one state. `group` names the division or region the value belongs to, when it is not the state's own. */
export type MapCell = { value: number | null; status: string; group?: string; groupCode?: string; detail?: string | null };
export type MapScale = { kind: "sequential" } | { kind: "diverging"; midpoint: number };

type Feature = { fips: string; name: string; d: string };
let cache: Promise<Feature[]> | null = null;

// The boundaries are the pre-projected Albers USA composite from us-atlas, rescaled by scripts/prepare-assets.mjs into a
// small pseudo lon/lat box. Undo that rescaling to recover planar map coordinates (975 x 610). These are not real positions.
function loadStates(url: string): Promise<Feature[]> {
  if (!cache) cache = fetch(url).then((r) => { if (!r.ok) throw new Error(`boundaries returned ${r.status}`); return r.json(); }).then((fc: any) => fc.features.map((f: any) => {
    const ring = (r: number[][]) => r.map(([x, y], i) => `${i ? "L" : "M"}${(x * 50 + 487.5).toFixed(1)},${(305 - y * 50).toFixed(1)}`).join("") + "Z";
    const polys: number[][][][] = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    return { fips: String(f.properties.fips), name: String(f.properties.name), d: polys.map((p) => p.map(ring).join("")).join("") };
  })).catch((e) => { cache = null; throw e; });
  return cache;
}

const SEQ = ["var(--seq-1)", "var(--seq-3)", "var(--seq-4)", "var(--seq-6)", "var(--seq-7)"];
const DIV = ["var(--div-neg)", "color-mix(in srgb, var(--div-neg) 45%, var(--div-mid))", "var(--div-mid)", "color-mix(in srgb, var(--div-pos) 45%, var(--div-mid))", "var(--div-pos)"];

const tidy = (x: number) => (Math.abs(x) >= 100 ? Math.round(x) : Math.abs(x) >= 10 ? Math.round(x * 10) / 10 : Math.round(x * 100) / 100);

/** Class breaks. Sequential: quantiles of the distinct values. Diverging: symmetric around the midpoint (1.0 for location quotients, 0 for change). */
export function mapBreaks(values: number[], scale: MapScale): number[] {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return [];
  if (scale.kind === "diverging") {
    const m = scale.midpoint;
    const dev = v.map((x) => Math.abs(x - m)).sort((a, b) => a - b);
    const inner = tidy(dev[Math.floor(dev.length * 0.3)] || (m === 0 ? 1 : 0.05));
    const outer = tidy(Math.max(dev[Math.floor(dev.length * 0.75)] || inner * 2, inner * 1.5));
    return [tidy(m - outer), tidy(m - inner), tidy(m + inner), tidy(m + outer)];
  }
  const out: number[] = [];
  for (let i = 1; i < 5; i++) { const q = v[Math.min(v.length - 1, Math.floor((i / 5) * v.length))]; if (!out.length || q > out[out.length - 1]) out.push(q); }
  return out;
}
export function classOf(value: number, breaks: number[]): number { let i = 0; while (i < breaks.length && value >= breaks[i]) i++; return i; }

function paletteFor(scale: MapScale, breaks: number[]): string[] {
  if (scale.kind === "diverging") return DIV;
  if (breaks.length >= 4) return SEQ;
  return [SEQ[0], SEQ[2], SEQ[3], SEQ[4]].slice(0, breaks.length + 1);
}

/**
 * State choropleth drawn as SVG. Aggregated statistics only: there are no point locations on this map by design.
 * Withheld values are hatched, unavailable values are flat grey; neither is ever drawn as zero.
 */
export function AtlasMap({ cells, breakValues, scale, unit, title, selected, onSelect, geojsonUrl = "/us-states.geojson" }: {
  cells: Map<string, MapCell>; breakValues: number[]; scale: MapScale; unit: string; title: string;
  selected?: { fips?: string; group?: string } | null; onSelect?: (fips: string) => void; geojsonUrl?: string;
}) {
  const [features, setFeatures] = useState<Feature[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number; fips: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { let live = true; loadStates(geojsonUrl).then((f) => live && setFeatures(f)).catch((e) => live && setFailed(e.message)); return () => { live = false; }; }, [geojsonUrl]);

  const breaks = useMemo(() => mapBreaks(breakValues, scale), [breakValues, scale]);
  const palette = paletteFor(scale, breaks);
  const fill = (c: MapCell | undefined) => {
    if (!c || c.value === null) return c && c.status.startsWith("suppressed") ? "url(#atlas-hatch)" : "var(--missing)";
    return palette[Math.min(palette.length - 1, classOf(c.value, breaks))];
  };
  const fmt = (v: number) => (unit === "ratio" ? v.toFixed(2) : formatValue(v, unit));
  const labels = breaks.length ? [`Below ${fmt(breaks[0])}`, ...breaks.slice(0, -1).map((b, i) => `${fmt(b)} to below ${fmt(breaks[i + 1])}`), `${fmt(breaks[breaks.length - 1])} and above`] : ["All values"];
  const isSel = (fips: string) => !!selected && (selected.fips === fips || (!!selected.group && cells.get(fips)?.groupCode === selected.group));
  const hc = hover ? cells.get(hover.fips) : undefined;
  const hf = hover ? features?.find((f) => f.fips === hover.fips) : undefined;

  if (failed) return <p role="alert" className="rounded-lg border border-line bg-surface-2 p-4 text-sm text-muted">The map could not be drawn ({failed}). The table below contains the same values.</p>;
  return (
    <div>
      <div ref={box} className="relative rounded-lg border border-line bg-surface-2">
        {!features ? <div role="status" className="flex h-80 items-center justify-center text-sm text-muted">Loading map…</div> : (
          <svg viewBox="0 0 975 610" className="block h-auto w-full" role="img" aria-label={`${title}. Map of states; the same values are listed in the table below.`}
            onMouseLeave={() => setHover(null)}>
            <defs>
              <pattern id="atlas-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="7" height="7" fill="var(--missing)" /><line x1="0" y1="0" x2="0" y2="7" stroke="var(--muted)" strokeWidth="2" />
              </pattern>
            </defs>
            {features.map((f) => (
              <path key={f.fips} d={f.d} fill={fill(cells.get(f.fips))} stroke="var(--surface)" strokeWidth={0.8} className={onSelect ? "cursor-pointer" : undefined}
                onMouseMove={(e) => { const r = box.current?.getBoundingClientRect(); if (r) setHover({ x: e.clientX - r.left, y: e.clientY - r.top, fips: f.fips }); }}
                onClick={() => onSelect?.(f.fips)} />
            ))}
            {features.filter((f) => isSel(f.fips)).map((f) => <path key={`s${f.fips}`} d={f.d} fill="none" stroke="var(--fg)" strokeWidth={2.2} pointerEvents="none" />)}
          </svg>
        )}
        {hover && hf && (
          <div className="pointer-events-none absolute z-10 max-w-60 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs shadow-md"
            style={{ left: Math.min(hover.x + 12, (box.current?.clientWidth ?? 300) - 200), top: hover.y + 12 }}>
            <p className="font-semibold">{hf.name}</p>
            {hc?.group && <p className="text-muted">Value for {hc.group}</p>}
            <p className="num">{!hc ? <span className="text-muted">Not available</span> : hc.value === null ? <span className="text-muted">{suppressionLabel(hc.status) || "Not available"}</span> : `${fmt(hc.value)}${unit !== "USD" && unit !== "percent" && unit !== "ratio" ? ` ${unit}` : ""}`}</p>
          </div>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-label="Map legend">
        {palette.map((c, i) => labels[i] !== undefined && <span key={i} className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block h-3 w-5 rounded-sm border border-line" style={{ background: c }} />{labels[i]}</span>)}
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block h-3 w-5 rounded-sm border border-line" style={{ background: "repeating-linear-gradient(45deg, var(--missing) 0 3px, var(--muted) 3px 5px)" }} />Withheld by the source (not zero)</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block h-3 w-5 rounded-sm border border-line" style={{ background: "var(--missing)" }} />Not available</span>
      </div>
    </div>
  );
}
