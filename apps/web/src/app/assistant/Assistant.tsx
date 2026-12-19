"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Send } from "lucide-react";
import { Badge, Button, Callout, Card, ErrorState, Loading, cx } from "@atlas/ui";
import { apiSend, useApi } from "@/lib/client";

type Passage = { n: number; title: string; type: string; route: string; heading: string | null; text: string; sources: { slug: string; name: string; url: string | null }[] };
type Answer = { question: string; mode: string; retrieval?: string; answer: string; passages: Passage[]; citations: { slug: string; name: string; publisher: string | null; url: string | null }[]; related: { title: string; type: string; route: string }[]; generated: boolean; declined: boolean; confidence: string; notice: string };
type Status = { name?: string; mode: string; generative: boolean; description: string; examples: string[]; retrieval_methods?: string[]; read_only?: boolean };
type Retrieval = "hybrid" | "tfidf" | "keyword";
const RETRIEVAL: Record<Retrieval, { label: string; help: string }> = {
  hybrid: { label: "Hybrid", help: "Combines TF-IDF similarity with keyword matching. The best default." },
  tfidf: { label: "TF-IDF", help: "Ranks passages by weighted term similarity to your question." },
  keyword: { label: "Keyword", help: "Matches the exact words in your question. Predictable but literal." },
};

export function Assistant() {
  const status = useApi<Status>("/assistant/status");
  const [mode, setMode] = useState<"beginner" | "advanced">("beginner");
  const [retrieval, setRetrieval] = useState<Retrieval>("hybrid");
  const [q, setQ] = useState("");
  const [turns, setTurns] = useState<Answer[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  async function ask(question: string) {
    const text = question.trim();
    if (text.length < 3 || busy) return;
    setBusy(true); setError(null);
    try { const a = await apiSend<Answer>("POST", "/assistant/ask", { question: text, mode, retrieval }); setTurns((t) => [...t, a]); setQ(""); setTimeout(() => endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 50); }
    catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-4">
        {status.data && <Callout title={status.data.generative ? "AI-written answers, grounded in Atlas content" : "Retrieval mode (no AI model configured)"}>{status.data.description} {status.data.generative ? "Check the cited passages before relying on an answer." : "The platform is fully usable this way; an administrator can enable written answers by configuring an API key."}</Callout>}
        {status.error && <ErrorState message={status.error} onRetry={status.reload} />}
        {turns.length === 0 && !busy && status.data && (
          <Card>
            <h2 className="text-base font-semibold">Try a question</h2>
            <ul className="mt-2 flex flex-wrap gap-2">{status.data.examples.map((e) => <li key={e}><button type="button" className="rounded-full border border-line bg-surface px-3 py-1.5 text-left text-sm hover:border-accent" onClick={() => ask(e)}>{e}</button></li>)}</ul>
          </Card>
        )}
        <div className="space-y-4" aria-live="polite">
          {turns.map((t, i) => (
            <article key={i} className="space-y-3">
              <p className="ml-auto w-fit max-w-[85%] rounded-xl rounded-br-sm bg-accent px-4 py-2 text-sm text-accent-fg">{t.question}</p>
              <Card className={cx(t.declined && "!border-caution")}>
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  {t.declined ? <Badge tone="caution">Outside what the assistant can help with</Badge> : <><Badge tone={t.generated ? "accent" : "neutral"}>{t.generated ? "AI-written from Atlas passages" : "Retrieved Atlas passages"}</Badge><Badge tone={t.confidence === "well covered" ? "positive" : "caution"}>Confidence: {t.confidence}</Badge>{t.retrieval && <Badge>Retrieval: {RETRIEVAL[t.retrieval as Retrieval]?.label ?? t.retrieval}</Badge>}<Badge>{t.mode}</Badge></>}
                </div>
                <div className="max-w-[75ch] space-y-2 text-[0.95rem] leading-relaxed">{t.answer.split(/\n{2,}/).map((p, k) => <p key={k}>{p}</p>)}</div>
                {t.passages.length > 0 && (
                  <details className="mt-3 text-sm" open={!t.generated}><summary className="cursor-pointer font-medium text-accent">Passages used ({t.passages.length})</summary>
                    <ol className="mt-2 space-y-2">{t.passages.map((p) => (
                      <li key={p.n} className="rounded-md border border-line p-3"><p className="text-xs text-muted">[{p.n}] {p.type}{p.heading ? ` · ${p.heading}` : ""}</p><p className="font-medium"><Link className="link" href={p.route}>{p.title}</Link></p><p className="mt-1 text-muted">{p.text}</p></li>
                    ))}</ol>
                  </details>
                )}
                {t.citations.length > 0 && <p className="mt-3 text-xs text-muted">Underlying sources: {t.citations.map((c, k) => <span key={c.slug}>{k > 0 && "; "}{c.url ? <a className="link" href={c.url} target="_blank" rel="noreferrer noopener">{c.name}</a> : c.name}</span>)}</p>}
                {t.related.length > 0 && <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm"><span className="text-xs text-muted">Keep reading:</span>{t.related.slice(0, 5).map((r) => <Link key={r.route} href={r.route} className="rounded-full border border-line px-2.5 py-0.5 text-xs hover:border-accent">{r.title}</Link>)}</p>}
                <p className="mt-3 text-xs text-muted">{t.notice}</p>
              </Card>
            </article>
          ))}
          {busy && <Loading label="Finding relevant passages" rows={1} />}
          {error && <ErrorState message={error} />}
          <div ref={endRef} />
        </div>
        <form className="no-print sticky bottom-3 flex items-end gap-2 rounded-xl border border-line bg-surface p-2 shadow-lg" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
          <label className="flex-1"><span className="sr-only">Your question</span>
            <textarea rows={2} maxLength={600} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(q); } }} placeholder="Ask about commercial facilities - subsectors, building systems, operations, security, safety or regulations…" className="w-full resize-none bg-transparent px-2 py-1 text-sm outline-none placeholder:text-muted" /></label>
          <Button type="submit" variant="primary" disabled={busy || q.trim().length < 3} aria-label="Ask"><Send size={15} aria-hidden />Ask</Button>
        </form>
      </div>
      <aside className="space-y-4">
        <Card>
          <h2 className="text-base font-semibold">Answer style</h2>
          <div role="radiogroup" aria-label="Answer style" className="mt-2 grid grid-cols-2 gap-2">
            {(["beginner", "advanced"] as const).map((m) => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={cx("rounded-md border px-3 py-2 text-sm font-medium capitalize", mode === m ? "border-transparent bg-accent text-accent-fg" : "border-line text-muted hover:text-fg")}>{m}</button>)}
          </div>
          <p className="mt-2 text-xs text-muted">Beginner keeps answers short and plain. Advanced retrieves more passages and keeps technical terms.</p>
        </Card>
        <Card>
          <h2 className="text-base font-semibold">Retrieval method</h2>
          <div role="radiogroup" aria-label="Retrieval method" className="mt-2 grid grid-cols-3 gap-2">
            {(Object.keys(RETRIEVAL) as Retrieval[]).filter((r) => !status.data?.retrieval_methods || status.data.retrieval_methods.includes(r)).map((r) => <button key={r} type="button" role="radio" aria-checked={retrieval === r} onClick={() => setRetrieval(r)} className={cx("rounded-md border px-2 py-2 text-sm font-medium", retrieval === r ? "border-transparent bg-accent text-accent-fg" : "border-line text-muted hover:text-fg")}>{RETRIEVAL[r].label}</button>)}
          </div>
          <p className="mt-2 text-xs text-muted">{RETRIEVAL[retrieval].help}</p>
        </Card>
        <Card>
          <h2 className="text-base font-semibold">Read-only and grounded</h2>
          <p className="mt-2 text-sm text-muted">The assistant only reads published Atlas content. It cannot change data, see private assessments or browse the web, and every answer lists the passages and sources it used. Security and safety answers are defensive and educational.</p>
        </Card>
        <Card>
          <h2 className="text-base font-semibold">What it will not do</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>Explain how to attack, bypass or disrupt security, safety or building systems, or how to cause harm at a venue or event</li>
            <li>Locate, profile, rank or assess the security of real facilities, venues or organisations</li>
            <li>Use private assessments or unpublished records</li>
            <li>Give legal, safety or compliance advice</li>
            <li>Invent citations: if the Atlas does not cover a topic, it says so</li>
          </ul>
        </Card>
        {turns.length > 0 && <Button onClick={() => setTurns([])}>Clear conversation</Button>}
      </aside>
    </div>
  );
}
