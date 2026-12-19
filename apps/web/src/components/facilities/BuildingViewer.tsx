"use client";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { RotateCcw, ShieldOff } from "lucide-react";
import type { ContentListItem } from "@atlas/types";
import { Badge, Callout, Card, buttonClass, cx, inputClass } from "@atlas/ui";
import { useUrlState } from "@/lib/urlstate";
import { LAYER_KEYS, PROFILES, PROFILE_KEYS, VIEWER_LAYERS, getProfile } from "./viewer-model";
import { SectionDiagram } from "./SectionDiagram";

const Viewer3D = dynamic(() => import("./Viewer3D"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted" role="status">Loading the 3D view…</div>,
});

function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function BuildingViewer({ systems }: { systems: ContentListItem[] }) {
  const [url, setUrl] = useUrlState({ profile: "tower", layers: LAYER_KEYS.join(","), view: "3d", layer: "" });
  const profile = getProfile(PROFILE_KEYS.includes(url.profile) ? url.profile : "tower");
  const layers = useMemo(() => url.layers.split(",").filter((k) => LAYER_KEYS.includes(k)), [url.layers]);
  const selected = LAYER_KEYS.includes(url.layer) ? url.layer : null;
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [explode, setExplode] = useState(0);
  const [resetToken, setResetToken] = useState(0);
  const reduced = usePrefersReducedMotion();
  useEffect(() => { setWebgl(hasWebGL()); }, []);
  const view = webgl === false ? "2d" : url.view === "2d" ? "2d" : "3d";
  const ids = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  const byLayer = useMemo(() => {
    const m = new Map<string, ContentListItem[]>();
    for (const l of VIEWER_LAYERS) m.set(l.key, systems.filter((s) => l.systemLayers.includes(String((s as any).layer ?? ""))));
    return m;
  }, [systems]);

  const toggle = (k: string) => {
    const next = layers.includes(k) ? layers.filter((x) => x !== k) : LAYER_KEYS.filter((x) => x === k || layers.includes(x));
    setUrl({ layers: next.length ? next.join(",") : "none" });
  };
  const select = (k: string) => setUrl({ layer: selected === k ? "" : k });
  const tabs = [{ key: "3d", label: "3D model" }, { key: "2d", label: "2D diagram" }] as const;
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = view === "3d" ? "2d" : "3d";
    if (next === "3d" && webgl === false) return;
    setUrl({ view: next });
    document.getElementById(`${ids}-tab-${next}`)?.focus();
  };
  const sel = selected ? VIEWER_LAYERS.find((l) => l.key === selected)! : null;

  return (
    <div className="space-y-4">
      {/* Controls */}
      <Card>
        <div className="flex flex-wrap items-end gap-4">
          <label className="block min-w-56">
            <span className="mb-1 block text-xs font-medium text-muted">Building profile</span>
            <select className={inputClass} value={profile.key} onChange={(e) => setUrl({ profile: e.target.value })}>
              {PROFILES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
          </label>
          {view === "3d" && (
            <>
              <label className="block w-56">
                <span className="mb-1 block text-xs font-medium text-muted">Separate floors <span className="num">({Math.round(explode * 100)}%)</span></span>
                <input type="range" min={0} max={1} step={0.05} value={explode} onChange={(e) => setExplode(Number(e.target.value))} className="w-full accent-[var(--accent)]" aria-valuetext={`${Math.round(explode * 100)} percent separation`} />
              </label>
              <button type="button" className={buttonClass("secondary", "sm")} onClick={() => { setResetToken((t) => t + 1); setExplode(0); }}><RotateCcw size={14} aria-hidden /> Reset view</button>
            </>
          )}
        </div>
        <p className="mt-2 text-sm text-muted">{profile.description}</p>
        <fieldset className="mt-3">
          <legend className="mb-1.5 text-xs font-medium text-muted">System layers</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {VIEWER_LAYERS.map((l) => (
              <label key={l.key} className="inline-flex items-center gap-1.5 text-sm">
                <input type="checkbox" checked={layers.includes(l.key)} onChange={() => toggle(l.key)} className="size-4 accent-[var(--accent)]" />
                <span aria-hidden className="inline-block size-3 rounded-sm" style={{ background: `var(${l.color})` }} />{l.label}
              </label>
            ))}
          </div>
          <div className="mt-2 flex gap-3 text-xs">
            <button type="button" className="link" onClick={() => setUrl({ layers: LAYER_KEYS.join(",") })}>Show all layers</button>
            <button type="button" className="link" onClick={() => setUrl({ layers: "none" })}>Hide all layers</button>
          </div>
        </fieldset>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-3">
          <div role="tablist" aria-label="View" className="flex gap-1 border-b border-line">
            {tabs.map((t) => {
              const disabled = t.key === "3d" && webgl === false;
              return (
                <button key={t.key} id={`${ids}-tab-${t.key}`} role="tab" type="button" aria-selected={view === t.key} aria-controls={`${ids}-panel`} tabIndex={view === t.key ? 0 : -1}
                  disabled={disabled} onKeyDown={onTabKey} onClick={() => setUrl({ view: t.key })}
                  className={cx("-mb-px border-b-2 px-3 py-1.5 text-sm font-medium", view === t.key ? "border-accent text-fg" : "border-transparent text-muted hover:text-fg", disabled && "cursor-not-allowed opacity-50")}>
                  {t.label}
                </button>
              );
            })}
          </div>
          <div id={`${ids}-panel`} role="tabpanel" aria-labelledby={`${ids}-tab-${view}`}>
            {webgl === false && <div className="mb-3"><Callout tone="caution" title="3D is not available in this browser">WebGL could not be started, so the 2D diagram is shown. It contains the same profile and layers.</Callout></div>}
            {view === "3d" ? (
              <figure className="m-0">
                <div className="h-[480px] overflow-hidden rounded-lg border border-line bg-surface-2" role="img" aria-label={`Interactive 3D massing model of a fictional ${profile.label.toLowerCase()} with ${layers.length} system layers shown. Drag to orbit, scroll to zoom. The 2D diagram tab and the table below offer the same information without a pointer.`}>
                  {webgl && <Viewer3D profile={profile} layers={layers} explode={explode} selected={selected} onSelect={select} resetToken={resetToken} />}
                </div>
                <figcaption className="mt-1.5 text-xs text-muted">Drag to orbit, right-drag to pan, scroll to zoom. Click a volume or system element to list the matching building systems.{reduced ? " Motion is kept to a minimum because your system asks for reduced motion." : " The model never rotates on its own."}</figcaption>
              </figure>
            ) : (
              <figure className="m-0 rounded-lg border border-line bg-surface p-3">
                <SectionDiagram profile={profile} layers={layers} selected={selected} onSelect={select} />
                <figcaption className="mt-1.5 text-xs text-muted">Schematic section through the fictional {profile.label.toLowerCase()} model. Volumes are laid out side by side; layers are drawn as bands, not as equipment or device positions. Press Tab to reach each layer and Enter to list its systems.</figcaption>
              </figure>
            )}
          </div>
          <Callout title="Security device placement is intentionally not modelled"><span className="inline-flex items-start gap-1.5"><ShieldOff size={16} aria-hidden className="mt-0.5 shrink-0" /><span>The viewer shows no cameras, access control readers, guard posts, entrances or other security arrangements, for any profile. Security systems are explained generically in the <Link href="/building-systems?layer=security" className="link">Building Systems Library</Link> and protective principles in <Link href="/physical-security" className="link">Physical Security</Link>.</span></span></Callout>
        </div>

        {/* Selection panel */}
        <aside aria-labelledby={`${ids}-sel`}>
          <Card>
            <div ref={panelRef} aria-live="polite">
              {sel ? (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <h2 id={`${ids}-sel`} className="flex items-center gap-2 text-base font-semibold"><span aria-hidden className="inline-block size-3 rounded-sm" style={{ background: `var(${sel.color})` }} />{sel.label}</h2>
                    <button type="button" className="link text-xs" onClick={() => setUrl({ layer: "" })}>Clear</button>
                  </div>
                  <p className="mt-1 text-sm text-muted">{sel.drawn}</p>
                  {!layers.includes(sel.key) && <p className="mt-2 text-xs text-caution">This layer is hidden in the model. <button type="button" className="link" onClick={() => toggle(sel.key)}>Show it</button></p>}
                  <h3 className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">Building systems in this layer <Badge>{byLayer.get(sel.key)?.length ?? 0}</Badge></h3>
                  {(byLayer.get(sel.key) ?? []).length ? (
                    <ul className="mt-2 space-y-2">
                      {byLayer.get(sel.key)!.map((s) => (
                        <li key={s.slug}><Link href={s.route} className="link text-sm font-medium">{s.name}</Link>{s.summary && <p className="line-clamp-2 text-xs text-muted">{s.summary}</p>}</li>
                      ))}
                    </ul>
                  ) : <p className="mt-2 text-sm text-muted">No published building systems are assigned to this layer yet.</p>}
                  <p className="mt-3 text-sm"><Link href={`/building-systems?layer=${sel.systemLayers[0]}`} className="link">Open in the Building Systems Library</Link></p>
                </>
              ) : (
                <>
                  <h2 id={`${ids}-sel`} className="text-base font-semibold">Select a layer</h2>
                  <p className="mt-1 text-sm text-muted">Click a volume or system element in the model, a band in the 2D diagram, or a layer in the table below to see the building systems it represents.</p>
                </>
              )}
            </div>
          </Card>
        </aside>
      </div>

      {/* Keyboard-accessible table of layers and systems */}
      <Card>
        <h2 className="text-base font-semibold">Layers and the building systems they represent</h2>
        <p className="mt-1 text-sm text-muted">The same information as the model, as a table. Systems come from the published Building Systems Library.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">System layers in the Building Systems Viewer and the building systems in each</caption>
            <thead><tr className="text-left text-xs text-muted"><th scope="col" className="py-1.5 pr-3 font-semibold">Layer</th><th scope="col" className="py-1.5 pr-3 font-semibold">How it is drawn</th><th scope="col" className="py-1.5 pr-3 font-semibold">Building systems</th><th scope="col" className="py-1.5 font-semibold"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {VIEWER_LAYERS.map((l) => (
                <tr key={l.key} className={cx("border-t border-line align-top", selected === l.key && "bg-accent-soft")}>
                  <th scope="row" className="py-2 pr-3 text-left font-medium"><span className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block size-3 rounded-sm" style={{ background: `var(${l.color})` }} />{l.label}</span>{!layers.includes(l.key) && <span className="block text-xs font-normal text-muted">Hidden</span>}</th>
                  <td className="py-2 pr-3 text-muted">{l.drawn}</td>
                  <td className="py-2 pr-3">{(byLayer.get(l.key) ?? []).length ? <ul className="flex flex-wrap gap-1.5">{byLayer.get(l.key)!.map((s) => <li key={s.slug}><Link href={s.route} className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-xs hover:border-accent">{s.name}</Link></li>)}</ul> : <span className="text-muted">—</span>}</td>
                  <td className="py-2"><button type="button" className={buttonClass("secondary", "sm")} aria-pressed={selected === l.key} onClick={() => { select(l.key); panelRef.current?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" }); }}>{selected === l.key ? "Selected" : "Select"}<span className="sr-only"> {l.label}</span></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
