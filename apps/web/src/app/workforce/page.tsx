import type { Metadata } from "next";
import { Callout } from "@atlas/ui";
import { Library } from "@/components/Library";

export const metadata: Metadata = { title: "Workforce", description: "The occupations that run commercial facilities - facilities managers, building engineers, hotel and venue staff, retail workers, security officers and IT specialists - with their typical tasks, skills and the systems they work with." };

export default function Page() {
  return <Library href="/workforce" table="occupations" title="Workforce" noun="occupations"
    description="The people who operate, maintain, staff and protect commercial facilities, described with Standard Occupational Classification (SOC 2018) codes, typical tasks, skills and the building systems and technology they work with."
    facets={[{ key: "category", label: "SOC major group" }]}
    metaKeys={[{ key: "soc_code", label: "SOC", tone: "neutral" }]}
    notice={<Callout title="Descriptions, not statistics">These profiles describe what each occupation does. Employment and wage figures are published by the BLS Occupational Employment and Wage Statistics program; the Atlas shows such numbers only where they have been ingested with their source and period, never as estimates.</Callout>} />;
}
