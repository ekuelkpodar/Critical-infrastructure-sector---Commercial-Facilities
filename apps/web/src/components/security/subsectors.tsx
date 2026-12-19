import Link from "next/link";
import { SUBSECTORS } from "@/lib/nav";

export const subsectorName = (slug: string) => SUBSECTORS.find((s) => s.slug === slug)?.name ?? slug.replace(/-/g, " ");

/** Links to the subsector dashboards a record is relevant to. Renders nothing when the list is empty. */
export function SubsectorLinks({ slugs, title = "Relevant subsectors" }: { slugs?: string[] | null; title?: string }) {
  if (!slugs?.length) return null;
  const all = slugs.length === SUBSECTORS.length;
  return (
    <div>
      <h2 className="mb-1.5 text-base font-semibold">{title}</h2>
      {all && <p className="mb-1.5 text-xs text-muted">Relevant to all eight Commercial Facilities subsectors.</p>}
      <ul className="flex flex-wrap gap-1.5">
        {slugs.map((s) => <li key={s}><Link href={`/subsectors/${s}`} className="inline-block rounded-full border border-line px-2.5 py-0.5 text-xs hover:border-accent">{subsectorName(s)}</Link></li>)}
      </ul>
    </div>
  );
}
