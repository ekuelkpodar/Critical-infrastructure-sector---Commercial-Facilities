"use client";
import { Card, CardTitle, Select } from "@atlas/ui";
import { LineChart } from "@/components/charts";
import { useUrlState } from "@/lib/urlstate";
import { SUBSECTORS } from "@/lib/nav";

export type FootprintPoint = { period: string; subsectors: { subsector: string; value: number | null; missing: string[] }[] };
export type ProgramTrend = { program: string; label: string; unit: string; source?: string; points: FootprintPoint[] };

/** One subsector's footprint over time, one chart per statistical program. Programs are never spliced into one series. */
export function FootprintTrend({ programs, measureLabel }: { programs: ProgramTrend[]; measureLabel: string }) {
  const [s, set] = useUrlState({ sub: "lodging" });
  const sub = SUBSECTORS.find((x) => x.slug === s.sub) ?? SUBSECTORS[2];
  return (
    <Card>
      <CardTitle sub="Each program is charted separately: CBP and QCEW count differently and have different reference years. A gap means a counted component was withheld that year."
        action={<Select label="Subsector" value={sub.slug} onChange={(v) => set({ sub: v })} options={SUBSECTORS.map((x) => ({ value: x.slug, label: x.name }))} />}>
        {measureLabel} footprint over time: {sub.name}
      </CardTitle>
      <div className="grid gap-5 lg:grid-cols-2">
        {programs.map((p) => {
          const data = p.points.map((pt) => [pt.period, pt.subsectors.find((x) => x.subsector === sub.slug)?.value ?? null] as [string, number | null]);
          const gaps = p.points.filter((pt) => pt.subsectors.find((x) => x.subsector === sub.slug)?.value == null);
          return (
            <div key={p.program}>
              <h3 className="mb-1 text-sm font-semibold">{p.label}</h3>
              {data.length ? <LineChart height={240} title={`${sub.name} ${measureLabel.toLowerCase()} footprint, ${p.label}`} unit={p.unit} zeroBased source={p.source} series={[{ name: `${sub.name} (${p.label})`, data }]} />
                : <p className="py-6 text-center text-sm text-muted">No periods are loaded for this program.</p>}
              {gaps.length > 0 && <p className="mt-1 text-xs text-caution">Not available for {gaps.map((g) => `${g.period} (withheld: ${g.subsectors.find((x) => x.subsector === sub.slug)?.missing.join(", ") || "no data"})`).join("; ")}.</p>}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
