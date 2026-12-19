import Link from "next/link";
import type { Metadata } from "next";
import type { ContentListItem } from "@atlas/types";
import { Badge, Callout, Card } from "@atlas/ui";
import { BarChart } from "@/components/charts";
import { getDetail, getList } from "@/components/content";
import { ModuleList } from "@/components/security/list";
import { subsectorName } from "@/components/security/subsectors";
import { SUBSECTORS } from "@/lib/nav";

export const metadata: Metadata = { title: "Incident Lessons", description: "Documented incidents affecting commercial facilities - data breaches, structural failures, severe weather, outages, fires and crowd safety events - summarised from official sources with the lessons they support." };
const KIND: Record<string, string> = { defensive_recommendation: "Defensive recommendation", safety_lesson: "Safety", cyber_lesson: "Cybersecurity", resilience_lesson: "Resilience", organizational_lesson: "Organisational" };
type Lesson = { lesson: string; kind: string; evidence_status: string };

export default async function Page() {
  const list = await getList("incidents");
  const details = await Promise.all(list.items.map((i) => getDetail("incidents", i.slug).catch(() => null)));
  const items: ContentListItem[] = list.items.map((i, n) => ({ ...i, subsector: (details[n]?.details?.subsector as string | undefined) ?? null, year: String(i.date ?? "").slice(0, 4) || null }));
  const years = items.map((i) => Number(i.year)).filter((y) => Number.isFinite(y) && y > 0);
  // Only years that have a case study are shown, so empty years are never drawn as zero bars.
  const cats = Array.from(new Set(years)).sort((a, b) => a - b).map(String);
  const byYear = cats.map((y) => items.filter((i) => i.year === y).length);
  const sorted = [...items].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const lessons = details.flatMap((d) => d ? ((d.lessons ?? []) as Lesson[]).map((l) => ({ ...l, name: d.name, route: d.route })) : []);
  const kinds = Array.from(new Set(lessons.map((l) => l.kind)));
  const presentSubsectors = SUBSECTORS.filter((s) => items.some((i) => i.subsector === s.slug));
  return <ModuleList href="/incidents" title="Incident Lessons" noun="case studies" items={items}
    facets={[{ key: "incident_category", label: "Incident type" }, { key: "subsector", label: "Subsector", values: presentSubsectors.map((s) => ({ value: s.slug, label: s.name })) }]}
    metaKeys={[{ key: "year", tone: "neutral" }]}
    description="What documented incidents teach commercial facilities. Each case study separates documented facts from what remains unknown, records the investigation status and links to the official source."
    notice={<Callout title="Documented findings only">Summaries rely on official investigation reports, regulator findings and primary sources. They do not speculate about causes, assign blame beyond the record, sensationalise harm, or describe methods in a way that could help repeat an event.</Callout>}
    before={<>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <h2 className="mb-2 text-base font-semibold">Timeline of case studies</h2>
          {cats.length ? <BarChart yName="Case studies" title="Case studies in the Atlas by year of incident" categories={cats} series={[{ name: "Case studies", data: byYear }]} height={260}
            description="Number of incident case studies in this Atlas, by the year the incident occurred. This reflects what has been documented here, not how often incidents happen."
            source="Atlas incident catalogue (published records)" /> : <p className="text-sm text-muted">No dated case studies are published yet.</p>}
          <p className="mt-2 text-xs text-muted">Counts of catalogue records, not incident rates. Only years with at least one case study are shown, so the axis is not evenly spaced. Selection favours incidents with an official public record.</p>
        </Card>
        <Card>
          <h2 className="text-base font-semibold">Chronology</h2>
          <ol className="mt-3 max-h-[300px] space-y-0 overflow-y-auto border-l-2 border-line pl-4">
            {sorted.map((i) => (
              <li key={i.slug} className="relative pb-2.5 last:pb-0">
                <span aria-hidden className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-accent" />
                <span className="num mr-2 text-xs text-muted">{String(i.year ?? "—")}</span>
                <Link href={i.route} className="link text-sm">{i.name}</Link>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </>}
    after={lessons.length ? (
      <Card>
        <h2 className="text-base font-semibold">Lessons across the case studies</h2>
        <p className="mt-1 text-sm text-muted">{lessons.length} lessons, grouped by kind. Each is labelled with whether it comes from the official record.</p>
        <div className="mt-3 space-y-2">
          {kinds.map((k) => {
            const ls = lessons.filter((l) => l.kind === k);
            return (
              <details key={k} className="rounded-md border border-line p-3">
                <summary className="cursor-pointer text-sm font-medium">{KIND[k] ?? k.replace(/_/g, " ")} lessons <span className="text-muted">({ls.length})</span></summary>
                <ul className="mt-2 space-y-2 text-sm">
                  {ls.map((l, i) => <li key={i}><p>{l.lesson}</p><p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted"><Link href={l.route} className="link">{l.name}</Link><Badge tone={l.evidence_status === "verified" ? "positive" : "caution"}>{l.evidence_status === "verified" ? "From the official record" : `Evidence: ${l.evidence_status.replace(/_/g, " ")}`}</Badge></p></li>)}
                </ul>
              </details>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted">Subsectors represented: {presentSubsectors.map((s) => subsectorName(s.slug)).join(", ") || "—"}.</p>
      </Card>
    ) : null} />;
}
