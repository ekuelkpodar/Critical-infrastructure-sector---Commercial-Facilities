import Link from "next/link";
import { Card, DefinitionList } from "@atlas/ui";
import { ContentDetailPage, ExternalLinkRow, detailMetadata, getList } from "@/components/content";
import { subsectorName } from "@/components/intelligence/shared";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("organizations", (await params).slug); }
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

export default async function Page({ params }: P) {
  const { slug } = await params;
  const [cats, orgs] = await Promise.all([getList("organization_categories").catch(() => null), getList("organizations").catch(() => null)]);
  const parentOf = (p: string) => orgs?.items.find((o) => o.slug === p);
  const catSlug = (name: string) => cats?.items.find((c) => c.name === name)?.slug;
  return <ContentDetailPage table="organizations" slug={slug} moduleHref="/organizations" order={["role_in_sector", "programs_and_resources"]} skip={["relevant_subsectors", "educational_resources"]}
    after={(d) => d.details.educational_resources?.length ? (
      <Card>
        <h2 className="mb-2 text-base font-semibold">Educational resources</h2>
        <ul className="space-y-1">{(d.details.educational_resources as string[]).map((u) => <li key={u}>{/^https?:\/\//.test(u) ? <ExternalLinkRow href={u}>{host(u)}</ExternalLinkRow> : <span className="text-sm">{u}</span>}</li>)}</ul>
      </Card>
    ) : null}
    aside={(d) => (
      <Card>
        <h2 className="mb-2 text-base font-semibold">Profile</h2>
        <DefinitionList items={[
          ["Type", d.org_type ? (catSlug(d.org_type) ? <Link className="link" href={`/organizations?type=${catSlug(d.org_type)}`}>{d.org_type}</Link> : d.org_type) : null],
          ["Headquarters", d.hq_country],
          ["Parent", d.parent ? (parentOf(d.parent) ? <Link className="link" href={parentOf(d.parent)!.route}>{parentOf(d.parent)!.name}</Link> : d.parent) : null],
          ["Official site", d.website ? <ExternalLinkRow href={d.website}>{host(d.website)}</ExternalLinkRow> : null],
          ["Subsectors", (d.details.relevant_subsectors as string[] | undefined)?.length ? <span className="flex flex-wrap gap-1">{(d.details.relevant_subsectors as string[]).map((s) => <Link key={s} href={`/subsectors/${s}`} className="rounded-full border border-line px-2 py-0.5 text-xs hover:border-accent">{subsectorName(s)}</Link>)}</span> : null],
        ]} />
        <p className="mt-3 text-xs text-muted">Summarised from public information. Inclusion is not an endorsement, and nothing here describes the organization&rsquo;s security or safety posture.</p>
      </Card>
    )} />;
}
