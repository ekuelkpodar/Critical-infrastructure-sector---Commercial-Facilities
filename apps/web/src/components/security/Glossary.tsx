"use client";
import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { Link2, Search, X } from "lucide-react";
import { Badge, EmptyState, cx, inputClass } from "@atlas/ui";
import { useUrlState } from "@/lib/urlstate";

export type GlossaryTerm = {
  slug: string; name: string; category: string | null; summary: string | null; definition: string | null; plain_language: string | null;
  links: { href: string; label: string }[]; sources: { name: string; url: string | null }[];
};

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const letterOf = (name: string) => { const c = name.trim().charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : "#"; };
const chip = (on: boolean) => cx("rounded-full border px-2.5 py-1 text-xs font-medium", on ? "border-transparent bg-accent text-accent-fg" : "border-line bg-surface text-muted hover:text-fg");

/** Searchable A-Z glossary. `?term=<slug>` scrolls to and highlights a term; `?q=` and `?cat=` keep the filter shareable. */
export function Glossary({ terms }: { terms: GlossaryTerm[] }) {
  const [st, set] = useUrlState({ q: "", cat: "", term: "" });
  const sorted = useMemo(() => [...terms].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })), [terms]);
  const cats = useMemo(() => Array.from(new Set(terms.map((t) => t.category).filter(Boolean) as string[])).sort(), [terms]);
  const shown = useMemo(() => {
    const q = st.q.trim().toLowerCase();
    return sorted.filter((t) => t.slug === st.term || ((!st.cat || t.category === st.cat)
      && (!q || `${t.name} ${t.summary ?? ""} ${t.definition ?? ""} ${t.plain_language ?? ""}`.toLowerCase().includes(q))));
  }, [sorted, st.q, st.cat, st.term]);
  const groups = useMemo(() => {
    const m = new Map<string, GlossaryTerm[]>();
    for (const t of shown) { const l = letterOf(t.name); m.set(l, [...(m.get(l) ?? []), t]); }
    return [...m.entries()].sort(([a], [b]) => (a === "#" ? -1 : b === "#" ? 1 : a.localeCompare(b)));
  }, [shown]);
  const present = new Set(groups.map(([l]) => l));
  const scrolled = useRef<string>("");

  useEffect(() => {
    if (!st.term || scrolled.current === st.term) return;
    const el = document.getElementById(`term-${st.term}`);
    if (el) { scrolled.current = st.term; el.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true }); }
  }, [st.term, groups]);

  const unknownTerm = st.term && !terms.some((t) => t.slug === st.term);
  return (
    <div>
      <div className="no-print sticky top-14 z-10 -mx-1 mb-4 space-y-3 bg-bg/95 px-1 py-2 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative block w-full max-w-md">
            <span className="sr-only">Search the glossary</span>
            <Search size={15} aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input className={cx(inputClass, "pl-8")} type="search" placeholder={`Search ${terms.length} terms…`} value={st.q} onChange={(e) => set({ q: e.target.value })} />
          </label>
          {st.term && <button type="button" onClick={() => { scrolled.current = ""; set({ term: "" }); }} className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs text-muted hover:text-fg"><X size={12} aria-hidden />Clear highlighted term</button>}
        </div>
        <nav aria-label="Glossary A to Z">
          <ul className="flex flex-wrap gap-1">
            {LETTERS.map((l) => (
              <li key={l}>{present.has(l)
                ? <a href={`#letter-${l}`} className="inline-flex h-7 w-7 items-center justify-center rounded border border-line text-xs font-semibold hover:border-accent hover:text-accent">{l}</a>
                : <span aria-hidden className="inline-flex h-7 w-7 items-center justify-center text-xs text-muted/50">{l}</span>}</li>
            ))}
          </ul>
        </nav>
      </div>
      {cats.length > 1 && (
          <div role="group" aria-label="Topic" className="no-print mb-4 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-medium text-muted">Topic</span>
            <button type="button" aria-pressed={!st.cat} onClick={() => set({ cat: "" })} className={chip(!st.cat)}>All</button>
            {cats.map((c) => <button key={c} type="button" aria-pressed={st.cat === c} onClick={() => set({ cat: st.cat === c ? "" : c })} className={chip(st.cat === c)}>{c}</button>)}
          </div>
        )}
      {unknownTerm && <p role="alert" className="mb-3 text-sm text-muted">The term “{st.term}” is not in the published glossary.</p>}
      <p role="status" aria-live="polite" className="mb-3 text-xs text-muted">Showing {shown.length} of {terms.length} terms</p>
      {shown.length === 0 ? <EmptyState title="No terms match">Clear the search or choose another topic.</EmptyState> : (
        <div className="space-y-6">
          {groups.map(([letter, ts]) => (
            <section key={letter} aria-labelledby={`letter-${letter}`}>
              <h2 id={`letter-${letter}`} className="scroll-mt-40 border-b border-line pb-1 text-lg font-semibold">{letter}</h2>
              <dl className="mt-2 divide-y divide-line">
                {ts.map((t) => {
                  const on = st.term === t.slug;
                  return (
                    <div key={t.slug} id={`term-${t.slug}`} tabIndex={-1} className={cx("scroll-mt-40 rounded-md px-3 py-3 outline-none", on && "bg-highlight-soft ring-2 ring-highlight")}>
                      <dt className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{t.name}</span>
                        {t.category && <Badge>{t.category}</Badge>}
                        <Link href={`/glossary?term=${t.slug}`} scroll={false} onClick={() => { scrolled.current = ""; }} className="ml-auto inline-flex items-center gap-1 text-xs text-muted hover:text-accent" aria-label={`Link to ${t.name}`}><Link2 size={12} aria-hidden />Link</Link>
                      </dt>
                      <dd className="mt-1 max-w-[80ch] space-y-1.5 text-[0.95rem]">
                        <p>{t.definition ?? t.summary ?? "—"}</p>
                        {t.plain_language && t.plain_language !== t.definition && <p className="text-sm text-muted"><span className="font-medium text-fg">In plain language: </span>{t.plain_language}</p>}
                        {t.links.length > 0 && <p className="text-sm">See also: {t.links.map((l, i) => <span key={l.href}>{i > 0 && " · "}<Link href={l.href} className="link">{l.label}</Link></span>)}</p>}
                        {t.sources.length > 0 && <p className="text-xs text-muted">Source: {t.sources.map((s, i) => <span key={s.name}>{i > 0 && "; "}{s.url ? <a href={s.url} className="link" target="_blank" rel="noreferrer noopener">{s.name}</a> : s.name}</span>)}</p>}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
