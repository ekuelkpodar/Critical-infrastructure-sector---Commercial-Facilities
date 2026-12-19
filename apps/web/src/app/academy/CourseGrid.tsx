"use client";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Badge, cx } from "@atlas/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { useLocal } from "@/lib/client";
import { useUrlState } from "@/lib/urlstate";
import { PROGRESS_KEY, type Progress } from "@/components/security/progress";

export { PROGRESS_KEY, type Progress };
type Course = { slug: string; name: string; summary: string; route: string; level: string; category: string | null; lessons: number; questions: number };
const LEVELS: [string, string, string][] = [["beginner", "Beginner", "No background needed"], ["intermediate", "Intermediate", "Builds on the basics"], ["advanced", "Advanced", "For practitioners"], ["professional", "Professional", "For people working in or with commercial facilities"], ["researcher", "Researcher", "Methods and data for analysts and researchers"]];
const chip = (on: boolean) => cx("rounded-full border px-2.5 py-1 text-xs font-medium", on ? "border-transparent bg-accent text-accent-fg" : "border-line bg-surface text-muted hover:text-fg");

export function CourseGrid({ courses }: { courses: Course[] }) {
  const [progress, setProgress, ready] = useLocal<Progress>(PROGRESS_KEY, {});
  const [st, set] = useUrlState({ level: "", topic: "" });
  const done = courses.filter((c) => progress[c.slug]?.quiz?.passed).length;
  const known = new Set(LEVELS.map(([k]) => k));
  const levels: [string, string, string][] = [...LEVELS, ...Array.from(new Set(courses.map((c) => c.level).filter((l) => !known.has(l)))).map((l) => [l, l.charAt(0).toUpperCase() + l.slice(1), ""] as [string, string, string])];
  const present = levels.filter(([k]) => courses.some((c) => c.level === k));
  const topics = Array.from(new Set(courses.map((c) => c.category).filter(Boolean) as string[]));
  const visible = courses.filter((c) => (!st.level || c.level === st.level) && (!st.topic || c.category === st.topic));
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-surface p-4">
        <div className="min-w-48 flex-1">
          <p className="text-sm font-medium">Your progress: {ready ? done : "…"} of {courses.length} courses completed</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={courses.length} aria-valuenow={done} aria-label="Courses completed"><div className="h-full rounded-full bg-positive" style={{ width: `${(done / Math.max(1, courses.length)) * 100}%` }} /></div>
        </div>
        {Object.keys(progress).length > 0 && <ConfirmButton confirmLabel="Clear all progress" onConfirm={() => setProgress({})}>Clear my progress</ConfirmButton>}
      </div>
      <div className="no-print space-y-2">
        <div role="group" aria-label="Level" className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-muted">Level</span>
          <button type="button" aria-pressed={!st.level} onClick={() => set({ level: "" })} className={chip(!st.level)}>All</button>
          {present.map(([k, label]) => <button key={k} type="button" aria-pressed={st.level === k} onClick={() => set({ level: st.level === k ? "" : k })} className={chip(st.level === k)}>{label} ({courses.filter((c) => c.level === k).length})</button>)}
        </div>
        {topics.length > 1 && <div role="group" aria-label="Topic" className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-muted">Topic</span>
          <button type="button" aria-pressed={!st.topic} onClick={() => set({ topic: "" })} className={chip(!st.topic)}>All</button>
          {topics.map((t) => <button key={t} type="button" aria-pressed={st.topic === t} onClick={() => set({ topic: st.topic === t ? "" : t })} className={chip(st.topic === t)}>{t}</button>)}
        </div>}
        <p role="status" aria-live="polite" className="text-xs text-muted">Showing {visible.length} of {courses.length} courses</p>
      </div>
      {visible.length === 0 && <p className="text-sm text-muted">No courses match these filters.</p>}
      {present.map(([key, label, hint]) => {
        const cs = visible.filter((c) => c.level === key);
        if (!cs.length) return null;
        return (
          <section key={key} aria-labelledby={`lvl-${key}`}>
            <h2 id={`lvl-${key}`} className="text-lg font-semibold">{label} <span className="ml-2 text-sm font-normal text-muted">{hint}</span></h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {cs.map((c) => {
                const p = progress[c.slug]; const read = p?.lessons.length ?? 0; const passed = !!p?.quiz?.passed;
                return (
                  <li key={c.slug}>
                    <Link href={c.route} className={cx("group flex h-full flex-col rounded-lg border bg-surface p-4 hover:border-accent", passed ? "border-positive" : "border-line")}>
                      <span className="flex items-start gap-2"><span className="font-semibold group-hover:text-accent">{c.name}</span>{passed && <CheckCircle2 size={16} aria-label="Completed" className="ml-auto mt-0.5 shrink-0 text-positive" />}</span>
                      <span className="mt-1 line-clamp-3 text-sm text-muted">{c.summary}</span>
                      <span className="mt-auto flex flex-wrap gap-1.5 pt-3">{c.category && <Badge tone="accent">{c.category}</Badge>}<Badge>{c.lessons} lessons</Badge><Badge>{c.questions} questions</Badge>{ready && read > 0 && !passed && <Badge tone="accent">{read} of {c.lessons} read</Badge>}{passed && <Badge tone="positive">Completed {p!.quiz!.correct}/{p!.quiz!.total}</Badge>}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
