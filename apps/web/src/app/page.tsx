import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import type { Kpi } from "@atlas/types";
import { Callout, Card, buttonClass, formatPeriod, formatValue } from "@atlas/ui";
import { Icon } from "@/components/Icon";
import { api } from "@/lib/api";
import { EXTRA_LINKS, MODULE_COUNT, NAV, SUBSECTORS } from "@/lib/nav";

const PATHS = [
  { title: "New to the sector?", body: "Start with what commercial facilities are and why malls, hotels, stadiums and theaters are critical infrastructure.", href: "/academy", cta: "Browse the courses" },
  { title: "Follow a guided path", body: "See how a payment card moves through a store's systems, and which controls protect it.", href: "/graph?path=protecting-payment-data", cta: "Open the guided path" },
  { title: "See the numbers", body: "National statistics, each with its definition, year, source and limits.", href: "/overview", cta: "Open the dashboard" },
  { title: "Strengthen defenses", body: "Browse defensive controls by NIST CSF function, then self-assess privately.", href: "/cyber-defense", cta: "Open the defense center" },
];

export default async function Home() {
  const overview = await api<{ kpis: Kpi[]; coverage: any }>("/overview").catch(() => null);
  const pick = (id: string) => overview?.kpis.find((k) => k.id === id);
  const headline = ["cbp-retail-estab", "cbp-accom-estab", "qcew-retail-emp", "cbecs-buildings"].map(pick).filter(Boolean) as Kpi[];
  return (
    <div className="space-y-8">
      <section className="rounded-xl bg-nav px-5 py-8 text-white sm:px-9 sm:py-11">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#67d4ec]">Applied Insight · Critical infrastructure sector 02 of 16</p>
        <h1 className="mt-2 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">Commercial Facilities Intelligence Atlas</h1>
        <p className="mt-3 max-w-2xl text-base text-nav-fg">Understanding, visualizing and protecting America’s commercial facilities infrastructure — the stores, hotels, venues, stadiums, casinos and office properties where people gather — for students, researchers, professionals and the public.</p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Link href="/overview" className="inline-flex items-center gap-1.5 rounded-md bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white hover:bg-[#115e59]">Explore the national overview<ArrowRight size={15} aria-hidden /></Link>
          <Link href="/academy" className="inline-flex items-center gap-1.5 rounded-md border border-white/25 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">Start learning</Link>
          <Link href="/assistant" className="inline-flex items-center gap-1.5 rounded-md border border-white/25 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">Ask a question</Link>
        </div>
        {headline.length > 0 && (
          <dl className="mt-8 grid gap-x-8 gap-y-4 border-t border-white/15 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            {headline.map((k) => (
              <div key={k.id}>
                <dt className="text-xs text-nav-muted">{k.label}</dt>
                <dd className="num mt-0.5 text-2xl font-semibold">{formatValue(k.observation.value, k.observation.unit)}</dd>
                <dd className="text-xs text-nav-muted">{formatPeriod(k.observation.period, k.observation.period_type)} · {k.observation.source.publisher}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {!overview && <Callout tone="caution" title="The data service is not running">Pages that show statistics need the API. Start it with <code>pnpm dev:api</code> and reload.</Callout>}

      <section aria-labelledby="subs">
        <h2 id="subs" className="mb-3 text-lg font-semibold">Eight subsectors</h2>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {SUBSECTORS.map((s) => (
            <li key={s.slug}><Link href={`/subsectors/${s.slug}`} className="group flex items-center gap-3 rounded-lg border border-line bg-surface p-3 hover:border-accent">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-accent-soft text-accent"><Icon name={s.icon} size={18} /></span>
              <span className="text-sm font-semibold group-hover:text-accent">{s.name}</span>
            </Link></li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="paths">
        <h2 id="paths" className="mb-3 flex items-center gap-2 text-lg font-semibold"><Compass size={18} aria-hidden className="text-accent" />Where would you like to start?</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PATHS.map((p) => (
            <Card key={p.href} as="div" className="flex flex-col">
              <h3 className="font-semibold">{p.title}</h3>
              <p className="mt-1 text-sm text-muted">{p.body}</p>
              <Link href={p.href} className={`${buttonClass("secondary", "sm")} mt-auto self-start !mt-3`}>{p.cta}<ArrowRight size={13} aria-hidden /></Link>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="modules">
        <h2 id="modules" className="mb-1 text-lg font-semibold">All {MODULE_COUNT} modules</h2>
        <p className="mb-4 text-sm text-muted">Grouped the same way as the navigation. Press <kbd className="rounded border border-line px-1 text-xs">Ctrl K</kbd> or <kbd className="rounded border border-line px-1 text-xs">/</kbd> to search everything.</p>
        <div className="space-y-6">
          {NAV.map((g) => (
            <div key={g.key}>
              <div className="mb-2 flex items-baseline gap-3">
                <h3 className="font-semibold"><Link href={`/browse/${g.key}`} className="hover:underline">{g.title}</Link></h3>
                <p className="text-sm text-muted">{g.blurb}</p>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {g.modules.map((m) => (
                  <li key={m.href}>
                    <Link href={m.href} className="group flex h-full items-start gap-3 rounded-lg border border-line bg-surface p-3 hover:border-accent">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-accent-soft text-accent"><Icon name={m.icon} /></span>
                      <span className="min-w-0"><span className="block text-sm font-semibold group-hover:text-accent">{m.title}</span><span className="block text-xs text-muted">{m.purpose}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <h3 className="mb-2 font-semibold">Tools</h3>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {EXTRA_LINKS.map((m) => (
                <li key={m.href}><Link href={m.href} className="group flex h-full items-start gap-3 rounded-lg border border-line bg-surface p-3 hover:border-accent">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-accent-soft text-accent"><Icon name={m.icon} /></span>
                  <span className="min-w-0"><span className="block text-sm font-semibold group-hover:text-accent">{m.title}</span><span className="block text-xs text-muted">{m.purpose}</span></span>
                </Link></li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <Callout title="How to read this Atlas">
        Statistics are public, aggregated and dated; each shows its source and limitations, and missing values are shown as missing rather than zero. Facility archetypes are generic types — no real site’s layout, location or security posture appears anywhere — simulations are fictional, and safety and security content is educational and defensive. See <Link className="link" href="/data">Data and methodology</Link>.
      </Callout>
    </div>
  );
}
