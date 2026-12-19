import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Badge, Callout, Loading } from "@atlas/ui";
import { getList } from "@/components/content";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { CourseGrid } from "./CourseGrid";

export const metadata: Metadata = { title: "Learning Academy", description: "Free interactive courses on the U.S. Commercial Facilities Sector - from critical infrastructure basics to building systems, hospitality, venues, retail, cybersecurity, safety and resilience - with quizzes and progress tracking." };
export default async function Page() {
  const list = await getList("learning_courses");
  const lessons = list.items.reduce((a, c: any) => a + (c.lessons ?? 0), 0), questions = list.items.reduce((a, c: any) => a + (c.questions ?? 0), 0);
  return (
    <div className="space-y-5">
      <PageHeader title="Learning Academy" crumbs={crumbsFor("/academy")} badges={<><Badge>{list.count} courses</Badge><Badge>{lessons} lessons</Badge><Badge>{questions} quiz questions</Badge><Badge tone="positive">No account needed</Badge></>}
        description="Short courses on how commercial facilities work, are run and are protected, for students, professionals and the curious. Read the lessons, check your understanding with a quiz and track what you have completed. Prefer a guided route? Follow a learning path." />
      <Callout title="Guest mode">Your progress is saved in this browser only. Nothing about your learning is sent to the server, and clearing your browser data clears it. The same progress shows on the <Link className="link" href="/learning-paths">learning paths</Link>.</Callout>
      <Suspense fallback={<Loading label="Loading courses" />}><CourseGrid courses={list.items as any} /></Suspense>
    </div>
  );
}
