"use client";
import { useMemo } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Badge, EmptyState, cx, inputClass } from "@atlas/ui";
import { useUrlState } from "@/lib/urlstate";
import { GROUP_ORDER, type RegItem, docTypeLabel } from "./regs";

export function RegulationBrowser({ items }: { items: RegItem[] }) {
  const [st, set] = useUrlState({ q: "", type: "", jur: "", area: "" });
  const types = useMemo(() => Array.from(new Set(items.map((i) => i.doc_type))).sort((a, b) => docTypeLabel(a).localeCompare(docTypeLabel(b))), [items]);
  const jurs = useMemo(() => GROUP_ORDER.filter((g) => items.some((i) => i.jurisdiction_group === g)), [items]);
  const areas = useMemo(() => Array.from(new Set(items.map((i) => i.category).filter(Boolean) as string[])).sort(), [items]);
  const shown = useMemo(() => {
    const q = st.q.trim().toLowerCase();
    return items.filter((i) => (!st.type || i.doc_type === st.type) && (!st.jur || i.jurisdiction_group === st.jur) && (!st.area || i.category === st.area)
      && (!q || `${i.name} ${i.summary ?? ""} ${i.issuing_authority ?? ""} ${i.jurisdiction}`.toLowerCase().includes(q)));
  }, [items, st]);
  const facet = (label: string, key: "type" | "jur" | "area", values: string[], fmt: (v: string) => string = (v) => v) => values.length > 1 && (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-xs font-medium text-muted">{label}</span>
      <button type="button" aria-pressed={!st[key]} onClick={() => set({ [key]: "" })} className={chip(!st[key])}>All</button>
      {values.map((v) => <button key={v} type="button" aria-pressed={st[key] === v} onClick={() => set({ [key]: st[key] === v ? "" : v })} className={chip(st[key] === v)}>{fmt(v)}</button>)}
    </div>
  );
  return (
    <div>
      <div className="no-print mb-4 space-y-3">
        <label className="relative block max-w-md">
          <span className="sr-only">Filter regulations and standards</span>
          <Search size={15} aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className={cx(inputClass, "pl-8")} type="search" placeholder={`Filter ${items.length} documents…`} value={st.q} onChange={(e) => set({ q: e.target.value })} />
        </label>
        {facet("Type", "type", types, docTypeLabel)}
        {facet("Jurisdiction", "jur", jurs)}
        {facet("Area", "area", areas)}
      </div>
      <p role="status" aria-live="polite" className="mb-2 text-xs text-muted">Showing {shown.length} of {items.length} documents</p>
      {shown.length === 0 ? <EmptyState title="No documents match">Clear a filter or try a different term.</EmptyState> : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {shown.map((i) => (
            <li key={i.slug}>
              <Link href={i.route} className="group flex h-full flex-col rounded-lg border border-line bg-surface p-4 hover:border-accent">
                <span className="font-semibold group-hover:text-accent">{i.name}</span>
                <span className="mt-1 flex flex-wrap gap-1.5"><Badge tone="accent">{docTypeLabel(i.doc_type)}</Badge>{i.category && <Badge>{i.category}</Badge>}</span>
                <span className="mt-2 rounded-md bg-surface-2 p-2.5 text-sm">
                  <span className="block text-xs font-semibold uppercase tracking-wide text-muted">Legal status</span>
                  <span className="line-clamp-3">{i.legal_status ?? "Status not recorded."}</span>
                  <span className="mt-1 block text-xs text-muted">Last verified {i.last_verified ?? "— not yet verified"}</span>
                </span>
                <span className="mt-2 text-xs text-muted">{i.jurisdiction}</span>
                {i.issuing_authority && <span className="mt-0.5 text-xs text-muted">{i.issuing_authority}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
const chip = (on: boolean) => cx("rounded-full border px-2.5 py-1 text-xs font-medium", on ? "border-transparent bg-accent text-accent-fg" : "border-line bg-surface text-muted hover:text-fg");
