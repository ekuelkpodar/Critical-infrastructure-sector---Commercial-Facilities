import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge, Callout, Loading } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { StatExplorer } from "@/components/StatExplorer";

export const metadata: Metadata = { title: "Statistics Explorer", description: "Every statistical series ingested by the Commercial Facilities Intelligence Atlas, by indicator, industry or activity, geography and period, with CSV export and full provenance." };

export default function Page() {
  return (
    <div>
      <PageHeader title="Statistics Explorer" crumbs={crumbsFor("/statistics")} badges={<><Badge tone="accent">Public statistics</Badge><Badge>CSV export with provenance</Badge></>}
        description="Every ingested series in one place: County Business Patterns, QCEW, SUSB, CBECS and Census construction spending. Pick an indicator, a geography and a period; every view has its own shareable URL and CSV download." />
      <div className="mb-5"><Callout title="How to read these numbers">Each indicator comes from one program and keeps its own reference period. Establishments, firms and buildings are different units and are never combined. Withheld values are labelled, never shown as zero. Curated views: <Link className="link" href="/economy">Economic Intelligence</Link>, <Link className="link" href="/energy">Buildings and Energy</Link>, <Link className="link" href="/construction">Construction Activity</Link>.</Callout></div>
      <Suspense fallback={<Loading />}><StatExplorer defaultMetric="qcew-employment" /></Suspense>
    </div>
  );
}
