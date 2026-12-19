import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { Observation } from "@atlas/types";
import { Badge, Callout, Card, CardTitle, SourceList, StatCard } from "@atlas/ui";
import { BarChart, LineChart } from "@/components/charts";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { MatchBadge, PrimaryBadge, sourceLine, subsectorName } from "@/components/intelligence/shared";
import { apiOrNull } from "@/lib/api";

type P = { params: Promise<{ code: string }> };
type Stat = { metric: string; dataset: string; latest: Observation; series: { period: string; value: number | null; suppression_status: string; quality_flag: string | null }[] };
const get = (code: string) => apiOrNull<any>(`/industries/${encodeURIComponent(code)}`);
const LEVEL: Record<number, string> = { 2: "sector", 3: "subsector", 4: "industry group", 5: "industry", 6: "national industry" };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = await get((await params).code).catch(() => null);
  return d ? { title: `NAICS ${d.code} ${d.title}`, description: `Statistics and Commercial Facilities crosswalk for NAICS ${d.code} ${d.title}.` } : { title: "Not found" };
}

export default async function Industry({ params }: P) {
  const d = await get((await params).code);
  if (!d) notFound();
  const stats: Stat[] = d.statistics;
  // One group per dataset: programs that measure differently are never merged into one series.
  const datasets = Array.from(new Set(stats.map((s) => s.dataset)));
  const atlasMetric = stats.some((s) => s.metric === "qcew-employment-lq") ? "qcew-employment-lq" : stats.some((s) => s.metric === "establishments") ? "establishments" : null;
  return (
    <div className="space-y-6">
      <PageHeader title={`${d.code} ${d.title}`} description={d.description ?? undefined}
        crumbs={[...crumbsFor("/industries", d.code).slice(0, -1), ...d.ancestors.map((a: any) => ({ href: `/industries/${a.code}`, label: a.code })), { label: d.code }]}
        badges={<><Badge tone="accent">{d.classification_system.replace("NAICS", "NAICS ")}</Badge><Badge>{d.code.replace("-", "").length}-digit {LEVEL[d.level] ?? "category"}</Badge>{d.crosswalk.length > 0 && <Badge tone="positive">In the subsector crosswalk</Badge>}</>} />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <h2 className="mb-2 text-base font-semibold">Position in NAICS</h2>
          {d.ancestors.length > 0 && <><h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Within</h3><ol className="mb-3 mt-1 space-y-1 text-sm">{d.ancestors.map((a: any) => <li key={a.code}><Link className="link" href={`/industries/${a.code}`}><span className="font-mono">{a.code}</span> {a.title}</Link></li>)}</ol></>}
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">Contains</h3>
          {d.children.length ? <ul className="mt-1 space-y-1 text-sm">{d.children.map((c: any) => <li key={c.code}><Link className="link" href={`/industries/${c.code}`}><span className="font-mono">{c.code}</span> {c.title}</Link></li>)}</ul>
            : <p className="mt-1 text-sm text-muted">No more detailed codes are used by the Atlas.</p>}
          {d.children.length > 0 && <p className="mt-3 text-xs text-muted">Counts are nested: a parent includes its children, so values must not be added across levels.</p>}
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="mb-2 text-base font-semibold">Subsector crosswalk</h2>
          {d.crosswalk.length ? (
            <ul className="divide-y divide-line text-sm">
              {d.crosswalk.map((e: any) => (
                <li key={e.subsector} className="py-2">
                  <p className="flex flex-wrap items-center gap-1.5"><Link className="link font-medium" href={`/subsectors/${e.subsector}`}>{e.subsector_name ?? subsectorName(e.subsector)}</Link><MatchBadge q={e.match_quality} /><PrimaryBadge primary={e.primary_for_counting} /><span className="text-xs text-muted">version {e.version}, effective {e.effective_from}</span></p>
                  {e.inclusion && <p className="mt-1"><span className="font-medium">Includes: </span>{e.inclusion}</p>}
                  {e.exclusion && <p className="mt-0.5 text-muted"><span className="font-medium text-fg">Excludes or caveat: </span>{e.exclusion}</p>}
                  {e.overlap && <p className="mt-0.5 text-muted"><span className="font-medium text-fg">Overlap: </span>{e.overlap}</p>}
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">This code is not mapped directly to a subsector. It appears in the Atlas as a parent or context code; see <Link className="link" href="/industries#crosswalk">the crosswalk</Link>.</p>}
          {d.archetypes.length > 0 && <div className="mt-4"><h3 className="text-sm font-semibold">Generic facility archetypes using this code</h3><ul className="mt-1.5 flex flex-wrap gap-1.5">{d.archetypes.map((a: any) => <li key={a.slug}><Link href={a.route} className="rounded-full border border-line px-2.5 py-0.5 text-sm hover:border-accent">{a.name}</Link></li>)}</ul><p className="mt-1 text-xs text-muted">Archetypes are teaching models, not real sites.</p></div>}
          {d.has_state_data && atlasMetric && <p className="mt-4 text-sm"><Link className="link" href={`/atlas?metric=${atlasMetric}&entity=naics:${d.code}`}>See this industry by state in the Geographic Atlas</Link></p>}
        </Card>
      </div>

      {datasets.length === 0 ? (
        <Callout title="No statistics loaded for this code">None of the loaded datasets publishes this code for the loaded periods (for example, CBP before 2023 uses the NAICS 2017 basis, so some NAICS 2022 codes are not available). This is missing data, not zero.</Callout>
      ) : datasets.map((ds) => {
        const group = stats.filter((s) => s.dataset === ds);
        const p = group[0].latest;
        return (
          <section key={ds} aria-labelledby={`ds-${ds}`} className="space-y-3">
            <div>
              <h2 id={`ds-${ds}`} className="text-lg font-semibold">{p.source.name}</h2>
              <p className="text-sm text-muted">{p.dataset.name} · {p.dataset.coverage} · <Link className="link" href={`/data?dataset=${ds}`}>dataset record</Link></p>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {group.map((s) => {
                const pts = s.series.map((x) => [x.period, x.value] as [string, number | null]);
                const title = `${s.latest.metric.name}, NAICS ${d.code}, United States`;
                return (
                  <Card key={s.metric} className="flex flex-col gap-3">
                    <StatCard kpi={{ id: s.metric, label: s.latest.metric.name, group: "", note: null, observation: s.latest }} className="border-0 p-0" />
                    {pts.length >= 3 ? <LineChart height={180} title={title} unit={s.latest.unit === "ratio" ? "" : s.latest.unit} zeroBased={s.latest.unit !== "ratio" && s.latest.unit !== "USD"} source={sourceLine(s.latest)} series={[{ name: s.latest.metric.name, data: pts }]} />
                      : pts.length === 2 ? <BarChart height={180} title={title} unit={s.latest.unit} source={sourceLine(s.latest)} categories={pts.map((x) => x[0])} series={[{ name: s.latest.metric.name, data: pts.map((x) => x[1]) }]} />
                      : <p className="text-xs text-muted">Single period ({s.series[0]?.period}); no trend to chart.</p>}
                  </Card>
                );
              })}
            </div>
          </section>
        );
      })}

      <Card><SourceList sources={d.sources} /></Card>
    </div>
  );
}
