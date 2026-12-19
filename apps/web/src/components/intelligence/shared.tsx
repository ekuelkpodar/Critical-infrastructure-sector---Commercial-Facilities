// Shared helpers for the Intelligence modules (industries, economy, energy, construction, statistics, atlas, data).
import { Badge } from "@atlas/ui";
import { SUBSECTORS } from "@/lib/nav";

export const SUBSECTOR_NAME: Record<string, string> = Object.fromEntries(SUBSECTORS.map((s) => [s.slug, s.name]));
export const subsectorName = (slug: string) => SUBSECTOR_NAME[slug] ?? slug;

export type MatchQuality = "core" | "partial" | "peripheral";
const MATCH: Record<MatchQuality, { label: string; tone: "positive" | "accent" | "neutral"; title: string }> = {
  core: { label: "Core", tone: "positive", title: "Most establishments in the code operate facilities of the subsector" },
  partial: { label: "Partial", tone: "accent", title: "A meaningful share of establishments operate facilities of the subsector" },
  peripheral: { label: "Peripheral", tone: "neutral", title: "Related or supporting activity, shown for context and never counted" },
};
export function MatchBadge({ q }: { q: string }) {
  const m = MATCH[q as MatchQuality] ?? { label: q, tone: "neutral" as const, title: q };
  return <Badge tone={m.tone} title={m.title}>{m.label}</Badge>;
}
export function PrimaryBadge({ primary }: { primary: boolean }) {
  return primary
    ? <Badge tone="accent" title="Counted in this subsector's footprint (at most one subsector per code)">Counted</Badge>
    : <Badge title="Shown for context; not added to any footprint">Not counted</Badge>;
}

/** One-line citation for a provenance block (source, dataset, retrieval date). */
export function sourceLine(p: any): string | undefined {
  if (!p?.source) return undefined;
  return `${p.source.publisher ?? p.source.name}, ${p.dataset?.name ?? ""}${p.version?.retrieved_at ? ` (retrieved ${p.version.retrieved_at})` : ""}`;
}

/** Program labels. CBP and QCEW are different programs and are never merged into one series. */
export const PROGRAM: Record<string, { short: string; long: string; publisher: string }> = {
  cbp: { short: "CBP", long: "County Business Patterns", publisher: "U.S. Census Bureau" },
  qcew: { short: "QCEW", long: "Quarterly Census of Employment and Wages", publisher: "U.S. Bureau of Labor Statistics" },
};
export const MEASURE: Record<string, { label: string; unit: string; note: Record<string, string> }> = {
  establishments: { label: "Establishments", unit: "establishments", note: { cbp: "Establishments with paid employees, week of March 12", qcew: "Annual average count of establishments covered by unemployment insurance, private ownership" } },
  employment: { label: "Employment", unit: "employees", note: { cbp: "Paid employees in the pay period including March 12", qcew: "Annual average monthly employment, private ownership" } },
  payroll: { label: "Payroll and wages", unit: "USD", note: { cbp: "Annual payroll, current dollars", qcew: "Total annual wages, private ownership, current dollars" } },
};

/** State FIPS codes, postal abbreviations and names: reference geography, not statistics. */
export const STATES: [string, string, string][] = [
  ["01", "AL", "Alabama"], ["02", "AK", "Alaska"], ["04", "AZ", "Arizona"], ["05", "AR", "Arkansas"], ["06", "CA", "California"], ["08", "CO", "Colorado"],
  ["09", "CT", "Connecticut"], ["10", "DE", "Delaware"], ["11", "DC", "District of Columbia"], ["12", "FL", "Florida"], ["13", "GA", "Georgia"], ["15", "HI", "Hawaii"],
  ["16", "ID", "Idaho"], ["17", "IL", "Illinois"], ["18", "IN", "Indiana"], ["19", "IA", "Iowa"], ["20", "KS", "Kansas"], ["21", "KY", "Kentucky"], ["22", "LA", "Louisiana"],
  ["23", "ME", "Maine"], ["24", "MD", "Maryland"], ["25", "MA", "Massachusetts"], ["26", "MI", "Michigan"], ["27", "MN", "Minnesota"], ["28", "MS", "Mississippi"],
  ["29", "MO", "Missouri"], ["30", "MT", "Montana"], ["31", "NE", "Nebraska"], ["32", "NV", "Nevada"], ["33", "NH", "New Hampshire"], ["34", "NJ", "New Jersey"],
  ["35", "NM", "New Mexico"], ["36", "NY", "New York"], ["37", "NC", "North Carolina"], ["38", "ND", "North Dakota"], ["39", "OH", "Ohio"], ["40", "OK", "Oklahoma"],
  ["41", "OR", "Oregon"], ["42", "PA", "Pennsylvania"], ["44", "RI", "Rhode Island"], ["45", "SC", "South Carolina"], ["46", "SD", "South Dakota"], ["47", "TN", "Tennessee"],
  ["48", "TX", "Texas"], ["49", "UT", "Utah"], ["50", "VT", "Vermont"], ["51", "VA", "Virginia"], ["53", "WA", "Washington"], ["54", "WV", "West Virginia"],
  ["55", "WI", "Wisconsin"], ["56", "WY", "Wyoming"],
];
export const FIPS_BY_ABBREV: Record<string, string> = Object.fromEntries(STATES.map(([f, a]) => [a, f]));
export const STATE_NAME: Record<string, string> = Object.fromEntries(STATES.map(([f, , n]) => [f, n]));

/** Every month from first to last (YYYY-MM), so a missing month stays a visible gap instead of disappearing. */
export function monthRange(first: string, last: string): string[] {
  const out: string[] = [];
  let [y, m] = first.split("-").map(Number);
  const [ly, lm] = last.split("-").map(Number);
  while (y < ly || (y === ly && m <= lm)) { out.push(`${y}-${String(m).padStart(2, "0")}`); m++; if (m > 12) { m = 1; y++; } }
  return out;
}

export function ProvenanceLine({ p, extra }: { p: any; extra?: string }) {
  if (!p?.source) return null;
  return (
    <p className="text-xs text-muted">
      Source: {p.source.url ? <a className="link" href={p.source.url} target="_blank" rel="noreferrer noopener">{p.source.name}</a> : p.source.name}
      {p.source.publisher && <> ({p.source.publisher})</>}
      {p.dataset?.name && <> · {p.dataset.name}</>}
      {p.version?.label && <> · version {p.version.label}</>}
      {p.version?.retrieved_at && <> · retrieved {p.version.retrieved_at}</>}
      {extra && <> · {extra}</>}
    </p>
  );
}
