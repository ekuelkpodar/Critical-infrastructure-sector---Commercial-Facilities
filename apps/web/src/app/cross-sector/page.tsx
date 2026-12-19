import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge, Loading } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { api } from "@/lib/api";
import { CrossSectorExplorer } from "./CrossSectorExplorer";

export const metadata: Metadata = { title: "Cross-Sector Dependencies", description: "How the Commercial Facilities Sector connects to the other fifteen critical infrastructure sectors: what facilities depend on and what they provide, with continuity and resilience considerations." };

export default async function Page() {
  const d = await api<any>("/cross-sector");
  const profiles = d.sectors.filter((x: any) => !x.is_primary && x.profile).length;
  return (
    <div>
      <PageHeader title="Cross-Sector Dependencies" crumbs={crumbsFor("/cross-sector")} badges={<><Badge>16 critical infrastructure sectors</Badge><Badge>{profiles} sector profiles</Badge><Badge tone="accent">Sector-level relationships only</Badge></>}
        description="Commercial facilities run on power, water, communications, payments, transport and emergency services, and in turn host and serve the people of every other sector. Select a sector to see what moves in each direction and how the dependency is managed." />
      <Suspense fallback={<Loading />}><CrossSectorExplorer sectors={d.sectors} note={d.note} sources={d.sources} /></Suspense>
    </div>
  );
}
