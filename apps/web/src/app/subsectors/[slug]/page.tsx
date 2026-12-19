import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { RelatedEntity } from "@atlas/types";
import { Badge, Callout, Card, CardTitle, SourceList, cx, formatValue } from "@atlas/ui";
import { LineChart } from "@/components/charts";
import { ComponentTable, type Footprint } from "@/components/Footprint";
import { Icon } from "@/components/Icon";
import { DetailSections, LinkCard, RecordMeta, RelatedPanel, detailMetadata, getDetail } from "@/components/content";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { apiOrNull } from "@/lib/api";
import { SUBSECTORS } from "@/lib/nav";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ program?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> { return detailMetadata("subsectors", (await params).slug); }
export function generateStaticParams() { return SUBSECTORS.map((s) => ({ slug: s.slug })); }

type Dashboard = {
  program: string; program_label: string; footprint: Record<string, Footprint>;
  trend: { period: string; establishments: number | null; employment: number | null; missing: string[] }[];
  industries: { code: string; title: string; match_quality: string; primary_for_counting: boolean; inclusion: string | null; exclusion: string | null; overlap: string | null; statistics: Record<string, any> }[];
  context: { cbecs: any[]; construction: { latest: any; series: { period: string; value: number | null }[] }[]; note: string };
  archetypes: { slug: string; name: string; summary: string; route: string }[];
  processes: { slug: string; name: string; summary: string; route: string }[];
  note: string; sources: any[];
};

const QUALITY: Record<string, string> = { core: "Core match", partial: "Partial match", proxy: "Proxy", peripheral: "Peripheral", context: "Context only" };
/** The graph can link two records by several relationships; list each record once. */
const byType = (rel: RelatedEntity[], ...types: string[]) => {
  const seen = new Set<string>();
  return rel.filter((r) => types.includes(r.type) && !seen.has(r.key) && (seen.add(r.key), true));
};

export default async function Page({ params, searchParams }: Props) {
  const { slug } = await params;
  const program = (await searchParams).program === "qcew" ? "qcew" : "cbp";
  const [d, dash] = await Promise.all([getDetail("subsectors", slug), apiOrNull<Dashboard>(`/subsectors/${slug}/dashboard?program=${program}`)]);
  if (!d || !dash) notFound();
  const meta = SUBSECTORS.find((s) => s.slug === slug);
  const est = dash.footprint.establishments, emp = dash.footprint.employment, pay = dash.footprint.payroll;
  const sub = (f?: Footprint) => f?.subsectors.find((s) => s.subsector === slug) ?? null;
  const trendSource = `${dash.program_label}; derived sum of crosswalk primary codes`;
  const rel = d.related as RelatedEntity[];

  const pathway = [
    { step: "Understand", text: "Read the encyclopedia entry below: what the subsector includes, how it makes money and how it operates.", href: "#encyclopedia", count: null },
    { step: "Measure", text: "Footprint and trend from public statistics, with the crosswalk that defines them.", href: "#dashboard", count: null },
    { step: "Facilities", text: "Generic archetypes: what these places are and which systems they depend on.", href: `/facilities?subsector=${slug}`, count: dash.archetypes.length },
    { step: "Technology", text: "Building systems and technologies used across this subsector.", href: "#technology", count: byType(rel, "Technology", "BuildingSystem").length },
    { step: "Safety and resilience", text: "Threat categories, defensive controls, incidents and the rules that apply.", href: "#security", count: byType(rel, "ThreatCategory", "SecurityControl", "SafetyControl", "Incident", "Regulation", "Standard").length },
    { step: "Learn", text: "Courses that cover this subsector, then test yourself.", href: "#learn", count: byType(rel, "LearningModule", "LearningPath").length },
    { step: "Connect", text: "See this subsector's neighbourhood in the knowledge graph.", href: `/graph?center=${encodeURIComponent(d.key)}`, count: new Set(rel.map((r) => r.key)).size },
  ];

  return (
    <article className="space-y-6">
      <PageHeader title={d.name} description={d.summary} crumbs={crumbsFor(`/subsectors/${slug}`)} badges={<RecordMeta d={d} />} />

      <nav aria-label="Learning pathway" className="rounded-lg border border-line bg-surface p-4">
        <h2 className="mb-2 flex items-center gap-2 font-semibold">{meta && <Icon name={meta.icon} className="text-accent" />}{d.name} pathway</h2>
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {pathway.map((p, i) => (
            <li key={p.step}><Link href={p.href} className="flex h-full flex-col rounded-md border border-line p-2.5 text-sm hover:border-accent">
              <span className="text-xs text-muted">Step {i + 1}{p.count != null && ` · ${p.count}`}</span>
              <span className="font-semibold">{p.step}</span>
              <span className="mt-0.5 text-xs text-muted">{p.text}</span>
            </Link></li>
          ))}
        </ol>
      </nav>

      <section id="dashboard" aria-labelledby="dash" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="dash" className="text-lg font-semibold">Dashboard</h2>
            <p className="max-w-[80ch] text-sm text-muted">{dash.note}</p>
          </div>
          <div role="group" aria-label="Statistical program" className="inline-flex rounded-md border border-line p-0.5 text-sm">
            {[["cbp", "County Business Patterns"], ["qcew", "QCEW"]].map(([k, l]) => (
              <Link key={k} href={`/subsectors/${slug}${k === "cbp" ? "" : "?program=qcew"}#dashboard`} aria-current={program === k ? "true" : undefined} scroll={false}
                className={cx("rounded px-3 py-1 font-medium", program === k ? "bg-accent text-accent-fg" : "text-muted hover:text-fg")}>{l}</Link>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {[est, emp, pay].filter(Boolean).map((f) => {
            const s = sub(f!);
            return (
              <Card key={f!.measure} as="div">
                <p className="text-xs text-muted">{(f as any).metric?.name ?? f!.measure} · {f!.period}</p>
                <p className="num mt-1 text-2xl font-semibold">{formatValue(s?.value, f!.unit)}</p>
                <p className="mt-1 text-xs text-muted">{s?.missing.length ? `Not computed: ${s.missing.join(", ")} suppressed or not published.` : `Sum of ${s?.components.length ?? 0} primary NAICS code(s). ${f!.provenance?.source.publisher ?? ""}.`}</p>
              </Card>
            );
          })}
        </div>

        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardTitle sub={`${dash.program_label}. Years with any missing component are left blank.`}>Establishments over time</CardTitle>
            <LineChart title={`${d.name} establishments`} unit="establishments" zeroBased series={[{ name: "Establishments", data: dash.trend.map((t) => [t.period, t.establishments] as [string, number | null]) }]} source={trendSource} />
          </Card>
          <Card>
            <CardTitle sub={`${dash.program_label}. ${program === "cbp" ? "Mid-March pay period." : "Annual average of monthly employment."}`}>Employment over time</CardTitle>
            <LineChart title={`${d.name} employment`} unit="employees" series={[{ name: "Employment", data: dash.trend.map((t) => [t.period, t.employment] as [string, number | null]) }]} source={trendSource} />
          </Card>
        </div>

        {est && sub(est) && (
          <Card>
            <CardTitle sub={`What the establishment footprint is made of, ${est.period}`}>Components</CardTitle>
            <ComponentTable components={sub(est)!.components} unit={est.unit} caption={`${d.name} establishment components`} />
          </Card>
        )}

        <Card>
          <CardTitle sub="How NAICS industries map to this subsector. Only codes marked primary are added into the footprint." action={<Link className="link text-sm" href="/industries">All industries</Link>}>NAICS crosswalk</CardTitle>
          <ul className="divide-y divide-line">
            {dash.industries.map((i) => (
              <li key={i.code} className="py-2.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <Link className="link num font-semibold" href={`/industries/${i.code}`}>{i.code}</Link><span className="font-medium">{i.title}</span>
                  <Badge tone={i.match_quality === "core" ? "positive" : "neutral"}>{QUALITY[i.match_quality] ?? i.match_quality}</Badge>
                  {i.primary_for_counting ? <Badge tone="accent">Counted here</Badge> : <Badge>Not added (counted elsewhere or context)</Badge>}
                  <span className="num ml-auto text-sm">{formatValue(i.statistics?.establishments?.latest?.value, "establishments")} <span className="text-xs text-muted">{i.statistics?.establishments?.latest?.period ?? ""}</span></span>
                </div>
                {i.inclusion && <p className="mt-1 text-sm">{i.inclusion}</p>}
                {i.exclusion && <p className="mt-0.5 text-xs text-muted">Excludes: {i.exclusion}</p>}
                {i.overlap && <p className="mt-0.5 text-xs text-muted">Overlap: {i.overlap}</p>}
              </li>
            ))}
          </ul>
        </Card>

        {(dash.context.cbecs.length > 0 || dash.context.construction.length > 0) && (
          <Card>
            <CardTitle sub={dash.context.note}>Related buildings and construction (context, not subsector statistics)</CardTitle>
            <div className="grid gap-5 lg:grid-cols-2">
              {dash.context.cbecs.length > 0 && (
                <table className="w-full self-start text-sm">
                  <caption className="mb-1 text-left text-xs text-muted">CBECS building activity, {dash.context.cbecs[0].period}</caption>
                  <tbody>{dash.context.cbecs.map((o: any) => (
                    <tr key={o.id} className="border-b border-line/60"><th scope="row" className="py-1.5 pr-3 text-left font-normal">{o.entity.label} — {o.metric.name}</th><td className="num py-1.5 text-right">{formatValue(o.value, o.unit)} <span className="text-xs text-muted">{o.unit}</span></td></tr>
                  ))}</tbody>
                </table>
              )}
              {dash.context.construction.length > 0 && (
                <LineChart title="Related private construction spending, SAAR" unit="USD"
                  series={dash.context.construction.map((c, n) => ({ name: c.latest.entity.label, slot: n, data: c.series.map((p) => [p.period, p.value] as [string, number | null]) }))}
                  source={`${dash.context.construction[0].latest.source.publisher}, ${dash.context.construction[0].latest.dataset.name}`} />
              )}
            </div>
          </Card>
        )}
      </section>

      <section aria-labelledby="arch">
        <h2 id="arch" className="mb-2 text-lg font-semibold">Facility archetypes</h2>
        <p className="mb-3 text-sm text-muted">Generic, educational profiles. No real site, address, layout or security arrangement is described.</p>
        {dash.archetypes.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{dash.archetypes.map((a) => <LinkCard key={a.slug} href={a.route} title={a.name}>{a.summary}</LinkCard>)}</div>
        ) : <p className="text-sm text-muted">No archetypes are linked to this subsector yet.</p>}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          <Card id="encyclopedia"><h2 className="mb-3 text-lg font-semibold">Encyclopedia</h2><DetailSections details={d.details} /></Card>

          <RelatedGroup id="technology" title="Technology and building systems" items={byType(rel, "BuildingSystem", "Technology")} />
          <RelatedGroup id="security" title="Threats, controls and incidents" items={byType(rel, "ThreatCategory", "SecurityControl", "SafetyControl", "Incident")}
            note="Defensive and educational. Threat categories are generic; incidents are publicly documented case studies." />
          <RelatedGroup title="Regulations and standards" items={byType(rel, "Regulation", "Standard")} />
          <RelatedGroup title="Operations, organizations and workforce" items={byType(rel, "BusinessProcess", "Organization", "Occupation")} />
          <RelatedGroup id="learn" title="Learning" items={byType(rel, "LearningModule", "LearningPath")} empty={<>No course is linked directly; browse the <Link className="link" href="/academy">Academy</Link>.</>} />

          {dash.processes.length > 0 && (
            <Card><CardTitle>Key operations and processes</CardTitle>
              <div className="grid gap-3 sm:grid-cols-2">{dash.processes.slice(0, 8).map((p) => <LinkCard key={p.slug} href={p.route} title={p.name}>{p.summary}</LinkCard>)}</div>
            </Card>
          )}
          <RelatedPanel related={byType(rel, "CriticalInfrastructureSector", "IndustrySubsector", "Industry")} title="Sectors and industries" graphKey={d.key} />
        </div>
        <aside className="space-y-4">
          <Callout title="Reading the numbers">Statistics count establishments and employees in mapped NAICS industries. They are not a census of facilities, and CBP and QCEW are never combined.</Callout>
          <Card><SourceList sources={[...d.sources, ...dash.sources.filter((s) => !d.sources.some((x: any) => x.slug === s.slug))]} /></Card>
          <Card><h2 className="mb-2 text-sm font-semibold">Other subsectors</h2>
            <ul className="space-y-1 text-sm">{SUBSECTORS.filter((s) => s.slug !== slug).map((s) => <li key={s.slug}><Link className="link" href={`/subsectors/${s.slug}`}>{s.name}</Link></li>)}</ul>
          </Card>
        </aside>
      </div>
    </article>
  );
}

function RelatedGroup({ id, title, items, note, empty }: { id?: string; title: string; items: RelatedEntity[]; note?: string; empty?: React.ReactNode }) {
  if (!items.length && !empty) return null;
  return (
    <Card id={id}>
      <CardTitle sub={note}>{title}</CardTitle>
      {items.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((r) => <li key={r.key}><Link href={r.route ?? "#"} className="inline-block rounded-full border border-line px-2.5 py-1 text-sm hover:border-accent hover:text-accent">{r.label}</Link></li>)}
        </ul>
      ) : <p className="text-sm text-muted">{empty}</p>}
    </Card>
  );
}
