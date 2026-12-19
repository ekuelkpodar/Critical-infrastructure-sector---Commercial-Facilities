import type { Metadata } from "next";
import { Callout } from "@atlas/ui";
import { Library } from "@/components/Library";
import { subsectorFacetValues } from "@/components/facilities/links";

export const metadata: Metadata = { title: "Operations and Processes", description: "How commercial facilities run day to day: real estate lifecycle, hospitality, retail, venue and event, gaming and facility management processes, step by step, with the systems, roles, metrics and continuity considerations involved." };

export default async function Page({ searchParams }: { searchParams: Promise<{ subsector?: string; category?: string }> }) {
  const sp = await searchParams;
  return <Library href="/processes" table="business_processes" title="Operations and Processes" noun="processes"
    description="The business processes that keep commercial facilities running - from site selection and leasing to guest check-in, event ingress, inventory, maintenance and recovery - each broken into steps with the systems, roles and metrics involved."
    facets={[{ key: "subsectors", label: "Subsector", values: subsectorFacetValues }, { key: "category", label: "Process family" }]}
    initial={{ ...(sp.subsector ? { subsectors: sp.subsector } : {}), ...(sp.category ? { category: sp.category } : {}) }}
    notice={<Callout title="Generic processes">Steps describe how a process generally works across many organisations. They are educational summaries, not any organisation&apos;s procedures, and contain no operational or security details of real sites.</Callout>} />;
}
