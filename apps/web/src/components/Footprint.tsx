import Link from "next/link";
import { Badge, Card, CardTitle, formatValue } from "@atlas/ui";
import { BarChart } from "@/components/charts";

export type FootprintComponent = { code: string; label: string; value: number | null; suppression_status: string };
export type Footprint = {
  program: string; program_label: string; measure: string; unit: string; region: string; period: string | null;
  subsectors: { subsector: string; value: number | null; missing: string[]; components: FootprintComponent[] }[];
  sector: { value: number | null; missing: string[] }; derived: boolean; definition: string;
  provenance: { source: { publisher?: string; name: string }; dataset: { name: string } } | null;
};

export const footprintSource = (f: Footprint) => (f.provenance ? `${f.provenance.source.publisher ?? f.provenance.source.name}, ${f.provenance.dataset.name}, ${f.period}. Derived sum of crosswalk primary codes.` : undefined);

/** A derived subsector footprint. Totals are blank (never zero) when any component is suppressed or missing. */
export function FootprintChart({ f, names, title }: { f: Footprint; names: Record<string, string>; title: string }) {
  const rows = f.subsectors;
  return (
    <Card>
      <CardTitle sub={`${f.program_label}, ${f.period ?? "no period"} · sum of the NAICS codes marked primary for counting, so no establishment is counted twice`}
        action={<Link className="link text-sm" href="/industries">How the crosswalk works</Link>}>{title}</CardTitle>
      <BarChart title={`${title}, ${f.period}`} unit={f.unit} horizontal labels categories={rows.map((r) => names[r.subsector] ?? r.subsector)}
        series={[{ name: `${f.measure} (${f.program_label})`, data: rows.map((r) => r.value) }]} links={rows.map((r) => `/subsectors/${r.subsector}`)} source={footprintSource(f)} />
      <p className="mt-2 text-sm">
        Sector total across the eight subsectors: <strong className="num">{formatValue(f.sector.value, f.unit, { compact: false })}</strong>
        {f.sector.missing.length > 0 && <> — not computed because {f.sector.missing.length} component code(s) are suppressed or not published ({f.sector.missing.join(", ")}).</>}
      </p>
      {rows.some((r) => r.missing.length) && (
        <ul className="mt-2 space-y-0.5 text-xs text-muted">
          {rows.filter((r) => r.missing.length).map((r) => <li key={r.subsector}>{names[r.subsector] ?? r.subsector}: total left blank; missing {r.missing.join(", ")}.</li>)}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted">{f.definition}</p>
    </Card>
  );
}

export function ComponentTable({ components, unit, caption }: { components: FootprintComponent[]; unit: string; caption: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead><tr className="border-b border-line text-left text-xs text-muted"><th scope="col" className="py-1.5 pr-3">NAICS</th><th scope="col" className="py-1.5 pr-3">Industry</th><th scope="col" className="py-1.5 text-right">Value</th></tr></thead>
        <tbody>
          {components.map((c) => (
            <tr key={c.code} className="border-b border-line/60">
              <td className="num py-1.5 pr-3"><Link className="link" href={`/industries/${c.code}`}>{c.code}</Link></td>
              <td className="py-1.5 pr-3">{c.label}</td>
              <td className="num py-1.5 text-right">{formatValue(c.value, unit, { compact: false })}{c.value == null && <Badge tone="caution" className="ml-2">{c.suppression_status === "none" ? "not published" : c.suppression_status}</Badge>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
