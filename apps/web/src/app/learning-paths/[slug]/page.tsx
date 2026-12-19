import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, SourceList } from "@atlas/ui";
import { RelatedPanel, detailMetadata, getDetail, getList } from "@/components/content";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { PathCourseList, type PathCourse } from "@/components/security/PathProgress";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("learning_paths", (await params).slug); }
export default async function Page({ params }: P) {
  const { slug } = await params;
  const d = await getDetail("learning_paths", slug);
  if (!d) notFound();
  const all = await getList("learning_courses");
  const courses: PathCourse[] = ((d.details.courses ?? []) as string[]).map((s) => {
    const c: any = all.items.find((x) => x.slug === s);
    return c ? { slug: s, name: c.name, route: c.route, summary: c.summary, level: c.level ?? null, lessons: c.lessons ?? null } : { slug: s, name: s.replace(/-/g, " "), route: `/academy/${s}`, summary: null, level: null, lessons: null, missing: true };
  });
  const outcomes = (d.details.outcomes ?? []) as string[];
  return (
    <article>
      <PageHeader title={d.name} description={d.summary} crumbs={crumbsFor("/learning-paths", d.name)} badges={<><Badge tone="accent">{courses.length} courses</Badge>{d.last_verified && <Badge tone="positive">Reviewed {d.last_verified}</Badge>}</>} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-5">
          <section aria-labelledby="courses-h">
            <h2 id="courses-h" className="mb-3 text-lg font-semibold">Courses, in order</h2>
            {courses.length ? <PathCourseList courses={courses} pathName={d.name} /> : <p className="text-sm text-muted">This path has no courses yet.</p>}
          </section>
          <RelatedPanel related={d.related} graphKey={d.key} />
        </div>
        <aside className="space-y-4">
          {d.details.audience ? <Card><h2 className="mb-1 text-base font-semibold">Who it is for</h2><p className="text-sm">{String(d.details.audience)}</p></Card> : null}
          {outcomes.length > 0 && <Card><h2 className="mb-2 text-base font-semibold">By the end you will be able to</h2><ul className="list-disc space-y-1 pl-5 text-sm">{outcomes.map((o) => <li key={o}>{o}</li>)}</ul></Card>}
          <Card><p className="text-sm">Progress is read from the <Link href="/academy" className="link">Learning Academy</Link> in this browser. Complete a course's quiz with 70% or more to mark it done. Nothing is sent to the server.</p></Card>
          <Card><SourceList sources={d.sources} /></Card>
        </aside>
      </div>
    </article>
  );
}
