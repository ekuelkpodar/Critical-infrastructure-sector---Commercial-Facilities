"use client";
// Accessible 2D alternative: a schematic section through the same fictional massing, with the same layers as labelled bands.
import type { KeyboardEvent, ReactNode } from "react";
import { VIEWER_LAYERS, blockBaseY, type Block, type Profile } from "./viewer-model";

type Box2D = { x0: number; x1: number; y0: number; b: Block; top: boolean };

/** Lay blocks out side by side along one axis (stacked blocks stay centred over their base). Purely schematic. */
function layout(p: Profile): Box2D[] {
  const ground = p.blocks.filter((b) => !b.base).sort((a, b) => a.x - b.x);
  const out: Box2D[] = [];
  let cursor = 0;
  const pos = new Map<Block, [number, number]>();
  for (const b of ground) {
    const w = b.w;
    const x0 = cursor;
    pos.set(b, [x0, x0 + w]);
    cursor = x0 + w + 2.5;
  }
  for (const b of p.blocks) {
    const stackedOn = b.base ? p.blocks.find((o) => o !== b && !o.base && Math.abs(o.x - b.x) < o.w / 2 && Math.abs(o.z - b.z) < o.d / 2) : undefined;
    let x0: number, x1: number;
    if (stackedOn) { const [a, c] = pos.get(stackedOn)!; const mid = (a + c) / 2 + (b.x - stackedOn.x); x0 = mid - b.w / 2; x1 = mid + b.w / 2; }
    else [x0, x1] = pos.get(b)!;
    const top = !p.blocks.some((o) => o.base && o !== b && Math.abs(o.x - b.x) < b.w / 2 && Math.abs(o.z - b.z) < b.d / 2);
    out.push({ x0, x1, y0: blockBaseY(b, p.blocks), b, top });
  }
  return out;
}

const v = (c: string) => `var(${c})`;

function LayerG({ k, on, selected, onSelect, children }: { k: string; on: Set<string>; selected: string | null; onSelect: (k: string) => void; children: ReactNode }) {
  const l = VIEWER_LAYERS.find((x) => x.key === k)!;
  if (!on.has(k)) return null;
  const key = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(k); } };
  return (
    <g role="button" tabIndex={0} aria-label={`${l.label} layer: show matching building systems`} aria-pressed={selected === k} onClick={() => onSelect(k)} onKeyDown={key}
      className="viewer-layer cursor-pointer" opacity={selected && selected !== k ? 0.3 : 1}>
      <title>{l.label}</title>{children}
    </g>
  );
}

export function SectionDiagram({ profile, layers, selected, onSelect }: { profile: Profile; layers: string[]; selected: string | null; onSelect: (k: string) => void }) {
  const boxes = layout(profile);
  const on = new Set(layers);
  const width = Math.max(...boxes.map((b) => b.x1)) + 5;
  const height = Math.max(...boxes.map((b) => b.y0 + b.b.floors * b.b.floorH)) + 2;
  // Horizontal and vertical scales differ (low buildings are exaggerated vertically so their layers stay legible).
  const S = 620 / width;
  const SY = Math.min(300 / height, S * 3);
  const W = 640, LABEL_X = W + 16, H = Math.max(height * SY + 50, VIEWER_LAYERS.length * 26 + 30);
  const gy = H - 20; // ground line
  const X = (x: number) => 10 + x * S;
  const Y = (y: number) => gy - y * SY;
  const alpha = (k: string) => (selected && selected !== k ? 0.3 : 1);

  return (
    <svg viewBox={`0 0 ${W + 230} ${H}`} className="h-auto w-full" role="group" aria-label={`Schematic section of the fictional ${profile.label} model with ${layers.length} system layers. Each layer is a button.`}>
      <style>{`.viewer-layer:focus{outline:none}.viewer-layer:focus-visible{outline:2px solid var(--accent);outline-offset:2px}`}</style>
      <line x1={0} x2={W} y1={gy} y2={gy} stroke={v("--muted")} strokeWidth={1.5} />
      <text x={6} y={gy + 14} fontSize={10} fill={v("--muted")}>Ground</text>

      <LayerG on={on} selected={selected} onSelect={onSelect} k="envelope">
        {boxes.map((bx, i) => {
          const { b } = bx;
          if (b.kind === "ring") {
            // a bowl in section: stepped tiers either side of the field
            const mid = (bx.x0 + bx.x1) / 2, inner = b.d / 2, outer = b.w / 2;
            return <g key={i}>{Array.from({ length: b.floors }, (_, f) => {
              const step = ((outer - inner) * (f + 1)) / (b.floors + 1);
              return [-1, 1].map((side) => {
                const a = mid + side * (inner + step - (outer - inner) / (b.floors + 1)), c = mid + side * outer;
                return <rect key={`${f}${side}`} x={X(Math.min(a, c))} y={Y(bx.y0 + (f + 1) * b.floorH)} width={Math.abs(c - a) * S} height={b.floorH * SY} fill={v("--series-1")} fillOpacity={0.15} stroke={v("--series-1")} />;
              });
            })}<rect x={X(mid - inner)} y={gy - 3} width={inner * 2 * S} height={3} fill={v("--surface-2")} stroke={v("--line")} /></g>;
          }
          return <g key={i}>{Array.from({ length: b.floors }, (_, f) => (
            <rect key={f} x={X(bx.x0)} y={Y(bx.y0 + (f + 1) * b.floorH)} width={(bx.x1 - bx.x0) * S} height={b.floorH * SY} fill={v("--series-1")} fillOpacity={0.12} stroke={v("--series-1")} strokeWidth={1} />
          ))}{b.kind === "tent" && <polygon points={`${X(bx.x0)},${Y(bx.y0 + b.floorH)} ${X((bx.x0 + bx.x1) / 2)},${Y(bx.y0 + b.floorH * 1.6)} ${X(bx.x1)},${Y(bx.y0 + b.floorH)}`} fill={v("--series-1")} fillOpacity={0.12} stroke={v("--series-1")} />}
          {b.kind === "cyl" && <path d={`M ${X(bx.x0)} ${Y(bx.y0 + b.floors * b.floorH)} Q ${X((bx.x0 + bx.x1) / 2)} ${Y(bx.y0 + b.floors * b.floorH + 2.5)} ${X(bx.x1)} ${Y(bx.y0 + b.floors * b.floorH)}`} fill="none" stroke={v("--series-1")} />}</g>;
        })}
      </LayerG>

      <LayerG on={on} selected={selected} onSelect={onSelect} k="vertical">
        {boxes.filter((bx) => bx.b.floors > 1 && bx.b.kind !== "ring").map((bx, i) => {
          const w = Math.max(1.2, (bx.x1 - bx.x0) * 0.1), mid = (bx.x0 + bx.x1) / 2;
          return <rect key={i} x={X(mid - w / 2)} y={Y(bx.y0 + bx.b.floors * bx.b.floorH + 0.6)} width={w * S} height={(bx.b.floors * bx.b.floorH + 0.6) * SY} fill={v("--series-7")} fillOpacity={0.35} stroke={v("--series-7")} />;
        })}
        {boxes.filter((bx) => bx.b.kind === "ring").map((bx, i) => <rect key={`r${i}`} x={X(bx.x1 - 2)} y={Y(bx.b.floors * bx.b.floorH)} width={1.2 * S} height={bx.b.floors * bx.b.floorH * SY} fill={v("--series-7")} fillOpacity={0.35} stroke={v("--series-7")} />)}
      </LayerG>

      <LayerG on={on} selected={selected} onSelect={onSelect} k="hvac">
        {boxes.map((bx, i) => {
          const topY = bx.y0 + bx.b.floors * bx.b.floorH, span = bx.x1 - bx.x0;
          if (bx.b.kind === "tent") return <rect key={i} x={X(bx.x1 + 0.4)} y={Y(0.8)} width={1.2 * S} height={0.8 * SY} fill={v("--series-2")} />;
          return <g key={i}>
            {bx.top && [0.2, 0.7].map((f) => <rect key={f} x={X(bx.x0 + span * f)} y={Y(topY + 0.7)} width={1.6 * S} height={0.7 * SY} fill={v("--series-2")} />)}
            <rect x={X(bx.x0 + span * 0.82)} y={Y(topY)} width={0.6 * S} height={(topY - bx.y0) * SY} fill={v("--series-2")} fillOpacity={0.6} />
          </g>;
        })}
      </LayerG>

      <LayerG on={on} selected={selected} onSelect={onSelect} k="electrical">
        {boxes.map((bx, i) => {
          const topY = bx.y0 + bx.b.floors * bx.b.floorH, span = bx.x1 - bx.x0;
          return <g key={i}>
            <rect x={X(bx.x0 + span * 0.1)} y={Y(bx.y0 + 0.35)} width={span * 0.8 * S} height={0.3 * SY} fill={v("--series-4")} />
            {bx.b.floors > 1 && <rect x={X(bx.x0 + span * 0.14)} y={Y(topY)} width={0.4 * S} height={(topY - bx.y0) * SY} fill={v("--series-4")} />}
          </g>;
        })}
      </LayerG>

      <LayerG on={on} selected={selected} onSelect={onSelect} k="plumbing">
        {boxes.filter((bx) => bx.b.kind !== "tent").map((bx, i) => {
          const topY = bx.y0 + bx.b.floors * bx.b.floorH, span = bx.x1 - bx.x0;
          return <g key={i}>
            <rect x={X(bx.x0 + span * 0.24)} y={Y(topY)} width={0.35 * S} height={(topY - bx.y0) * SY} fill={v("--series-3")} />
            {!bx.b.base && <rect x={X(bx.x0 + span * 0.1)} y={Y(0.1) - 2} width={span * 0.5 * S} height={3} fill={v("--series-3")} />}
          </g>;
        })}
      </LayerG>

      <LayerG on={on} selected={selected} onSelect={onSelect} k="lifesafety">
        {boxes.map((bx, i) => Array.from({ length: bx.b.floors }, (_, f) => (
          <line key={`${i}-${f}`} x1={X(bx.x0) - 3} x2={X(bx.x1) + 3} y1={Y(bx.y0 + (f + 0.5) * bx.b.floorH)} y2={Y(bx.y0 + (f + 0.5) * bx.b.floorH)} stroke={v("--series-8")} strokeWidth={2} strokeDasharray="6 4" />
        )))}
      </LayerG>

      <LayerG on={on} selected={selected} onSelect={onSelect} k="automation">
        {boxes.map((bx, i) => {
          const y = bx.y0 + (bx.b.floors * bx.b.floorH) / 2;
          return <g key={i}><rect x={X(bx.x0 + 0.4)} y={Y(y) - 4} width={(bx.x1 - bx.x0 - 0.8) * S} height={8} fill={v("--highlight")} fillOpacity={0.25} stroke={v("--highlight")} strokeDasharray="2 3" />
            {[0.14, 0.24, 0.82].map((f) => <circle key={f} cx={X(bx.x0 + (bx.x1 - bx.x0) * f) + 2} cy={Y(y)} r={4} fill={v("--highlight")} />)}</g>;
        })}
      </LayerG>

      <LayerG on={on} selected={selected} onSelect={onSelect} k="sustainability">
        {(() => {
          const host = boxes.filter((bx) => bx.top && bx.b.kind === "box").sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0))[0];
          const right = Math.max(...boxes.map((b) => b.x1));
          return <g>
            {host && <rect x={X(host.x0 + (host.x1 - host.x0) * 0.1)} y={Y(host.y0 + host.b.floors * host.b.floorH + 0.3)} width={(host.x1 - host.x0) * 0.5 * S} height={0.25 * SY + 2} fill={v("--series-6")} />}
            <rect x={X(right + 1.2)} y={Y(1.2)} width={2 * S} height={1.2 * SY} fill={v("--series-6")} />
          </g>;
        })()}
      </LayerG>

      {/* Labelled legend: each visible layer, also a button */}
      {VIEWER_LAYERS.filter((l) => on.has(l.key)).map((l, i) => (
        <g key={l.key} role="button" tabIndex={0} aria-label={`${l.label}: show matching building systems`} aria-pressed={selected === l.key} onClick={() => onSelect(l.key)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(l.key); } }} className="viewer-layer cursor-pointer" opacity={alpha(l.key)}>
          <rect x={LABEL_X} y={14 + i * 26} width={14} height={14} rx={2} fill={v(l.color)} />
          <text x={LABEL_X + 20} y={25 + i * 26} fontSize={12} fill={v("--fg")} fontWeight={selected === l.key ? 700 : 400}>{l.label}</text>
        </g>
      ))}
    </svg>
  );
}
