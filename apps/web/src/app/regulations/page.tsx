import { Suspense } from "react";
import type { Metadata } from "next";
import { Badge, Callout, Loading } from "@atlas/ui";
import { getList } from "@/components/content";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { RegulationBrowser } from "@/components/security/RegulationBrowser";
import { type RegItem, jurisdictionGroup } from "@/components/security/regs";

export const metadata: Metadata = { title: "Regulations and Standards", description: "Laws, regulations, model codes, programs, voluntary standards and guidance relevant to U.S. commercial facilities, each with its legal status and the date that status was last verified." };

export default async function Page() {
  const list = await getList("regulatory_documents");
  const items: RegItem[] = list.items.map((i: any) => ({ slug: i.slug, name: i.name, route: i.route, summary: i.summary, category: i.category, doc_type: i.doc_type ?? "", jurisdiction: i.jurisdiction ?? "—",
    jurisdiction_group: jurisdictionGroup(i.jurisdiction ?? ""), legal_status: i.legal_status ?? null, last_verified: i.last_verified ?? null, issuing_authority: i.issuing_authority ?? null }));
  return (
    <div className="space-y-5">
      <PageHeader title="Regulations and Standards" crumbs={crumbsFor("/regulations")} badges={<><Badge>{items.length} documents</Badge><Badge tone="positive">Status-dated</Badge></>}
        description="The laws, regulations, model building and fire codes, programs, voluntary standards and guidance that shape accessibility, life safety, workplace safety, privacy, payment security, gaming, energy and resilience in commercial facilities. Every entry records its current legal status and when that status was last verified." />
      <Callout tone="caution" title="Not legal advice; standards are summarised, not reproduced">Summaries are educational. Model codes and standards bind only where a jurisdiction adopts or references them, and adoption varies by state and city. Standards are described in our own words, never reproduced; obtain the full text from the publisher. Nothing in the Atlas determines whether an organisation complies with any requirement.</Callout>
      <section aria-label="All documents">
        {items.length ? <Suspense fallback={<Loading label="Loading documents" />}><RegulationBrowser items={items} /></Suspense> : <p className="text-sm text-muted">No published documents yet.</p>}
      </section>
    </div>
  );
}
