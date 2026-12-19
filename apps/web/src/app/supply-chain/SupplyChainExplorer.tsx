"use client";
import { useMemo } from "react";
import Link from "next/link";
import { Badge, Callout, Card, CardTitle, DataTable, cx } from "@atlas/ui";
import { SankeyChart } from "@/components/charts";
import { useUrlState } from "@/lib/urlstate";

type Layer = "inputs" | "services" | "facilities" | "channels" | "customers";
type Node = { key: string; label: string; layer: Layer; description: string };
type LinkT = { from: string; to: string; from_label: string; to_label: string; exchanged: string; description: string; confidence: string; evidence_status: string; sources: { slug: string; name: string; url: string | null }[] };
type Strategy = { slug: string; name: string; summary: string; details: { how_it_helps?: string; tradeoffs?: string | string[]; examples?: string[] } };

const LAYERS: { key: Layer; label: string; slot: number }[] = [
  { key: "inputs", label: "Inputs", slot: 3 }, { key: "services", label: "Services", slot: 2 }, { key: "facilities", label: "Facilities", slot: 0 },
  { key: "channels", label: "Channels", slot: 6 }, { key: "customers", label: "Customers", slot: 1 },
];
const EVIDENCE: Record<string, [string, "positive" | "accent" | "caution"]> = { documented: ["Documented", "positive"], widely_accepted: ["Widely accepted", "accent"], illustrative: ["Illustrative", "caution"] };
const ev = (s: string) => EVIDENCE[s] ?? [s.replace(/_/g, " "), "caution" as const];

export function SupplyChainExplorer({ data }: { data: { nodes: Node[]; links: LinkT[]; strategies: Strategy[]; note: string; quantitative_status: string } }) {
  const [s, set] = useUrlState({ focus: "" });
  const byKey = useMemo(() => new Map(data.nodes.map((n) => [n.key, n])), [data.nodes]);
  const chain = useMemo(() => {
    let links = data.links;
    if (s.focus && byKey.has(s.focus)) links = links.filter((l) => l.from === s.focus || l.to === s.focus);
    // A Sankey must be acyclic: keep links in order and drop any that would close a loop (they stay in the table below).
    const adj = new Map<string, string[]>(); const kept: LinkT[] = [];
    const reaches = (a: string, b: string, seen = new Set<string>()): boolean => a === b || (!seen.has(a) && (seen.add(a), (adj.get(a) ?? []).some((n) => reaches(n, b, seen))));
    for (const l of links) { if (l.from === l.to || reaches(l.to, l.from)) continue; adj.set(l.from, [...(adj.get(l.from) ?? []), l.to]); kept.push(l); }
    const used = new Set(kept.flatMap((l) => [l.from, l.to]));
    const depth = (k: Layer) => LAYERS.findIndex((x) => x.key === k);
    return {
      nodes: data.nodes.filter((n) => used.has(n.key)).map((n) => ({ name: n.key, label: n.label, depth: depth(n.layer), slot: LAYERS.find((x) => x.key === n.layer)?.slot ?? 7 })),
      // Uniform widths: every link has the same value, so band thickness implies no quantity.
      links: kept.map((l) => ({ source: l.from, target: l.to, value: 1, label: `${l.exchanged} · ${ev(l.evidence_status)[0]} · confidence ${l.confidence}`, sourceLabel: l.from_label, targetLabel: l.to_label })),
      dropped: links.length - kept.length,
    };
  }, [data, byKey, s.focus]);
  const focus = s.focus ? byKey.get(s.focus) ?? null : null;
  const related = focus ? data.links.filter((l) => l.from === focus.key || l.to === focus.key) : [];

  return (
    <div className="space-y-5">
      <Callout title="What this diagram is, and is not">{data.note} {data.quantitative_status} Nothing here describes the suppliers or customers of any named company or facility.</Callout>
      <div role="group" aria-label="Focus on a category" className="no-print space-y-2">
        {LAYERS.map((ly) => (
          <div key={ly.key} className="flex flex-wrap items-center gap-1.5">
            <span className="w-20 shrink-0 text-xs font-medium text-muted">{ly.label}</span>
            {data.nodes.filter((n) => n.layer === ly.key).map((n) => <button key={n.key} type="button" aria-pressed={s.focus === n.key} onClick={() => set({ focus: s.focus === n.key ? "" : n.key })} className={chip(s.focus === n.key)}>{n.label}</button>)}
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardTitle sub="Left to right: inputs, services, facilities, channels and customers. Select a block or band to focus on it. All bands have the same width."
            action={focus ? <button type="button" className="rounded border border-line px-2 py-1 text-sm" onClick={() => set({ focus: "" })}>Show the whole chain</button> : undefined}>{focus ? `Dependencies around: ${focus.label}` : "How commercial facilities are supplied and reach their customers"}</CardTitle>
          {chain.links.length ? <SankeyChart title="Commercial Facilities supply and service dependencies by category" nodes={chain.nodes} links={chain.links} height={focus ? 340 : 680}
            onSelect={(kind, id) => set({ focus: kind === "node" ? (id === s.focus ? "" : id) : id.split(">")[s.focus === id.split(">")[1] ? 0 : 1] })} />
            : <p className="py-8 text-center text-sm text-muted">No relationships are recorded for this category.</p>}
          {chain.dropped > 0 && <p className="mt-2 text-xs text-muted">{chain.dropped} relationship{chain.dropped > 1 ? "s" : ""} that would loop back are listed in the table below instead of the diagram.</p>}
        </Card>
        <Card aria-live="polite">
          {focus ? (
            <div>
              <Badge>{LAYERS.find((x) => x.key === focus.layer)?.label ?? focus.layer}</Badge>
              <h2 className="mt-1.5 text-lg font-semibold">{focus.label}</h2>
              <p className="mt-1 text-sm text-muted">{focus.description}</p>
              <h3 className="mt-3 text-sm font-semibold">Relationships ({related.length})</h3>
              <ul className="mt-1.5 max-h-[32rem] space-y-2 overflow-y-auto pr-1 text-sm">
                {related.map((l, i) => (
                  <li key={i} className="rounded-md border border-line p-2.5">
                    <p className="font-medium">{l.from_label} → {l.to_label}</p>
                    <p className="text-xs text-muted">{l.exchanged}</p>
                    <p className="mt-1">{l.description}</p>
                    <p className="mt-1.5 flex flex-wrap gap-1.5"><Badge tone={ev(l.evidence_status)[1]}>{ev(l.evidence_status)[0]}</Badge><Badge>Confidence: {l.confidence}</Badge></p>
                    {l.sources.length > 0 && <p className="mt-1 text-xs text-muted">Evidence: {l.sources.map((x, n) => <span key={x.slug}>{n > 0 && ", "}{x.url ? <a className="link" href={x.url} target="_blank" rel="noreferrer noopener">{x.name}</a> : x.name}</span>)}</p>}
                  </li>
                ))}
              </ul>
            </div>
          ) : <div><h2 className="text-base font-semibold">Select a category</h2><p className="mt-1 text-sm text-muted">Choose a block in the diagram or a category above to see what flows in and out of it, with the evidence status, confidence and sources for each relationship.</p>
            <dl className="mt-3 space-y-1.5 text-sm">{Object.entries(EVIDENCE).filter(([k]) => data.links.some((l) => l.evidence_status === k)).map(([k, [lab, tone]]) => <div key={k} className="flex gap-2"><dt><Badge tone={tone}>{lab}</Badge></dt><dd className="text-muted">{data.links.filter((l) => l.evidence_status === k).length} relationships</dd></div>)}</dl></div>}
        </Card>
      </div>

      <section aria-labelledby="strategies">
        <h2 id="strategies" className="text-lg font-semibold">Supply chain resilience strategies</h2>
        <p className="mb-3 mt-1 text-sm text-muted">General, defensive strategies with their trade-offs. Experiment with them on a fictional network in the <Link className="link" href="/simulation">Simulation Laboratory</Link>.</p>
        {data.strategies.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {data.strategies.map((st) => {
              const trade = Array.isArray(st.details.tradeoffs) ? st.details.tradeoffs : st.details.tradeoffs ? [st.details.tradeoffs] : [];
              return (
                <li key={st.slug} className="flex flex-col rounded-lg border border-line bg-surface p-4">
                  <h3 className="font-semibold"><Link className="hover:text-accent" href={`/resilience/${st.slug}`}>{st.name}</Link></h3>
                  <p className="mt-1 text-sm text-muted">{st.summary}</p>
                  {st.details.how_it_helps && <p className="mt-2 text-sm"><span className="font-medium">How it helps: </span>{st.details.how_it_helps}</p>}
                  {trade.length > 0 && <p className="mt-1 text-sm"><span className="font-medium">Trade-offs: </span>{trade.join(" ")}</p>}
                  {st.details.examples && st.details.examples.length > 0 && <details className="mt-2 text-sm"><summary className="cursor-pointer text-accent">Examples</summary><ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted">{st.details.examples.map((t) => <li key={t}>{t}</li>)}</ul></details>}
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-muted">No supply chain strategies are published yet.</p>}
      </section>

      <Card>
        <CardTitle sub="Every relationship, with its evidence status and confidence">All relationships</CardTitle>
        <DataTable caption="Supply chain relationships" rows={data.links} pageSize={15} dense columns={[
          { key: "from_label", header: "From" }, { key: "to_label", header: "To" }, { key: "exchanged", header: "What flows" },
          { key: "evidence_status", header: "Evidence", cell: (l) => <Badge tone={ev(l.evidence_status)[1]}>{ev(l.evidence_status)[0]}</Badge>, value: (l) => l.evidence_status }, { key: "confidence", header: "Confidence" },
        ]} />
      </Card>
    </div>
  );
}
const chip = (on: boolean) => cx("rounded-full border px-2.5 py-1 text-xs font-medium", on ? "border-transparent bg-accent text-accent-fg" : "border-line bg-surface text-muted hover:text-fg");
