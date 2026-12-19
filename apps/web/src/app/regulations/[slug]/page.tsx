import { Callout, Card } from "@atlas/ui";
import { ExternalLinkRow, detailMetadata, getList } from "@/components/content";
import { Facts, SecurityDetailPage } from "@/components/security/detail";
import { LinkList } from "@/components/security/list";
import { docTypeLabel } from "@/components/security/regs";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("regulatory_documents", (await params).slug); }
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

export default async function Page({ params }: P) {
  const { slug } = await params;
  return <SecurityDetailPage table="regulatory_documents" slug={slug} moduleHref="/regulations" skip={["relevant_controls", "regulatory_category"]}
    sections={[{ key: "scope", label: "Scope" }, { key: "applicable_organizations", label: "Who it applies to" }, { key: "general_responsibilities", label: "General responsibilities (summarised)" }, { key: "jurisdiction_note", label: "Jurisdiction and enforcement" }]}
    footnote="Standards are summarised in our own words, not reproduced. Obtain the full text from the publisher and confirm the current edition."
    notice={<Callout tone="caution" title="Not legal advice">An educational summary. Requirements change and depend on your circumstances and on what your jurisdiction has adopted: read the official text and consult qualified counsel. Completing anything in this Atlas does not establish legal compliance.</Callout>}
    before={(d) => (
      <Card className={/not currently enforceable|lapsed|expired|repealed|rescinded|vacated/i.test(d.legal_status ?? "") ? "!border-danger" : "!border-accent"}>
        <h2 className="text-base font-semibold">Current legal status</h2>
        <p className="mt-1 max-w-[80ch] text-[0.95rem]">{d.legal_status ?? "Status not recorded."}</p>
        <p className="mt-2 text-sm font-medium">Status last verified {d.last_verified ?? "— not yet verified"}.</p>
        <p className="text-xs text-muted">Confirm against the official source before relying on it.</p>
      </Card>
    )}
    after={async (d) => {
      const wanted = (d.details.relevant_controls ?? []) as string[];
      const [sec, safe] = wanted.length ? await Promise.all([getList("security_controls"), getList("safety_controls")]) : [{ items: [] }, { items: [] }];
      const controls = [...sec.items, ...safe.items].filter((c) => wanted.includes(c.slug));
      return <>
        {d.versions?.length ? (
          <Card>
            <h2 className="mb-2 text-base font-semibold">Version history</h2>
            <ol className="space-y-0 border-l-2 border-line pl-4 text-sm">
              {d.versions.map((v: any, i: number) => (
                <li key={i} className="relative pb-3 last:pb-0">
                  <span aria-hidden className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-accent" />
                  <p className="font-medium">{v.label}<span className="num ml-2 font-normal text-muted">{v.date ?? "Date not recorded"}</span></p>
                  {v.change_summary && <p className="text-muted">{v.change_summary}</p>}
                </li>
              ))}
            </ol>
          </Card>
        ) : null}
        <LinkList title="Related controls and safety topics" description="Atlas records that help organisations meet the intent of this document. Linking is editorial, not a compliance mapping." items={controls.map((c) => ({ href: c.route, label: c.name, meta: c.category ?? undefined }))} />
      </>;
    }}
    aside={(d) => (
      <Card>
        <h2 className="mb-2 text-base font-semibold">Document record</h2>
        <Facts items={[["Type", docTypeLabel(String(d.doc_type ?? ""))], ["Area", d.details.regulatory_category as string ?? d.category], ["Issuing authority", d.issuing_authority], ["Jurisdiction", d.jurisdiction], ["First published", d.publication_date ?? "—"], ["Latest revision", d.revision_date ?? "—"], ["Effective", d.effective_date ?? "—"],
          ["Official source", d.official_url ? <ExternalLinkRow href={d.official_url}>{host(d.official_url)}</ExternalLinkRow> : "No single official URL"]]} />
      </Card>
    )} />;
}
