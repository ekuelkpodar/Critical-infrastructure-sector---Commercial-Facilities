"use client";
import Link from "next/link";
import { CheckCircle2, Circle, CircleDot } from "lucide-react";
import { Badge, cx } from "@atlas/ui";
import { useLocal } from "@/lib/client";
import { PROGRESS_KEY, type Progress } from "./progress";

export type PathCourse = { slug: string; name: string; route: string; summary: string | null; level: string | null; lessons: number | null; missing?: boolean };

function status(p: Progress, slug: string) { const r = p[slug]; return r?.quiz?.passed ? "done" : r?.lessons?.length ? "started" : "todo"; }

/** Progress bar for a path, read from the same browser storage the Academy uses. */
export function PathProgressBar({ slugs, label }: { slugs: string[]; label: string }) {
  const [progress, , ready] = useLocal<Progress>(PROGRESS_KEY, {});
  const done = slugs.filter((s) => status(progress, s) === "done").length;
  return (
    <div>
      <p className="text-xs text-muted">{ready ? `${done} of ${slugs.length} courses completed` : "Checking your progress…"}</p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={slugs.length} aria-valuenow={ready ? done : 0}>
        <div className="h-full rounded-full bg-positive" style={{ width: `${ready ? (done / Math.max(1, slugs.length)) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

/** The ordered courses in a path with each course's status in this browser, and a pointer to the next one. */
export function PathCourseList({ courses, pathName }: { courses: PathCourse[]; pathName: string }) {
  const [progress, , ready] = useLocal<Progress>(PROGRESS_KEY, {});
  const next = ready ? courses.find((c) => !c.missing && status(progress, c.slug) !== "done") : undefined;
  const done = ready ? courses.filter((c) => status(progress, c.slug) === "done").length : 0;
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line bg-surface p-4">
        <PathProgressBar slugs={courses.filter((c) => !c.missing).map((c) => c.slug)} label={`${pathName} progress`} />
        {ready && (done === courses.length && courses.length > 0
          ? <p className="mt-2 text-sm font-medium text-positive">You have completed every course in this path. This is a record of self-study in your browser, not a certification.</p>
          : next && <p className="mt-2 text-sm">Next up: <Link href={next.route} className="link font-medium">{next.name}</Link></p>)}
      </div>
      <ol className="space-y-2">
        {courses.map((c, i) => {
          const s = ready && !c.missing ? status(progress, c.slug) : "todo";
          const Icon = s === "done" ? CheckCircle2 : s === "started" ? CircleDot : Circle;
          return (
            <li key={c.slug}>
              <div className={cx("flex gap-3 rounded-lg border bg-surface p-4", s === "done" ? "border-positive" : next?.slug === c.slug ? "border-accent" : "border-line")}>
                <span className="num w-6 shrink-0 text-lg font-semibold text-muted">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  {c.missing ? <p className="font-semibold">{c.name} <span className="text-xs font-normal text-muted">(course not yet published)</span></p>
                    : <Link href={c.route} className="link font-semibold">{c.name}</Link>}
                  {c.summary && <p className="mt-0.5 text-sm text-muted">{c.summary}</p>}
                  <p className="mt-2 flex flex-wrap gap-1.5">{c.level && <Badge>{c.level.charAt(0).toUpperCase() + c.level.slice(1)}</Badge>}{c.lessons != null && <Badge>{c.lessons} lessons</Badge>}</p>
                </div>
                <Icon size={18} className={cx("mt-1 shrink-0", s === "done" ? "text-positive" : s === "started" ? "text-accent" : "text-muted")} aria-label={s === "done" ? "Completed" : s === "started" ? "Started" : "Not started"} />
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
