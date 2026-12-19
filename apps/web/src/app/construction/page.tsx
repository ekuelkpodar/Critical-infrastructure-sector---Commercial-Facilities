import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import type { ObservationRow } from "@atlas/types";
import { Badge, Callout, Card, CardTitle, EmptyState, Loading } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { ProvenanceLine, sourceLine } from "@/components/intelligence/shared";
import { api } from "@/lib/api";
import { ConstructionExplorer } from "./ConstructionExplorer";

export const metadata: Metadata = { title: "Construction Activity", description: "Monthly private construction spending for commercial, lodging, office and amusement and recreation buildings from the Census Bureau Value of Construction Put in Place survey (C30)." };

export default async function Page() {
  const d = await api<{ rows: ObservationRow[]; provenance: Record<string, any>; truncated: boolean }>("/observations?metric=construction-spending&region=US&limit=5000");
  const prov = Object.values(d.provenance)[0];
  const periods = d.rows.map((r) => r.period).sort();
  return (
    <div className="space-y-5">
      <PageHeader title="Construction Activity" crumbs={crumbsFor("/construction")}
        badges={<><Badge tone="accent">Census C30</Badge><Badge>Monthly, seasonally adjusted annual rate</Badge>{periods.length > 0 && <Badge>{periods[0]} to {periods[periods.length - 1]}</Badge>}</>}
        description="How much private money is going into building and renovating the kinds of structures Commercial Facilities operate in: stores and shopping centers, hotels, offices, and venues for amusement, sports and performances." />
      <Callout title="What a seasonally adjusted annual rate means">
        Each monthly value is the amount that would be spent in a full year if that month&rsquo;s pace continued all year, after removing normal seasonal swings (construction slows in winter). It is not the amount spent in the month: a value of $100 billion means roughly $8 billion was put in place that month. The most recent months are preliminary and are revised as more reports arrive.
      </Callout>
      {d.rows.length ? <Suspense fallback={<Loading rows={3} />}><ConstructionExplorer rows={d.rows} source={sourceLine(prov)} /></Suspense>
        : <EmptyState title="Construction spending is not loaded">Load the Census C30 dataset with the ingestion commands in Data and Methodology.</EmptyState>}
      <Card>
        <CardTitle>Source and limitations</CardTitle>
        <div className="space-y-2 text-sm">
          <ProvenanceLine p={prov} />
          {prov?.dataset?.methodology && <p><span className="font-medium">Methodology. </span>{prov.dataset.methodology}</p>}
          {prov?.dataset?.limitations && <p><span className="font-medium">Limitations. </span>{prov.dataset.limitations}</p>}
          <p>C30 categories describe building types, not CISA subsectors: &ldquo;Commercial&rdquo; also includes warehouses and farm buildings, and &ldquo;Office&rdquo; covers all private office construction. Values are current dollars (not adjusted for construction cost inflation). <Link className="link" href="/data?dataset=census-c30-commercial">Dataset record</Link></p>
        </div>
      </Card>
    </div>
  );
}
