"use client";
// Conceptual 3D building systems view. Loaded only in the browser (next/dynamic, ssr: false).
// Abstract volumes and schematic system layers; no real building, plan, device position or entry point is modelled.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { Edges, OrbitControls } from "@react-three/drei";
import { BoxGeometry } from "three";
import { VIEWER_LAYERS, blockBaseY, profileExtent, type Block, type Profile } from "./viewer-model";

const GAP = 1.4; // extra vertical separation per floor at full "explode"

/** Resolve the theme's CSS colour tokens to concrete colours (WebGL cannot read CSS variables) and follow theme changes. */
function useThemeColors(): Record<string, string> {
  const read = () => {
    const cs = getComputedStyle(document.documentElement);
    const out: Record<string, string> = {};
    for (const v of ["--fg", "--muted", "--line", "--surface", "--surface-2", "--bg", "--accent", "--missing", ...VIEWER_LAYERS.map((l) => l.color)]) out[v] = cs.getPropertyValue(v).trim() || "#888888";
    return out;
  };
  const [colors, setColors] = useState<Record<string, string>>(read);
  useEffect(() => {
    const mo = new MutationObserver(() => setColors(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    return () => mo.disconnect();
  }, []);
  return colors;
}

type Ctx = { colors: Record<string, string>; explode: number; selected: string | null; onSelect: (k: string) => void };

function Pickable({ layer, ctx, children }: { layer: string; ctx: Ctx; children: ReactNode }) {
  return (
    <group
      onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); ctx.onSelect(layer); }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >{children}</group>
  );
}

function mat(ctx: Ctx, layer: string, base = 0.9) {
  const l = VIEWER_LAYERS.find((x) => x.key === layer)!;
  const dim = ctx.selected && ctx.selected !== layer;
  const sel = ctx.selected === layer;
  return { color: ctx.colors[l.color], transparent: true, opacity: dim ? base * 0.3 : base, emissive: sel ? ctx.colors[l.color] : "#000000", emissiveIntensity: sel ? 0.45 : 0 };
}

function BlockModel({ b, blocks, layers, ctx }: { b: Block; blocks: Block[]; layers: Set<string>; ctx: Ctx }) {
  const under = b.base ? blocks.find((o) => o !== b && !o.base && Math.abs(o.x - b.x) < o.w / 2 && Math.abs(o.z - b.z) < o.d / 2) : undefined;
  const baseIdx = under ? under.floors : 0;
  const y0 = blockBaseY(b, blocks);
  const yOf = (i: number) => y0 + i * b.floorH + (baseIdx + i) * ctx.explode * GAP;
  const roof = yOf(b.floors) - ctx.explode * GAP; // top of the last floor
  const isTop = !blocks.some((o) => o.base && o !== b && Math.abs(o.x - b.x) < b.w / 2 && Math.abs(o.z - b.z) < b.d / 2);
  const round = b.kind === "cyl" || b.kind === "ring";
  const R = b.w / 2;
  const env = layers.has("envelope");
  const envMat = env ? mat(ctx, "envelope", 0.28) : { color: ctx.colors["--missing"], transparent: true, opacity: 0.08, emissive: "#000000", emissiveIntensity: 0 };
  const edge = env ? ctx.colors["--series-1"] : ctx.colors["--muted"];
  const floors = Array.from({ length: b.floors }, (_, i) => i);
  // Schematic anchor points inside the footprint (fractions of the footprint, not real equipment locations).
  const P = (fx: number, fz: number): [number, number] => {
    if (b.kind === "ring") { const a = Math.atan2(fz, fx), r = (b.d / 2 + R) / 2; return [b.x + Math.cos(a) * r, b.z + Math.sin(a) * r]; }
    return round ? [b.x + fx * R * 0.9, b.z + fz * R * 0.9] : [b.x + fx * b.w, b.z + fz * b.d];
  };
  const risers = { air: P(0.33, 0.05), power: P(-0.35, -0.3), water: P(-0.3, 0.3) };
  const top = roof;
  const outerFrame = useMemo(() => round ? null : new BoxGeometry(b.w + 0.5, 0.02, b.d + 0.5), [round, b.w, b.d]);

  return (
    <group>
      {/* Envelope: one translucent volume per floor so floors can be separated */}
      <Pickable layer="envelope" ctx={ctx}>
        {floors.map((i) => {
          const h = b.floorH * 0.94;
          const y = yOf(i) + h / 2;
          if (b.kind === "box") return <mesh key={i} position={[b.x, y, b.z]}><boxGeometry args={[b.w, h, b.d]} /><meshStandardMaterial {...envMat} depthWrite={false} /><Edges color={edge} /></mesh>;
          if (b.kind === "cyl") return <mesh key={i} position={[b.x, y, b.z]}><cylinderGeometry args={[R - i * 0.25, R - i * 0.25 + 0.25, h, 48]} /><meshStandardMaterial {...envMat} depthWrite={false} /><Edges color={edge} threshold={30} /></mesh>;
          if (b.kind === "ring") {
            const inner = b.d / 2 + (i * (R - b.d / 2)) / (b.floors + 1);
            return (
              <group key={i}>
                <mesh position={[b.x, y, b.z]}><cylinderGeometry args={[R, R, h, 64, 1, true]} /><meshStandardMaterial {...envMat} side={2} depthWrite={false} /></mesh>
                <mesh position={[b.x, yOf(i) + h, b.z]} rotation-x={-Math.PI / 2}><ringGeometry args={[inner, R, 64]} /><meshStandardMaterial {...envMat} side={2} depthWrite={false} /><Edges color={edge} threshold={30} /></mesh>
              </group>
            );
          }
          // tent: low base with a pyramidal roof
          return (
            <group key={i}>
              <mesh position={[b.x, yOf(i) + h * 0.3, b.z]}><boxGeometry args={[b.w, h * 0.6, b.d]} /><meshStandardMaterial {...envMat} depthWrite={false} /><Edges color={edge} /></mesh>
              <mesh position={[b.x, yOf(i) + h * 0.6 + h * 0.3, b.z]} rotation-y={Math.PI / 4} scale={[b.w / Math.SQRT2, 1, b.d / Math.SQRT2]}><coneGeometry args={[1, h * 0.6, 4]} /><meshStandardMaterial {...envMat} depthWrite={false} /><Edges color={edge} /></mesh>
            </group>
          );
        })}
        {b.kind === "ring" && <mesh position={[b.x, 0.03, b.z]} rotation-x={-Math.PI / 2}><circleGeometry args={[b.d / 2, 48]} /><meshStandardMaterial color={ctx.colors["--surface-2"]} /></mesh>}
      </Pickable>

      {layers.has("hvac") && (
        <Pickable layer="hvac" ctx={ctx}>
          {isTop && b.kind !== "tent" && [P(0.22, 0.2), P(-0.18, -0.22), P(0.25, -0.25)].map(([x, z], k) => (
            <mesh key={k} position={[x, top + 0.35, z]}><boxGeometry args={[1.6, 0.7, 1.1]} /><meshStandardMaterial {...mat(ctx, "hvac")} /></mesh>
          ))}
          {b.kind !== "tent" && <mesh position={[risers.air[0], (y0 + top) / 2, risers.air[1]]}><boxGeometry args={[0.6, Math.max(top - y0, 0.2), 0.6]} /><meshStandardMaterial {...mat(ctx, "hvac", 0.75)} /></mesh>}
          {b.kind === "tent" && <mesh position={[b.x + b.w / 2 + 0.9, 0.4, b.z]}><boxGeometry args={[1.2, 0.8, 1]} /><meshStandardMaterial {...mat(ctx, "hvac")} /></mesh>}
        </Pickable>
      )}

      {layers.has("electrical") && (
        <Pickable layer="electrical" ctx={ctx}>
          <mesh position={[round ? b.x : b.x, y0 + 0.08, risers.power[1]]}><boxGeometry args={[(round ? R * 1.4 : b.w * 0.8), 0.16, 0.35]} /><meshStandardMaterial {...mat(ctx, "electrical")} /></mesh>
          {b.floors > 1 && <mesh position={[risers.power[0], (y0 + top) / 2, risers.power[1]]}><cylinderGeometry args={[0.2, 0.2, Math.max(top - y0, 0.2), 10]} /><meshStandardMaterial {...mat(ctx, "electrical")} /></mesh>}
        </Pickable>
      )}

      {layers.has("plumbing") && b.kind !== "tent" && (
        <Pickable layer="plumbing" ctx={ctx}>
          <mesh position={[risers.water[0], (y0 + top) / 2, risers.water[1]]}><cylinderGeometry args={[0.17, 0.17, Math.max(top - y0, 0.2), 10]} /><meshStandardMaterial {...mat(ctx, "plumbing")} /></mesh>
          <mesh position={[risers.water[0], y0 + 0.1, b.z]}><boxGeometry args={[0.3, 0.14, round ? R * 1.4 : b.d * 0.7]} /><meshStandardMaterial {...mat(ctx, "plumbing")} /></mesh>
        </Pickable>
      )}

      {layers.has("vertical") && b.floors > 1 && (
        <Pickable layer="vertical" ctx={ctx}>
          <mesh position={[round ? b.x + R * 0.7 : b.x, (y0 + top + 0.8) / 2, b.z]}><boxGeometry args={[Math.min(b.w, b.d || b.w) * 0.14 + 0.6, top - y0 + 0.8, Math.min(b.w, b.d || b.w) * 0.12 + 0.6]} /><meshStandardMaterial {...mat(ctx, "vertical", 0.7)} /></mesh>
        </Pickable>
      )}

      {layers.has("lifesafety") && (
        <Pickable layer="lifesafety" ctx={ctx}>
          {floors.map((i) => {
            const y = yOf(i) + b.floorH * 0.5;
            return round
              ? <mesh key={i} position={[b.x, y, b.z]} rotation-x={Math.PI / 2}><torusGeometry args={[R + 0.35, 0.07, 6, 64]} /><meshStandardMaterial {...mat(ctx, "lifesafety")} /></mesh>
              : <lineSegments key={i} position={[b.x, y, b.z]}><edgesGeometry args={[outerFrame!]} /><lineBasicMaterial color={ctx.colors["--series-8"]} transparent opacity={ctx.selected && ctx.selected !== "lifesafety" ? 0.3 : 1} /></lineSegments>;
          })}
        </Pickable>
      )}

      {layers.has("automation") && (
        <Pickable layer="automation" ctx={ctx}>
          <mesh position={[b.x, (y0 + top) / 2, b.z]} rotation-x={-Math.PI / 2}>
            {round ? <circleGeometry args={[R * 0.85, 48]} /> : <planeGeometry args={[b.w * 0.85, b.d * 0.85]} />}
            <meshStandardMaterial {...mat(ctx, "automation", 0.22)} side={2} depthWrite={false} />
          </mesh>
          {[risers.air, risers.power, risers.water].map(([x, z], k) => <mesh key={k} position={[x, (y0 + top) / 2, z]}><sphereGeometry args={[0.3, 12, 12]} /><meshStandardMaterial {...mat(ctx, "automation")} /></mesh>)}
        </Pickable>
      )}
    </group>
  );
}

function Sustainability({ p, ctx, explode }: { p: Profile; ctx: Ctx; explode: number }) {
  // Generic rooftop solar on the largest top roof, and a storage block beside the site.
  const ext = profileExtent(p);
  const tops = p.blocks.filter((b) => !p.blocks.some((o) => o.base && o !== b && Math.abs(o.x - b.x) < b.w / 2 && Math.abs(o.z - b.z) < b.d / 2));
  const host = [...tops].filter((b) => b.kind === "box").sort((a, b) => b.w * b.d - a.w * a.d)[0];
  const panels: [number, number, number][] = [];
  if (host) {
    const under = host.base ? p.blocks.find((o) => o !== host && !o.base && Math.abs(o.x - host.x) < o.w / 2 && Math.abs(o.z - host.z) < o.d / 2) : undefined;
    const baseIdx = under ? under.floors : 0;
    const roof = blockBaseY(host, p.blocks) + host.floors * host.floorH + (baseIdx + host.floors - 1) * explode * GAP;
    const nx = Math.max(2, Math.floor(host.w * 0.5 / 1.6)), nz = Math.max(1, Math.floor(host.d * 0.4 / 1.2));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) panels.push([host.x - host.w * 0.4 + i * 1.6 + 0.8, roof + 0.25, host.z + host.d * 0.05 + j * 1.2]);
  }
  return (
    <Pickable layer="sustainability" ctx={ctx}>
      {panels.map((pos, k) => <mesh key={k} position={pos} rotation-x={-0.35}><boxGeometry args={[1.4, 0.08, 1]} /><meshStandardMaterial {...mat(ctx, "sustainability")} /></mesh>)}
      {!host && [0, 1, 2].map((k) => <mesh key={k} position={[ext.minX + 2 + k * 1.6, 0.6, ext.maxZ + 2]} rotation-x={-0.35}><boxGeometry args={[1.4, 0.08, 1]} /><meshStandardMaterial {...mat(ctx, "sustainability")} /></mesh>)}
      <mesh position={[ext.maxX + 2.5, 0.6, (ext.minZ + ext.maxZ) / 2]}><boxGeometry args={[2, 1.2, 1.2]} /><meshStandardMaterial {...mat(ctx, "sustainability")} /></mesh>
    </Pickable>
  );
}

function CameraRig({ p, resetToken }: { p: Profile; resetToken: number }) {
  const ref = useRef<any>(null);
  const { camera, invalidate } = useThree();
  const ext = profileExtent(p);
  useEffect(() => {
    const cx = (ext.minX + ext.maxX) / 2, cz = (ext.minZ + ext.maxZ) / 2, s = ext.span;
    camera.position.set(cx + s * 1.2, ext.maxY * 0.5 + s * 0.75, cz + s * 1.45);
    if (ref.current) { ref.current.target.set(cx, ext.maxY * 0.42, cz); ref.current.update(); }
    camera.lookAt(cx, ext.maxY * 0.42, cz);
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.key, resetToken]);
  return <OrbitControls ref={ref} makeDefault enableDamping={false} autoRotate={false} maxPolarAngle={Math.PI / 2.05} minDistance={5} maxDistance={ext.span * 4} />;
}

export default function Viewer3D({ profile, layers, explode, selected, onSelect, resetToken }: {
  profile: Profile; layers: string[]; explode: number; selected: string | null; onSelect: (k: string) => void; resetToken: number;
}) {
  const colors = useThemeColors();
  const set = new Set(layers);
  const ctx: Ctx = { colors, explode, selected, onSelect };
  const ext = profileExtent(profile);
  return (
    <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 40, near: 0.5, far: 1000, position: [40, 30, 40] }} style={{ background: colors["--surface-2"] }}
      onPointerMissed={() => { document.body.style.cursor = ""; }}>
      <ambientLight intensity={0.85} />
      <directionalLight position={[30, 50, 20]} intensity={1.1} />
      <gridHelper args={[Math.ceil(ext.span * 2.2), Math.ceil(ext.span * 2.2) / 2, colors["--line"], colors["--line"]]} position={[(ext.minX + ext.maxX) / 2, 0.001, (ext.minZ + ext.maxZ) / 2]} />
      {profile.blocks.map((b, i) => <BlockModel key={`${profile.key}-${i}`} b={b} blocks={profile.blocks} layers={set} ctx={ctx} />)}
      {set.has("sustainability") && <Sustainability p={profile} ctx={ctx} explode={explode} />}
      <CameraRig p={profile} resetToken={resetToken} />
    </Canvas>
  );
}
