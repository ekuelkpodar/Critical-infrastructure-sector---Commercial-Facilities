"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { Badge, Button, Callout, Card, CardTitle, ErrorState, Field, Loading, cx, inputClass } from "@atlas/ui";
import { downloadBlob, toCsv } from "@atlas/visualizations";
import { ConfirmButton } from "@/components/ConfirmButton";
import { useApp } from "@/components/Providers";
import { MaturityRadar } from "@/components/tools/MaturityRadar";
import { apiGet, apiSend, useApi, useLocal } from "@/lib/client";

type Practice = { key: string; text: string; evidence?: string };
type Domain = { key: string; name: string; description?: string; practices: Practice[] };
type ScaleRow = { level: number; name: string; description: string };
type Template = { slug: string; name: string; summary: string; disclaimer: string; scale: (ScaleRow | string)[]; domains: Domain[] };
/** level null + not_applicable false = unanswered (excluded from scoring, never counted as a weakness). */
type Resp = { level: number | null; not_applicable: boolean; evidence_checked: boolean };
type RoadmapItem = { domain: string; domain_key?: string; practice_key?: string; practice: string; level: number | null; level_name: string | null; evidence_to_build: string | null; gap?: number; horizon: string; read_more: string | null; reason: string | null };
type Report = {
  domains: { key: string; name: string; average: number | null; answered: number; not_applicable: number; practices: number; level_name: string | null; read_more: string | null }[];
  overall: number | null; completion: { practices: number; answered: number; not_applicable: number; evidence_confirmed: number; percent_answered: number };
  roadmap: Record<string, RoadmapItem[]>; target_level: number; levels: string[]; method: string; disclaimer: string;
};
type Saved = { id: number; title: string; updated_at: string; overall: number | null; percent_answered: number };

const GUEST_KEY = "atlas.assessment.guest.v2";
const HORIZONS = ["30-day", "90-day", "Annual"] as const;
const HORIZON_TEXT: Record<string, string> = { "30-day": "Start now: practices not in place or at Initial", "90-day": "Next: practices at Developing", Annual: "Sustain: confirm evidence and keep improving" };
const EMPTY: Resp = { level: null, not_applicable: false, evidence_checked: false };

function parseScale(scale: Template["scale"]): ScaleRow[] {
  return scale.map((s) => {
    if (typeof s !== "string") return s;
    const [lvl, name, description] = s.split("::").map((x) => x.trim());
    return { level: Number(lvl), name, description };
  });
}

export function Assessment() {
  const { me } = useApp();
  const tpl = useApi<Template>("/assessment/template");
  const [guest, setGuest, ready] = useLocal<Record<string, Resp>>(GUEST_KEY, {});
  const [responses, setResponses] = useState<Record<string, Resp>>({});
  const [loaded, setLoaded] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [savedId, setSavedId] = useState<number | null>(null);
  const [title, setTitle] = useState("My assessment");
  const [status, setStatus] = useState<string | null>(null);
  const canSave = !!me?.authenticated && ["organization_assessment_user", "reviewer", "administrator"].includes(me.role);
  const mine = useApi<{ items: Saved[] }>(canSave ? "/assessments" : null);
  const seq = useRef(0);

  useEffect(() => { if (ready && !loaded) { setResponses(guest); setLoaded(true); } }, [ready, loaded, guest]);
  // Guest answers are mirrored to this browser only; saved assessments live on the server and are not mirrored locally.
  useEffect(() => { if (loaded && savedId === null) setGuest(responses); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [responses, loaded, savedId]);

  const validKeys = useMemo(() => new Set((tpl.data?.domains ?? []).flatMap((d) => d.practices.map((p) => p.key))), [tpl.data]);
  const payload = useMemo(() => Object.entries(responses)
    .filter(([k, r]) => validKeys.has(k) && (r.not_applicable || r.level !== null))
    .map(([question_key, r]) => ({ question_key, level: r.not_applicable ? null : r.level, not_applicable: r.not_applicable, evidence_checked: !r.not_applicable && r.evidence_checked })), [responses, validKeys]);

  useEffect(() => {
    if (!tpl.data) return;
    const id = ++seq.current;
    const t = setTimeout(() => {
      apiSend<Report>("POST", "/assessment/score", { responses: payload })
        .then((r) => { if (id === seq.current) { setReport(r); setScoreError(null); } })
        .catch((e) => { if (id === seq.current) setScoreError(e.message); });
    }, 250);
    return () => clearTimeout(t);
  }, [payload, tpl.data]);

  if (tpl.loading) return <Loading label="Loading assessment" />;
  if (tpl.error || !tpl.data) return <ErrorState message={tpl.error ?? "Assessment template unavailable"} onRetry={tpl.reload} />;
  const t = tpl.data;
  const scale = parseScale(t.scale);
  const set = (key: string, patch: Partial<Resp>) => setResponses((s) => ({ ...s, [key]: { ...(s[key] ?? EMPTY), ...patch } }));
  const answeredCount = report ? report.completion.answered + report.completion.not_applicable : 0;

  async function save() {
    setStatus(null);
    try {
      const body = { title: title.trim() || "My assessment", responses: payload };
      const r = savedId ? await apiSend<any>("PUT", `/assessments/${savedId}`, body) : await apiSend<any>("POST", "/assessments", body);
      setSavedId(r.id); setStatus(`Saved privately to your account at ${new Date().toLocaleTimeString()}.`); mine.reload();
    } catch (e: any) { setStatus(`Could not save: ${e.message}`); }
  }
  async function load(id: number) {
    try {
      const r = await apiGet<any>(`/assessments/${id}`);
      setResponses(Object.fromEntries(r.responses.map((x: any) => [x.question_key, { level: x.level ?? null, not_applicable: !!x.not_applicable, evidence_checked: !!x.evidence_checked }])));
      setSavedId(r.id); setTitle(r.title); setStatus(`Loaded “${r.title}”.`);
    } catch (e: any) { setStatus(`Could not load: ${e.message}`); }
  }
  async function remove(id: number) {
    try { await apiSend("DELETE", `/assessments/${id}`); if (savedId === id) { setSavedId(null); setResponses({}); } mine.reload(); setStatus("Assessment deleted."); }
    catch (e: any) { setStatus(`Could not delete: ${e.message}`); }
  }
  const startNew = () => { setSavedId(null); setResponses({}); setTitle("My assessment"); setStatus(null); };

  const stamp = new Date().toISOString().slice(0, 10);
  function exportJson() {
    const doc = { template: t.slug, exported: stamp, notice: "Private self-assessment export. Keep it within your organisation.", responses: payload, report };
    downloadBlob(`self-assessment-${stamp}.json`, new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" }));
  }
  function exportCsv() {
    const rows = t.domains.flatMap((d) => d.practices.map((p) => {
      const r = responses[p.key] ?? EMPTY;
      return [d.name, p.key, p.text, r.not_applicable ? "not applicable" : r.level === null ? "unanswered" : r.level, r.not_applicable || r.level === null ? "" : scale.find((s) => s.level === r.level)?.name ?? "", r.evidence_checked && !r.not_applicable ? "yes" : "no"];
    }));
    downloadBlob(`self-assessment-responses-${stamp}.csv`, new Blob([toCsv(["domain", "practice_key", "practice", "level", "level_name", "evidence_confirmed"], rows)], { type: "text/csv" }));
  }

  return (
    <div className="space-y-5">
      <Callout tone="caution" title="Read this first">{t.disclaimer} Only a level, a not-applicable flag and an evidence tick are recorded for each practice - there is nowhere to type facility names, addresses or other site details, and you should not add them to the assessment title.</Callout>
      <Callout title="Your results are private">Results are private to you. Guest answers stay in this browser and are scored without being stored or logged. Saved assessments are visible only to their owner and are never placed in search, the knowledge graph, analytics, shared collections or the assistant.</Callout>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,480px)]">
        <div className="min-w-0 space-y-3">
          <Card className="no-print">
            <h2 className="text-base font-semibold">How to answer</h2>
            <dl className="mt-2 grid gap-x-5 gap-y-1 text-sm sm:grid-cols-2">{scale.map((s) => <div key={s.level}><dt className="inline font-medium">{s.level} {s.name}: </dt><dd className="inline text-muted">{s.description}</dd></div>)}</dl>
            <p className="mt-2 text-sm text-muted">Every practice starts as <strong className="text-fg">Unanswered</strong>, which is left out of the averages - it is never counted as zero. Choose <strong className="text-fg">Not applicable</strong> when a practice does not fit your organisation; it is also excluded. You can return a practice to Unanswered at any time.</p>
          </Card>
          <div className="no-print flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setOpen(Object.fromEntries(t.domains.map((d) => [d.key, true])))}>Expand all domains</Button>
            <Button size="sm" onClick={() => setOpen({})}>Collapse all</Button>
          </div>
          {t.domains.map((d) => {
            const dr = report?.domains.find((x) => x.key === d.key);
            const isOpen = !!open[d.key];
            return (
              <section key={d.key} className="no-print rounded-lg border border-line bg-surface">
                <h2><button type="button" aria-expanded={isOpen} aria-controls={`dom-${d.key}`} onClick={() => setOpen((o) => ({ ...o, [d.key]: !isOpen }))} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left">
                  <span className="flex-1 font-semibold">{d.name}</span>
                  <span className="text-xs text-muted">{dr?.answered ?? 0} rated{dr?.not_applicable ? ` · ${dr.not_applicable} n/a` : ""} of {d.practices.length}</span>
                  {dr?.average != null ? <Badge tone={dr.average >= 3 ? "positive" : dr.average >= 2 ? "accent" : "caution"}>{dr.average.toFixed(1)} · {dr.level_name}</Badge> : <Badge>No answers</Badge>}
                </button></h2>
                <div id={`dom-${d.key}`} hidden={!isOpen} className="border-t border-line px-4 py-3">
                  {d.description && <p className="mb-3 text-sm text-muted">{d.description}</p>}
                  <ul className="space-y-5">
                    {d.practices.map((p) => {
                      const r = responses[p.key] ?? EMPTY;
                      const sel = r.not_applicable ? "na" : r.level === null ? "none" : String(r.level);
                      const opt = (value: string, label: string, sr: string, onPick: () => void) => (
                        <label key={value} title={sr} className={cx("inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-md border px-2 text-sm font-medium focus-within:ring-2 focus-within:ring-[var(--accent)]",
                          sel === value ? "border-transparent bg-accent text-accent-fg" : "border-line text-muted hover:text-fg")}>
                          <input type="radio" className="sr-only" name={`q-${p.key}`} value={value} checked={sel === value} onChange={onPick} />{label}<span className="sr-only"> {sr}</span></label>
                      );
                      return (
                        <li key={p.key}>
                          <fieldset>
                            <legend className="text-[0.95rem]">{p.text}</legend>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1">
                              {opt("none", "Unanswered", "", () => set(p.key, { level: null, not_applicable: false, evidence_checked: false }))}
                              {scale.map((s) => opt(String(s.level), String(s.level), `${s.name}: ${s.description}`, () => set(p.key, { level: s.level, not_applicable: false })))}
                              {opt("na", "Not applicable", "", () => set(p.key, { level: null, not_applicable: true, evidence_checked: false }))}
                              {r.level !== null && <span className="ml-1 text-xs text-muted">{scale.find((s) => s.level === r.level)?.name}</span>}
                            </div>
                            <label className={cx("mt-1.5 flex items-start gap-2 text-sm", r.level === null ? "text-muted/60" : "text-muted")}>
                              <input type="checkbox" className="mt-1" disabled={r.level === null} checked={r.evidence_checked && r.level !== null} onChange={(e) => set(p.key, { evidence_checked: e.target.checked })} />
                              <span>Evidence checked{p.evidence ? <> - for example: {p.evidence}</> : null}{r.level === null && <span className="sr-only"> (rate the practice first)</span>}</span></label>
                          </fieldset>
                        </li>
                      );
                    })}
                  </ul>
                  {dr?.read_more && <p className="mt-3 text-sm"><Link className="link" href={dr.read_more}>Read guidance for this domain</Link></p>}
                </div>
              </section>
            );
          })}
        </div>

        <div className="space-y-5">
          <Card aria-live="polite">
            <CardTitle sub={report ? `${report.completion.answered} rated, ${report.completion.not_applicable} not applicable, of ${report.completion.practices} practices (${report.completion.percent_answered}% answered) · evidence confirmed for ${report.completion.evidence_confirmed}` : undefined}
              action={<><Button size="sm" onClick={() => window.print()}><Printer size={14} aria-hidden />Print report</Button><Button size="sm" onClick={exportJson} disabled={!report}><Download size={14} aria-hidden />JSON</Button><Button size="sm" onClick={exportCsv}><Download size={14} aria-hidden />CSV</Button></>}>Your private profile</CardTitle>
            <p className="mb-2 hidden text-xs text-muted print:block">{t.name} · printed {stamp} · private to its owner</p>
            {scoreError && <p role="alert" className="text-sm text-danger">Scoring is unavailable: {scoreError}</p>}
            {report && answeredCount === 0 && <p className="py-6 text-center text-sm text-muted">Open a domain and rate a practice to see your profile. Unanswered practices are left out of averages - they are not counted as zero.</p>}
            {report && answeredCount > 0 && (
              <>
                <p className="num text-3xl font-semibold">{report.overall?.toFixed(1) ?? "—"}<span className="ml-2 text-sm font-normal text-muted">of 5 · average of rated practices</span></p>
                <MaturityRadar title="Maturity by domain" height={420} domains={report.domains}
                  reference={{ level: report.target_level, label: `Illustrative reference: ${report.levels[report.target_level] ?? report.target_level}` }} />
                <p className="text-xs text-muted">Domains with no rated practices are left as gaps in the line and labelled “no answers”. The dashed ring is an illustrative reference at “{report.levels[report.target_level]}”, not a required or regulatory level.</p>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                  {[["Rated", report.completion.answered], ["Not applicable", report.completion.not_applicable], ["Unanswered", report.completion.practices - report.completion.answered - report.completion.not_applicable], ["Evidence checked", report.completion.evidence_confirmed]].map(([k, v]) => (
                    <div key={k as string} className="rounded-md bg-surface-2 p-2"><dt className="text-xs text-muted">{k}</dt><dd className="num text-lg font-semibold">{v}</dd></div>
                  ))}
                </dl>
              </>
            )}
          </Card>
          <Card className="no-print">
            <CardTitle>Where your answers are kept</CardTitle>
            {canSave ? (
              <div className="space-y-3">
                <p className="text-sm text-muted">{savedId ? "Editing a saved assessment. It is stored on the server, visible only to you." : "Not saved to your account yet; currently kept in this browser."}</p>
                <Field label="Title" htmlFor="as-title" hint="A neutral label such as “Q3 review”. Do not use facility names or addresses."><input id="as-title" className={inputClass} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
                <div className="flex flex-wrap gap-2"><Button variant="primary" onClick={save}>{savedId ? "Save changes" : "Save to my account"}</Button><Button onClick={startNew}>Start new</Button></div>
                {mine.data && mine.data.items.length > 0 && <ul className="divide-y divide-line text-sm">{mine.data.items.map((a) => <li key={a.id} className="flex flex-wrap items-center gap-2 py-1.5"><button type="button" className="link text-left" onClick={() => load(a.id)}>{a.title}</button><span className="text-xs text-muted">{a.overall?.toFixed(1) ?? "—"} · {a.percent_answered}% answered · {a.updated_at.slice(0, 10)}</span><span className="ml-auto"><ConfirmButton confirmLabel="Delete" onConfirm={() => remove(a.id)}>Delete</ConfirmButton></span></li>)}</ul>}
              </div>
            ) : (
              <div className="space-y-2 text-sm text-muted">
                <p><strong className="text-fg">Guest mode.</strong> Your answers are kept only in this browser. Scoring sends them to the server, which calculates the result and does not store or log them.</p>
                <p>{me?.authenticated ? "Your account type cannot save assessments. Register an organisation assessment account to save privately." : <><Link className="link" href="/account">Create an organisation assessment account</Link> to save privately and return later.</>}</p>
                <ConfirmButton confirmLabel="Clear all answers" onConfirm={() => setResponses({})}>Clear my answers</ConfirmButton>
              </div>
            )}
            {status && <p role="status" className="mt-2 text-sm">{status}</p>}
          </Card>
        </div>
      </div>

      {report && answeredCount > 0 && (
        <Card className="print-break">
          <CardTitle sub="Built from your rated practices. A starting point for discussion, not professional advice.">Improvement roadmap</CardTitle>
          <div className="grid gap-4 md:grid-cols-3">
            {HORIZONS.map((h) => {
              const items = report.roadmap[h] ?? [];
              return (
                <section key={h} aria-labelledby={`rm-${h}`}>
                  <h3 id={`rm-${h}`} className="flex items-center gap-2 text-sm font-semibold"><Badge tone={h === "30-day" ? "danger" : h === "90-day" ? "caution" : "neutral"}>{h}</Badge><span className="font-normal text-muted">({items.length})</span></h3>
                  <p className="mt-0.5 text-xs text-muted">{HORIZON_TEXT[h]}</p>
                  {items.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing in this horizon.</p> : (
                    <ul className="mt-2 space-y-1.5 text-sm">{items.map((a, i) => (
                      <li key={`${a.practice_key ?? a.practice}-${i}`} className="break-inside-avoid rounded-md border border-line p-2">
                        <p className="text-xs text-muted">{a.domain}{a.level_name ? ` · currently ${a.level_name}` : ""}</p>
                        <p>{a.practice}</p>
                        {a.reason && <p className="mt-0.5 text-xs text-muted">{a.reason}</p>}
                        {a.evidence_to_build && <p className="mt-0.5 text-xs text-muted">Evidence to build: {a.evidence_to_build}</p>}
                        {a.read_more && <Link className="link no-print mt-0.5 inline-block text-xs" href={a.read_more}>Read guidance</Link>}
                      </li>
                    ))}</ul>
                  )}
                </section>
              );
            })}
          </div>
        </Card>
      )}

      {report && answeredCount > 0 && (
        <Card className="hidden print:block">
          <CardTitle>Responses</CardTitle>
          <table className="w-full text-xs"><thead><tr className="text-left"><th scope="col">Domain</th><th scope="col">Practice</th><th scope="col">Answer</th><th scope="col">Evidence</th></tr></thead>
            <tbody>{t.domains.flatMap((d) => d.practices.map((p) => { const r = responses[p.key] ?? EMPTY; return (
              <tr key={p.key} className="border-t border-line align-top"><td className="pr-2">{d.name}</td><td className="pr-2">{p.text}</td><td className="pr-2">{r.not_applicable ? "Not applicable" : r.level === null ? "Unanswered" : `${r.level} ${scale.find((s) => s.level === r.level)?.name ?? ""}`}</td><td>{r.evidence_checked && !r.not_applicable && r.level !== null ? "Yes" : "-"}</td></tr>); }))}</tbody></table>
        </Card>
      )}

      {report && (
        <Card>
          <h2 className="text-base font-semibold">Method and disclaimer</h2>
          <p className="mt-1 text-sm text-muted">{report.method}</p>
          <p className="mt-1 text-sm text-muted">{report.disclaimer}</p>
        </Card>
      )}
    </div>
  );
}
