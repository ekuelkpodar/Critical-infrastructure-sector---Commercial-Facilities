import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, SourceList } from "@atlas/ui";
import { Facts } from "@/components/security/detail";
import { RelatedPanel, detailMetadata, getDetail, getList } from "@/components/content";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { CoursePlayer } from "./CoursePlayer";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("learning_courses", (await params).slug); }
export default async function Page({ params }: P) {
  const { slug } = await params;
  const d = await getDetail("learning_courses", slug);
  if (!d) notFound();
  const [courses, paths] = await Promise.all([getList("learning_courses"), getList("learning_paths")]);
  const pathDetails = await Promise.all(paths.items.map((p) => getDetail("learning_paths", p.slug).catch(() => null)));
  const inPaths = pathDetails.filter((p) => p && ((p.details.courses ?? []) as string[]).includes(slug));
  const prereqs = ((d.details.prerequisites ?? []) as string[]).map((s) => courses.items.find((c) => c.slug === s) ?? { slug: s, name: s.replace(/-/g, " "), route: `/academy/${s}` });
  const minutes = d.details.estimated_minutes ? Number(d.details.estimated_minutes) : null;
  return (
    <article>
      <PageHeader title={d.name} description={d.summary} crumbs={crumbsFor("/academy", d.name)} badges={<><Badge tone="accent">{d.category}</Badge>{d.level && <Badge>{String(d.level).charAt(0).toUpperCase() + String(d.level).slice(1)}</Badge>}<Badge>{d.modules.length} lessons</Badge><Badge>{d.quiz.length} quiz questions</Badge>{d.last_verified && <Badge tone="positive">Reviewed {d.last_verified}</Badge>}</>} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          <CoursePlayer slug={d.slug} name={d.name} modules={d.modules} quiz={d.quiz} />
          <RelatedPanel related={d.related} graphKey={d.key} />
        </div>
        <aside className="space-y-4">
          <Card>
            <h2 className="mb-2 text-base font-semibold">About this course</h2>
            <Facts items={[["Level", d.level ? String(d.level) : "—"], ["Estimated time", minutes && Number.isFinite(minutes) ? `About ${minutes} minutes` : "—"],
              ["Prerequisites", prereqs.length ? <ul key="p" className="space-y-0.5">{prereqs.map((p) => <li key={p.slug}><Link className="link" href={p.route}>{p.name}</Link></li>)}</ul> : "None"],
              ["Learning paths", inPaths.length ? <ul key="lp" className="space-y-0.5">{inPaths.map((p) => <li key={p!.slug}><Link className="link" href={p!.route}>{p!.name}</Link></li>)}</ul> : null]]} />
          </Card>
          {(d.details.objectives as string[] | undefined)?.length ? <Card><h2 className="mb-2 text-base font-semibold">You will learn to</h2><ul className="list-disc space-y-1 pl-5 text-sm">{(d.details.objectives as string[]).map((o) => <li key={o}>{o}</li>)}</ul></Card> : null}
          <Card><SourceList sources={d.sources} title="Sources and further reading" /><p className="mt-3 text-xs text-muted">Course text is an original educational summary. Regulatory and technical details should be confirmed against the cited sources.</p></Card>
        </aside>
      </div>
    </article>
  );
}
