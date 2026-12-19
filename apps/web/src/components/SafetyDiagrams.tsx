import type { ReactNode } from "react";
import { Card } from "@atlas/ui";

/*
 * Conceptual teaching diagrams for commercial facilities. They illustrate general, widely taught risk-management ideas.
 * They contain no numbers and describe no real site, layout, camera or staffing position.
 * Every SVG has an accessible name and a visible description; steps are also listed as text for screen readers.
 */
const T = "fill-[var(--fg)] text-[11px]";
const M = "fill-[var(--muted)] text-[10px]";

function Frame({ title, children, description, steps }: { title: string; description: ReactNode; steps?: string[]; children: ReactNode }) {
  return (
    <Card>
      <figure>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-muted">{description}</p>
        <div className="mt-3">{children}</div>
        {steps && <ol className="sr-only">{steps.map((s) => <li key={s}>{s}</li>)}</ol>}
        <figcaption className="mt-2 text-xs text-muted">Conceptual diagram for learning. It describes no real facility.</figcaption>
      </figure>
    </Card>
  );
}

/** A closed cycle of stages drawn around a circle, with arrowheads showing direction. */
function Cycle({ stages, label, centre }: { stages: string[]; label: string; centre?: [string, string?] }) {
  const cx = 280, cy = 132, r = 98, n = stages.length;
  const at = (i: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + r * 1.75 * Math.cos(a), cy + r * Math.sin(a)] as const; };
  return (
    <svg viewBox="0 0 560 270" role="img" aria-label={label} className="w-full">
      <ellipse cx={cx} cy={cy} rx={r * 1.75} ry={r} fill="none" stroke="var(--line)" strokeWidth="2" />
      {stages.map((_, i) => {
        const a = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / n;
        const x = cx + r * 1.75 * Math.cos(a), y = cy + r * Math.sin(a);
        const deg = (Math.atan2(r * Math.cos(a), -r * 1.75 * Math.sin(a)) * 180) / Math.PI;
        return <path key={`a${i}`} d="M -5 -6 L 4 0 L -5 6" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" transform={`translate(${x} ${y}) rotate(${deg})`} />;
      })}
      {stages.map((s, i) => {
        const [x, y] = at(i);
        const w = Math.max(84, s.length * 5.8 + 18);
        return (
          <g key={s}>
            <rect x={x - w / 2} y={y - 16} width={w} height="32" rx="16" fill="var(--surface-2)" stroke={`var(--series-${(i % 8) + 1})`} strokeWidth="2" />
            <text x={x} y={y + 4} textAnchor="middle" className="fill-[var(--fg)] text-[10.5px]">{s}</text>
          </g>
        );
      })}
      {centre && <><text x={cx} y={cy} textAnchor="middle" className="fill-[var(--fg)] text-[12px] font-semibold">{centre[0]}</text>{centre[1] && <text x={cx} y={cy + 16} textAnchor="middle" className={M}>{centre[1]}</text>}</>}
    </svg>
  );
}

export function HierarchyOfControls() {
  const rows: [string, string][] = [["Elimination", "Remove the hazard altogether"], ["Substitution", "Replace it with something less hazardous"], ["Engineering controls", "Separate people from the hazard by design"], ["Administrative controls", "Change procedures, schedules and training"], ["Protective equipment", "Protect the individual worker"]];
  return (
    <Frame title="Hierarchy of controls" steps={rows.map(([a, b]) => `${a}: ${b}`)}
      description="Controls nearer the top are generally more reliable because they depend less on people doing the right thing every time. Designing hazards out of a building or event is usually cheaper than managing them later.">
      <svg viewBox="0 0 560 214" role="img" aria-label="Hierarchy of controls, from most effective (elimination) to least effective (protective equipment)." className="w-full">
        {rows.map(([name, what], i) => {
          const w = 540 - i * 70;
          return (
            <g key={name}>
              <rect x={(560 - w) / 2} y={6 + i * 38} width={w} height="32" rx="5" fill="var(--surface-2)" stroke={`var(--series-${[3, 1, 7, 4, 2][i]})`} strokeWidth="2" />
              <rect x={(560 - w) / 2} y={6 + i * 38} width="8" height="32" rx="3" fill={`var(--series-${[3, 1, 7, 4, 2][i]})`} />
              <text x="280" y={26 + i * 38} textAnchor="middle" className="fill-[var(--fg)] text-[11px] font-semibold">{name}{w > 330 ? ` — ${what}` : ""}</text>
            </g>
          );
        })}
        <text x="10" y="208" className={M}>Most effective at the top · least effective at the bottom</text>
      </svg>
    </Frame>
  );
}

export function BowTie() {
  const left = ["Equipment failure", "Human error", "External event"], right = ["Injury or illness", "Service interruption", "Financial loss"];
  return (
    <Frame title="Bow-tie concept" steps={[`Causes: ${left.join(", ")}`, "Prevention barriers", "Unwanted event", "Mitigation barriers", `Consequences: ${right.join(", ")}`]}
      description="A bow-tie puts one unwanted event in the middle. Prevention barriers on the left stop causes from reaching it; mitigation barriers on the right limit the consequences if it happens anyway.">
      <svg viewBox="0 0 560 214" role="img" aria-label="Bow-tie diagram: causes on the left pass through prevention barriers to a central unwanted event; mitigation barriers on the right limit consequences." className="w-full">
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <line x1="122" y1={60 + i * 50} x2="250" y2="110" stroke="var(--line)" strokeWidth="2" /><line x1="310" y1="110" x2="436" y2={60 + i * 50} stroke="var(--line)" strokeWidth="2" />
            <rect x="4" y={44 + i * 50} width="118" height="32" rx="6" fill="var(--surface-2)" stroke="var(--line)" /><text x="63" y={64 + i * 50} textAnchor="middle" className={T}>{left[i]}</text>
            <rect x="436" y={44 + i * 50} width="120" height="32" rx="6" fill="var(--surface-2)" stroke="var(--line)" /><text x="496" y={64 + i * 50} textAnchor="middle" className={T}>{right[i]}</text>
          </g>
        ))}
        <rect x="166" y="38" width="10" height="144" rx="3" fill="var(--series-3)" /><rect x="206" y="60" width="10" height="100" rx="3" fill="var(--series-3)" />
        <rect x="344" y="60" width="10" height="100" rx="3" fill="var(--series-1)" /><rect x="384" y="38" width="10" height="144" rx="3" fill="var(--series-1)" />
        <circle cx="280" cy="110" r="34" fill="var(--caution-soft)" stroke="var(--caution)" strokeWidth="2" /><text x="280" y="107" textAnchor="middle" className={T}>Unwanted</text><text x="280" y="121" textAnchor="middle" className={T}>event</text>
        <text x="191" y="204" textAnchor="middle" className={M}>Prevention barriers</text><text x="369" y="204" textAnchor="middle" className={M}>Mitigation barriers</text>
        <text x="63" y="28" textAnchor="middle" className={M}>Causes</text><text x="496" y="28" textAnchor="middle" className={M}>Consequences</text>
      </svg>
    </Frame>
  );
}

/** Defense in depth: concentric layers, so no single measure has to be perfect. */
export function LayeredDefense({ variant = "physical" }: { variant?: "physical" | "cyber" }) {
  const layers = variant === "physical"
    ? ["Governance, policy and culture", "Community and site context", "Building envelope", "Interior and restricted areas", "People and critical assets"]
    : ["Governance and risk management", "Identity and access", "Network segmentation", "Systems and applications", "Data and critical services"];
  return (
    <Frame title={variant === "physical" ? "Layered protection (defense in depth)" : "Defense in depth for digital systems"} steps={layers.map((l, i) => `Layer ${i + 1}: ${l}`)}
      description={variant === "physical"
        ? "Protective measures work best as several layers, each giving time and information to the next: deter, detect, delay, respond and recover. The rings are a concept, not a site plan."
        : "Independent layers mean one failed safeguard does not expose everything. Each ring should be able to detect and slow a problem that got past the one outside it."}>
      <svg viewBox="0 0 560 284" role="img" aria-label={`Concentric layers from outermost to innermost: ${layers.join(", ")}.`} className="w-full">
        {layers.map((l, i) => {
          const rx = 270 - i * 46, ry = 132 - i * 24;
          return (
            <g key={l}>
              <ellipse cx="280" cy="140" rx={rx} ry={ry} fill={i === layers.length - 1 ? "var(--accent-soft)" : "var(--surface-2)"} stroke={`var(--series-${[7, 1, 3, 4, 2][i]})`} strokeWidth="2" />
              <text x="280" y={i === layers.length - 1 ? 144 : 140 - ry + 15} textAnchor="middle" className={i === layers.length - 1 ? "fill-[var(--fg)] text-[11px] font-semibold" : "fill-[var(--fg)] text-[10px]"}>{l}</text>
            </g>
          );
        })}
      </svg>
    </Frame>
  );
}

export function EmergencyManagementCycle() {
  const stages = ["Mitigation", "Preparedness", "Response", "Recovery"];
  return (
    <Frame title="Emergency management cycle" steps={stages}
      description="Mitigation reduces the chance or impact of an emergency; preparedness builds plans, training and exercises; response protects life and property; recovery restores operations and feeds lessons back into mitigation. U.S. national doctrine also describes prevention and protection as mission areas.">
      <Cycle stages={stages} label="Emergency management cycle: mitigation, preparedness, response, recovery, then back to mitigation." centre={["All hazards", "a continuous cycle"]} />
    </Frame>
  );
}

export function ContinuityLifecycle() {
  const stages = ["Program and policy", "Business impact analysis", "Risk assessment", "Continuity strategies", "Plans and procedures", "Exercise and test", "Review and improve"];
  return (
    <Frame title="Business continuity lifecycle" steps={stages}
      description="Continuity management is a cycle: understand what matters most and how quickly it must return, choose strategies, write plans, prove them in exercises, then improve. Summarised from widely used continuity practice, not reproduced from any standard.">
      <Cycle stages={stages} label={`Business continuity lifecycle: ${stages.join(", ")}, repeating.`} centre={["Continuity", "management"]} />
    </Frame>
  );
}

export function PlanDoCheckAct() {
  const stages = ["Plan", "Do", "Check", "Act"];
  return (
    <Frame title="Plan-do-check-act" steps={["Plan: set goals and identify hazards", "Do: put controls in place", "Check: inspect, measure and investigate", "Act: correct and improve"]}
      description="Safety management systems run on a simple improvement loop: plan the controls, put them in place, check whether they work, and act on what you learn.">
      <Cycle stages={stages} label="Plan-do-check-act cycle: plan, do, check, act, repeating." centre={["Safety", "management"]} />
    </Frame>
  );
}

export function PrivacyLifecycle() {
  const stages = ["Collect", "Use", "Store and secure", "Share", "Retain", "Dispose"];
  return (
    <Frame title="Personal data lifecycle" steps={stages}
      description="Privacy obligations attach at every stage of personal data's life: collect only what is needed, use it for the stated purpose, secure it, share it under agreement, keep it only as long as necessary and dispose of it safely.">
      <Cycle stages={stages} label={`Personal data lifecycle: ${stages.join(", ")}.`} centre={["Guest, customer", "and employee data"]} />
    </Frame>
  );
}

/** The resilience curve: a qualitative picture of absorbing, adapting and recovering. No values are implied. */
export function ResilienceCurve() {
  return (
    <Frame title="The resilience curve" steps={["Normal operations", "Disruption", "Absorb: performance drops", "Adapt: operate in a degraded mode", "Recover: return to normal or better"]}
      description="Resilience is about the shape of the dip: preparation makes it shallower, adaptation keeps essential services running, and recovery shortens it. The curve is qualitative and has no scale.">
      <svg viewBox="0 0 560 220" role="img" aria-label="Qualitative resilience curve: performance is steady, drops after a disruption, holds at a degraded level while the organisation adapts, then recovers." className="w-full">
        <line x1="40" y1="180" x2="540" y2="180" stroke="var(--line)" strokeWidth="1.5" /><line x1="40" y1="20" x2="40" y2="180" stroke="var(--line)" strokeWidth="1.5" />
        <text x="540" y="198" textAnchor="end" className={M}>Time</text>
        <text x="30" y="24" textAnchor="end" className={M} transform="rotate(-90 30 24)">Service level</text>
        <path d="M 40 50 L 160 50 L 200 130 L 300 130 C 340 130 360 60 420 50 L 540 46" fill="none" stroke="var(--accent)" strokeWidth="3" />
        <path d="M 160 50 L 200 130 L 300 130 C 340 130 360 60 420 50 Z" fill="var(--accent-soft)" opacity="0.8" />
        <line x1="160" y1="30" x2="160" y2="180" stroke="var(--caution)" strokeDasharray="4 4" /><text x="160" y="24" textAnchor="middle" className={M}>Disruption</text>
        <text x="190" y="160" textAnchor="middle" className={T}>Absorb</text><text x="250" y="160" textAnchor="middle" className={T}>Adapt</text><text x="370" y="160" textAnchor="middle" className={T}>Recover</text>
        <text x="100" y="42" textAnchor="middle" className={M}>Normal operations</text>
      </svg>
    </Frame>
  );
}

/** Supply chain: tiers of dependency around an operating facility. */
export function DependencyTiers() {
  const tiers = ["Your operations", "Direct suppliers and service providers", "Their suppliers", "Shared infrastructure: power, water, communications, transport"];
  return (
    <Frame title="Tiers of dependency" steps={tiers}
      description="Many disruptions start several tiers away. Mapping which goods, services and utilities each critical activity relies on shows where a backup supplier, buffer stock or manual workaround is worth having.">
      <svg viewBox="0 0 560 200" role="img" aria-label={`Tiers of dependency from the centre outward: ${tiers.join(", ")}.`} className="w-full">
        {tiers.map((t, i) => {
          const w = 160 + i * 128;
          return <rect key={t} x={(560 - w) / 2} y={100 - (24 + i * 22)} width={w} height={(24 + i * 22) * 2} rx="12" fill={i === 0 ? "var(--accent-soft)" : "none"} stroke={`var(--series-${[3, 1, 7, 4][i]})`} strokeWidth="2" />;
        })}
        {tiers.map((t, i) => <text key={`l${t}`} x="280" y={i === 0 ? 104 : 100 - (24 + i * 22) + 15} textAnchor="middle" className={i === 0 ? "fill-[var(--fg)] text-[11px] font-semibold" : M}>{t}</text>)}
      </svg>
    </Frame>
  );
}
