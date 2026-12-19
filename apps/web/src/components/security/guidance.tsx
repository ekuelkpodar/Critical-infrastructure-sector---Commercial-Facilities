import type { ReactNode } from "react";
import Link from "next/link";
import type { ContentListItem } from "@atlas/types";
import { Badge, Callout, Card } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { getList } from "@/components/content";
import { BowTie, ContinuityLifecycle, DependencyTiers, EmergencyManagementCycle, LayeredDefense, PrivacyLifecycle, ResilienceCurve } from "@/components/SafetyDiagrams";
import { ContentBrowser } from "@/components/ContentBrowser";
import { SecurityDetailPage } from "./detail";
import { LinkList, ModuleList } from "./list";

export type GuidanceModuleKey = "physical-security" | "emergency-preparedness" | "business-continuity" | "resilience" | "privacy";

type Related = { table: string; categories: string[]; title: string; description: string; more: { href: string; label: string } };
type ModuleConfig = {
  href: string; title: string; description: string; notice: ReactNode; detailNotice: ReactNode; diagrams: ReactNode[]; related: Related[];
};

export const GUIDANCE: Record<GuidanceModuleKey, ModuleConfig> = {
  "physical-security": {
    href: "/physical-security", title: "Physical Security",
    description: "Governance and protective principles for commercial facilities - hotels, venues, stores, offices, casinos and outdoor events - that must stay open and welcoming to the public while protecting people, property and operations.",
    notice: <Callout title="Governance and principles only">This module covers how organisations govern and think about protective security. It does not describe the security of any real site and contains no layouts, camera or guard positions, vulnerabilities or ways to defeat protective measures. Adapt the principles with qualified security professionals and local law enforcement.</Callout>,
    detailNotice: <Callout title="General good practice">Principles and prompts for organisations to adapt with qualified security professionals. Not a site-specific plan, not a vulnerability assessment and not a compliance checklist.</Callout>,
    diagrams: [<LayeredDefense key="l" variant="physical" />, <BowTie key="b" />],
    related: [
      { table: "safety_controls", categories: ["Public safety", "Event safety"], title: "Related public safety topics", description: "Crowd, event and public safety topics that work alongside protective security.", more: { href: "/public-safety", label: "All public safety topics" } },
      { table: "regulatory_documents", categories: ["Security and resilience programs", "Emergency management"], title: "Related programs and frameworks", description: "Status-dated programs and frameworks relevant to protective security.", more: { href: "/regulations", label: "All regulations and standards" } },
    ],
  },
  "emergency-preparedness": {
    href: "/emergency", title: "Emergency Preparedness",
    description: "All-hazards planning for commercial facilities: emergency plans, protective actions, communication with guests and tenants, coordination with public agencies, training and exercises, and the move into recovery.",
    notice: <Callout title="Education, not an emergency plan">Educational material about preparedness. In a real emergency, call 911, follow instructions from local authorities and follow your organisation's own plan.</Callout>,
    detailNotice: <Callout title="General good practice">Planning principles to adapt with your local emergency management agency, fire service and qualified professionals. Not a substitute for a site-specific emergency plan.</Callout>,
    diagrams: [<EmergencyManagementCycle key="e" />],
    related: [
      { table: "safety_controls", categories: ["Fire and life safety", "Event safety"], title: "Related fire, life safety and event topics", description: "Safety topics that emergency plans depend on.", more: { href: "/public-safety", label: "All public safety topics" } },
      { table: "regulatory_documents", categories: ["Emergency management", "Building and fire codes", "Public health"], title: "Related frameworks, codes and requirements", description: "Each record carries its legal status and verification date.", more: { href: "/regulations", label: "All regulations and standards" } },
    ],
  },
  "business-continuity": {
    href: "/continuity", title: "Business Continuity",
    description: "Keeping commercial operations going through disruption: business impact analysis, continuity strategies, responsibility matrices, risk financing, and recovery and reopening.",
    notice: <Callout title="General principles">Concepts and prompts for continuity planning, summarised from widely used practice. Standards are described, not reproduced. Try the ideas on fictional systems in the <Link className="link" href="/simulation">Simulation Laboratory</Link>.</Callout>,
    detailNotice: <Callout title="General good practice">Planning prompts to adapt to your organisation. Not a certified continuity plan and not a compliance checklist.</Callout>,
    diagrams: [<ContinuityLifecycle key="c" />],
    related: [
      { table: "security_controls", categories: ["Recovery", "Resilience", "Incident response"], title: "Related cyber recovery and response controls", description: "Technology recovery is part of business continuity.", more: { href: "/cyber-defense?function=Recover", label: "Recover controls in the Cyber Defense Center" } },
      { table: "regulatory_documents", categories: ["Business continuity", "Emergency management"], title: "Related standards and frameworks", description: "Summarised, with status and verification date.", more: { href: "/regulations", label: "All regulations and standards" } },
    ],
  },
  resilience: {
    href: "/resilience", title: "Resilience",
    description: "Organisational, supply chain, climate and community resilience for commercial facilities, plus practical supply chain strategies: diversification, buffers, utility redundancy, payment fallbacks, vendor risk, staffing flexibility, mutual aid and risk transfer.",
    notice: <Callout title="General principles">Concepts and prompts for planning. Try the ideas on fictional systems in the <Link className="link" href="/simulation">Simulation Laboratory</Link>, and see category-level dependencies in <Link className="link" href="/supply-chain">Supply Chain</Link>.</Callout>,
    detailNotice: <Callout title="General good practice">Principles and prompts to adapt to your organisation. Nothing here describes the suppliers or dependencies of any real business.</Callout>,
    diagrams: [<ResilienceCurve key="r" />, <DependencyTiers key="d" />],
    related: [
      { table: "security_controls", categories: ["Resilience", "Third-party risk"], title: "Related cyber resilience and third-party controls", description: "Digital dependencies are part of the supply chain.", more: { href: "/cyber-defense", label: "All cyber defense controls" } },
      { table: "regulatory_documents", categories: ["Security and resilience programs", "Business continuity", "Emergency management"], title: "Related programs and standards", description: "Summarised, with status and verification date.", more: { href: "/regulations", label: "All regulations and standards" } },
    ],
  },
  privacy: {
    href: "/privacy", title: "Privacy",
    description: "Protecting the personal information of guests, customers, fans, tenants and employees: notice and choice, data minimisation, video and biometric data, payment data, retention and responding to breaches.",
    notice: <Callout title="Not legal advice">Privacy law varies by state and changes often. These are general principles; confirm obligations with qualified counsel and the status-dated records in <Link className="link" href="/regulations">Regulations and Standards</Link>.</Callout>,
    detailNotice: <Callout title="General good practice">Principles and prompts to adapt with qualified privacy counsel. Not legal advice and not a compliance checklist.</Callout>,
    diagrams: [<PrivacyLifecycle key="p" />],
    related: [
      { table: "security_controls", categories: ["Privacy", "Data protection"], title: "Related privacy and data protection controls", description: "Security controls that protect personal data.", more: { href: "/cyber-defense", label: "All cyber defense controls" } },
      { table: "regulatory_documents", categories: ["Privacy and data security"], title: "Related privacy laws and standards", description: "Each record carries its legal status and verification date.", more: { href: "/regulations", label: "All regulations and standards" } },
    ],
  },
};

async function relatedLists(related: Related[]) {
  const lists = await Promise.all(related.map((r) => getList(r.table)));
  return related.map((r, i) => {
    const items = lists[i].items.filter((x) => x.category && r.categories.includes(x.category));
    return <LinkList key={r.title} title={r.title} description={r.description} items={items.map((x) => ({ href: x.route, label: x.name, meta: x.category ?? undefined }))} more={r.more} />;
  });
}

/** Index page for a guidance module: header, notice, conceptual diagram(s), the topics, then related controls and regulations. */
export async function GuidanceModulePage({ module }: { module: GuidanceModuleKey }) {
  const cfg = GUIDANCE[module];
  const list = await getList("guidance_topics", `?module=${module}`);
  const related = await relatedLists(cfg.related);
  const items = list.items;
  // The resilience module carries two kinds of topic; show each as its own section.
  const split = module === "resilience" ? [["Resilience", "Resilience topics"], ["Supply chain strategy", "Supply chain strategies"]] as const : null;
  // Two diagrams sit side by side; a single diagram is paired with a numbered index of the module's topics.
  const single = cfg.diagrams.length === 1;
  const diagramsAndRelated = (
    <section aria-label="Concepts" className="grid gap-4 lg:grid-cols-2">
      {cfg.diagrams}
      {single && items.length > 0 && (
        <Card>
          <h2 className="text-base font-semibold">In this module</h2>
          <p className="mt-1 text-sm text-muted">Each topic gives the idea in plain language, guiding principles, questions to ask and training points.</p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm">{items.map((i) => <li key={i.slug}><Link href={i.route} className="link">{i.name}</Link></li>)}</ol>
        </Card>
      )}
    </section>
  );
  if (!split) return <ModuleList href={cfg.href} title={cfg.title} description={cfg.description} items={items} noun="topics" notice={cfg.notice} facets={[]} before={diagramsAndRelated} after={<div className="space-y-4">{related}</div>} />;
  const groups = split.map(([cat, heading]) => [heading, items.filter((i: ContentListItem) => i.category === cat)] as const);
  return (
    <div className="space-y-5">
      <PageHeader title={cfg.title} description={cfg.description} crumbs={crumbsFor(cfg.href)} badges={<>{groups.map(([h, g]) => <Badge key={h}>{g.length} {h.toLowerCase()}</Badge>)}</>} />
      {cfg.notice}
      {diagramsAndRelated}
      {groups.map(([heading, g]) => (
        <section key={heading} aria-labelledby={`h-${heading.replace(/\s+/g, "-")}`}>
          <h2 id={`h-${heading.replace(/\s+/g, "-")}`} className="mb-3 text-lg font-semibold">{heading}</h2>
          {g.length ? <ContentBrowser items={[...g]} noun={heading.toLowerCase()} facets={[]} /> : <p className="text-sm text-muted">No published {heading.toLowerCase()} yet.</p>}
        </section>
      ))}
      <div className="space-y-4">{related}</div>
    </div>
  );
}

/** Detail page for a guidance topic, guarded so a topic only renders under its own module's route. */
export function GuidanceDetailPage({ module, slug }: { module: GuidanceModuleKey; slug: string }) {
  const cfg = GUIDANCE[module];
  return <SecurityDetailPage table="guidance_topics" slug={slug} moduleHref={cfg.href} notice={cfg.detailNotice} expect={(d) => d.module === module}
    sections={[{ key: "plain_language", label: "In plain language", style: "lead" }, { key: "principles", label: "Principles" }, { key: "checklist", label: "Questions to ask", style: "questions" }, { key: "training_points", label: "Training points" }]}
    after={(d) => d.category === "Supply chain strategy" ? <Callout title="Part of the supply chain strategies">See the other <Link className="link" href="/resilience">supply chain strategies</Link> and category-level dependencies in <Link className="link" href="/supply-chain">Supply Chain</Link>.</Callout> : null} />;
}
