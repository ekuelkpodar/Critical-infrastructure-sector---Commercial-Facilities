import Link from "next/link";
import { Card } from "@atlas/ui";
import { ContentDetailPage, detailMetadata } from "@/components/content";
import { api } from "@/lib/api";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("industry_categories", (await params).slug); }
export default async function Page({ params }: P) {
  const { slug } = await params;
  const ind = await api<any>("/industries").catch(() => null);
  const known = new Set<string>((ind?.industries ?? []).map((i: any) => i.code));
  return <ContentDetailPage table="industry_categories" slug={slug} moduleHref="/industries" order={["role", "relationship_to_sector", "examples"]}
    notice={<p className="text-sm"><Link className="link" href="/ecosystem">All supporting industry categories</Link></p>}
    after={(d) => d.crosswalk?.length ? (
      <Card>
        <h2 className="mb-2 text-base font-semibold">NAICS cross-reference</h2>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full text-sm">
            <caption className="sr-only">NAICS codes cross-referenced to {d.name}</caption>
            <thead className="bg-surface-2 text-left text-xs text-muted"><tr><th scope="col" className="px-3 py-1.5">Code</th><th scope="col" className="px-3 py-1.5">Title</th><th scope="col" className="px-3 py-1.5">Note</th></tr></thead>
            <tbody>{d.crosswalk.map((c: any) => (
              <tr key={c.code} className="border-t border-line">
                <td className="px-3 py-1.5 align-top font-mono">{known.has(c.code) ? <Link className="link" href={`/industries/${c.code}`}>{c.code}</Link> : c.code}</td>
                <td className="px-3 py-1.5 align-top">{c.title}<span className="block text-xs text-muted">{c.system.replace("NAICS", "NAICS ")}</span></td>
                <td className="px-3 py-1.5 align-top text-muted">{c.note}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">Cross-references are editorial: these codes also contain activity unrelated to commercial facilities, and their statistics are kept separate from subsector totals.</p>
      </Card>
    ) : null} />;
}
