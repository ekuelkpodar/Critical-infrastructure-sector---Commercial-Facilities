import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge, Loading } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { AtlasExplorer } from "./AtlasExplorer";

export const metadata: Metadata = { title: "Geographic Atlas", description: "State, Census division and Census region maps of Commercial Facilities industries and the commercial building stock, with withheld values respected." };

export default function Page() {
  return (
    <div>
      <PageHeader title="Geographic Atlas" crumbs={crumbsFor("/atlas")} badges={<><Badge tone="accent">State is the finest geography</Badge><Badge>Aggregated public statistics</Badge></>}
        description="Where Commercial Facilities industries are concentrated, by state, and the commercial building stock by Census division and region. The map shows aggregated statistics only: no facility locations, addresses or security information." />
      <Suspense fallback={<Loading label="Loading map" />}><AtlasExplorer /></Suspense>
    </div>
  );
}
