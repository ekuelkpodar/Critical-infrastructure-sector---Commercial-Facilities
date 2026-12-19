import Link from "next/link";
import type { ReactNode } from "react";
import { SUBSECTORS } from "@/lib/nav";
import { getList } from "@/components/content";

export type Ref = { name: string; route: string };
export type RefMap = Map<string, Ref>;

/** Slug -> {name, route} for every published record of a table. Unknown slugs are simply absent. */
export async function refMap(table: string): Promise<RefMap> {
  const list = await getList(table).catch(() => null);
  return new Map((list?.items ?? []).map((i) => [i.slug, { name: i.name, route: i.route }]));
}

export const SUBSECTOR_NAME: Record<string, string> = Object.fromEntries(SUBSECTORS.map((s) => [s.slug, s.name]));
export const subsectorFacetValues = SUBSECTORS.map((s) => ({ value: s.slug, label: s.name }));

const chip = "inline-block rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-xs font-medium";

/**
 * Render a list of slugs as linked chips. A slug is linked only when it resolves to a published record in one of
 * the maps (first match wins), so there are never dead links; unresolved slugs are shown as plain text.
 */
export function SlugChips({ slugs, maps, label }: { slugs: unknown; maps: RefMap[]; label?: string }) {
  const list = Array.isArray(slugs) ? (slugs as string[]) : [];
  if (!list.length) return <span className="text-sm text-muted">—</span>;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={label}>
      {list.map((s) => {
        const ref = maps.map((m) => m.get(s)).find(Boolean);
        return <li key={s}>{ref ? <Link href={ref.route} className={`${chip} hover:border-accent`}>{ref.name}</Link> : <span className={`${chip} text-muted`}>{s.replace(/-/g, " ")}</span>}</li>;
      })}
    </ul>
  );
}

export function SubsectorChips({ slugs }: { slugs: unknown }) {
  const list = Array.isArray(slugs) ? (slugs as string[]) : [];
  if (!list.length) return <span className="text-sm text-muted">—</span>;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Subsectors">
      {list.map((s) => <li key={s}>{SUBSECTOR_NAME[s] ? <Link href={`/subsectors/${s}`} className={`${chip} hover:border-accent`}>{SUBSECTOR_NAME[s]}</Link> : <span className={`${chip} text-muted`}>{s}</span>}</li>)}
    </ul>
  );
}

export function ChipSection({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2 className="mb-1.5 text-base font-semibold">{title}</h2>{children}</section>;
}

/** Turn a list of strings into a bulleted list; returns null when empty. */
export function Bullets({ items }: { items: unknown }) {
  const list = Array.isArray(items) ? (items as string[]) : [];
  if (!list.length) return null;
  return <ul className="max-w-[75ch] list-disc space-y-1 pl-5 text-[0.95rem]">{list.map((x, i) => <li key={i}>{x}</li>)}</ul>;
}

export { SYSTEM_LAYERS, TECH_LAYERS } from "./layers";
