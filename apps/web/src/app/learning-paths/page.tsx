import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Callout, Card } from "@atlas/ui";
import { getDetail, getList } from "@/components/content";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { PathProgressBar } from "@/components/security/PathProgress";

export const metadata: Metadata = { title: "Learning Paths", description: "Seven guided pathways through the Commercial Facilities Learning Academy, for students, professionals, security and safety teams, researchers and others." };

export default async function Page() {
  const list = await getList("learning_paths");
  const details = await Promise.all(list.items.map((p) => getDetail("learning_paths", p.slug).catch(() => null)));
  return (
    <div className="space-y-5">
      <PageHeader title="Learning Paths" crumbs={crumbsFor("/learning-paths")} badges={<><Badge>{list.items.length} paths</Badge><Badge tone="positive">No account needed</Badge></>}
        description="Guided routes through the Learning Academy, each an ordered set of courses for a particular audience. Your progress comes from the courses you complete in the Academy, saved in this browser only." />
      <Callout title="Self-directed study">Completing a path is a record of self-study kept in your browser. It is not an accredited certification or professional qualification.</Callout>
      {list.items.length === 0 ? <Card><p className="text-sm text-muted">No learning paths are published yet. Browse the <Link href="/academy" className="link">Academy</Link> instead.</p></Card> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.items.map((p, i) => {
            const d = details[i];
            const courses = ((d?.details.courses ?? []) as string[]);
            return (
              <li key={p.slug}>
                <Card className="flex h-full flex-col">
                  <h2 className="text-base font-semibold"><Link href={p.route} className="hover:text-accent">{p.name}</Link></h2>
                  {p.summary && <p className="mt-1 text-sm text-muted">{p.summary}</p>}
                  {d?.details.audience ? <p className="mt-2 text-sm"><span className="font-medium">Who it is for: </span>{String(d.details.audience)}</p> : null}
                  <div className="mt-auto space-y-3 pt-3">
                    <Badge>{courses.length} courses</Badge>
                    {courses.length > 0 && <PathProgressBar slugs={courses} label={`${p.name} progress`} />}
                    <Link href={p.route} className="link inline-block text-sm font-medium">View the path</Link>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
