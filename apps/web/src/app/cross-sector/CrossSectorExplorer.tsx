"use client";
import type { SourceRef } from "@atlas/types";
import { Badge, Callout, Card, CardTitle, SourceList, cx, humanize } from "@atlas/ui";
import { SankeyChart } from "@/components/charts";
import { useUrlState } from "@/lib/urlstate";

type Flow = { from: string; to: string; from_label: string; to_label: string; type: string; exchanged: string; description: string; direction: "to_commercial" | "from_commercial" };
type Profile = {
  relationship_classes?: string[]; strength?: string; economic_relationship?: string; services_exchanged?: string[]; resource_categories?: string[]; information_flows?: string[];
  operational_dependencies?: string[]; continuity_considerations?: string[]; resilience_practices?: string[]; relevant_standards?: string[]; research_references?: SourceRef[];
};
type Sector = { slug: string; name: string; number: number; srma: string; is_primary: boolean; flows: Flow[]; profile?: Profile; confidence?: string; evidence_status?: string; sources?: SourceRef[] };

const STRENGTH: Record<string, [string, "positive" | "accent" | "caution" | "neutral"]> = { direct: ["Direct dependency", "accent"], indirect: ["Indirect dependency", "neutral"], conditional: ["Conditional dependency", "caution"], weak: ["Weak dependency", "neutral"] };
const EVIDENCE: Record<string, [string, "positive" | "accent" | "caution"]> = { documented: ["Documented", "positive"], widely_accepted: ["Widely accepted", "accent"], editorial: ["Editorial judgement", "caution"], illustrative: ["Illustrative", "caution"] };
const LISTS: [keyof Profile, string][] = [
  ["services_exchanged", "Services and products exchanged"], ["resource_categories", "Resource categories"], ["information_flows", "Information flows"],
  ["operational_dependencies", "Operational dependencies"], ["continuity_considerations", "Continuity considerations"], ["resilience_practices", "Resilience practices"], ["relevant_standards", "Relevant standards and programs"],
];
const PRIMARY = "commercial-facilities";

export function CrossSectorExplorer({ sectors, note, sources }: { sectors: Sector[]; note: string; sources: SourceRef[] }) {
  const [s, set] = useUrlState({ sector: "" });
  const others = sectors.filter((x) => !x.is_primary);
  const sel = others.find((x) => x.slug === s.sector) ?? null;
  const shown = sel ? [sel] : others;
  // Left: sectors Commercial Facilities depend on. Right: sectors they serve. A sector can appear on both sides. Uniform widths.
  const nodes = [{ name: PRIMARY, label: "Commercial Facilities", depth: 1, slot: 0 }];
  const links: { source: string; target: string; value: number; sourceLabel: string; targetLabel: string; label: string }[] = [];
  for (const sec of shown) {
    const inn = sec.flows.filter((f) => f.direction === "to_commercial"), out = sec.flows.filter((f) => f.direction === "from_commercial");
    if (inn.length) { nodes.push({ name: `in:${sec.slug}`, label: sec.name, depth: 0, slot: 2 }); links.push({ source: `in:${sec.slug}`, target: PRIMARY, value: 1, sourceLabel: sec.name, targetLabel: "Commercial Facilities", label: inn.map((f) => f.exchanged).join("; ") }); }
    if (out.length) { nodes.push({ name: `out:${sec.slug}`, label: sec.name, depth: 2, slot: 1 }); links.push({ source: PRIMARY, target: `out:${sec.slug}`, value: 1, sourceLabel: "Commercial Facilities", targetLabel: sec.name, label: out.map((f) => f.exchanged).join("; ") }); }
  }
  const p = sel?.profile;
  return (
    <div className="space-y-5">
      <div role="group" aria-label="Choose a sector" className="no-print flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={!sel} onClick={() => set({ sector: "" })} className={chip(!sel)}>All sectors</button>
        {others.map((x) => <button key={x.slug} type="button" aria-pressed={sel?.slug === x.slug} onClick={() => set({ sector: sel?.slug === x.slug ? "" : x.slug })} className={chip(sel?.slug === x.slug)}>{x.name}</button>)}
      </div>
      {s.sector && !sel && <p className="text-sm text-caution">No sector profile is called &ldquo;{s.sector}&rdquo;; showing all sectors.</p>}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card>
          <CardTitle sub="Left: sectors Commercial Facilities depend on. Right: sectors they serve. Select a band or sector for its profile. Band widths are uniform and represent no quantity.">{sel ? `Commercial Facilities and ${sel.name}` : "Dependencies in both directions"}</CardTitle>
          {links.length ? <SankeyChart title={sel ? `Dependencies between Commercial Facilities and the ${sel.name} sector` : "Commercial Facilities cross-sector dependencies"} nodes={nodes} links={links} height={sel ? 240 : 560}
            onSelect={(kind, id) => { const slug = (kind === "edge" ? id.split(">").find((x) => x !== PRIMARY) ?? "" : id).replace(/^(in|out):/, ""); if (slug && slug !== PRIMARY) set({ sector: slug }); }} />
            : <p className="py-8 text-center text-sm text-muted">No flows are recorded for this sector.</p>}
        </Card>
        <Card aria-live="polite">
          {sel ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs text-muted">Sector {String(sel.number).padStart(2, "0")} of 16</p>
                <h2 className="text-lg font-semibold">{sel.name}</h2>
                <p className="mt-1 text-xs text-muted">Sector Risk Management Agency: {sel.srma}</p>
                <p className="mt-2 flex flex-wrap gap-1.5">
                  {p?.strength && <Badge tone={STRENGTH[p.strength]?.[1] ?? "neutral"}>{STRENGTH[p.strength]?.[0] ?? humanize(p.strength)}</Badge>}
                  {sel.evidence_status && <Badge tone={EVIDENCE[sel.evidence_status]?.[1] ?? "caution"}>{EVIDENCE[sel.evidence_status]?.[0] ?? humanize(sel.evidence_status)}</Badge>}
                  {sel.confidence && <Badge>Confidence: {sel.confidence}</Badge>}
                  {p?.relationship_classes?.map((c) => <Badge key={c}>{humanize(c)}</Badge>)}
                </p>
              </div>
              {(["to_commercial", "from_commercial"] as const).map((dir) => {
                const fs = sel.flows.filter((f) => f.direction === dir);
                return fs.length ? (
                  <section key={dir}>
                    <h3 className="text-sm font-semibold">{dir === "to_commercial" ? `Inbound: what Commercial Facilities receive from ${sel.name}` : `Outbound: what Commercial Facilities provide to ${sel.name}`}</h3>
                    <ul className="mt-1.5 space-y-2 text-sm">{fs.map((f, i) => <li key={i} className="rounded-md border border-line p-2.5"><p className="font-medium">{f.exchanged}</p><p className="mt-0.5 text-muted">{f.description}</p></li>)}</ul>
                  </section>
                ) : null;
              })}
              {p?.economic_relationship && <section><h3 className="text-sm font-semibold">Economic relationship</h3><p className="mt-1 text-sm">{p.economic_relationship}</p></section>}
              {p && LISTS.map(([k, title]) => { const v = p[k] as string[] | undefined; return v?.length ? <section key={k}><h3 className="text-sm font-semibold">{title}</h3><ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">{v.map((x) => <li key={x}>{x}</li>)}</ul></section> : null; })}
              {p?.research_references?.length ? <SourceList title="Research and references" sources={p.research_references} /> : null}
              {sel.sources?.length ? <SourceList title="Sources" sources={sel.sources} /> : null}
              {!p && <p className="text-sm text-muted">No profile is published for this sector yet.</p>}
            </div>
          ) : (
            <div>
              <h2 className="text-base font-semibold">The sixteen sectors</h2>
              <p className="mt-1 text-sm text-muted">Commercial Facilities is one of sixteen critical infrastructure sectors designated in U.S. national policy. Choose one to see what flows in each direction and how the dependency is managed.</p>
              <ol className="mt-3 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2 xl:grid-cols-1">
                {sectors.map((x) => <li key={x.slug}>{x.is_primary ? <span className="font-semibold">{String(x.number).padStart(2, "0")} {x.name} <span className="text-xs font-normal text-muted">(this Atlas)</span></span>
                  : <button type="button" className="link text-left" onClick={() => set({ sector: x.slug })}>{String(x.number).padStart(2, "0")} {x.name}</button>}
                  {x.profile?.strength && <span className="ml-1.5 text-xs text-muted">· {STRENGTH[x.profile.strength]?.[0].toLowerCase() ?? x.profile.strength}</span>}</li>)}
              </ol>
            </div>
          )}
        </Card>
      </div>
      <Callout title="Scope">{note} Relationships are editorial summaries of widely documented, sector-level dependencies, each labelled with its evidence status and confidence.</Callout>
      <Card><SourceList sources={sources} /></Card>
    </div>
  );
}
const chip = (on: boolean) => cx("rounded-full border px-2.5 py-1 text-xs font-medium", on ? "border-transparent bg-accent text-accent-fg" : "border-line bg-surface text-muted hover:text-fg");
