import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Badge, Callout, Loading } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { getList } from "@/components/content";
import { BuildingViewer } from "@/components/facilities/BuildingViewer";
import { PROFILES } from "@/components/facilities/viewer-model";

export const metadata: Metadata = { title: "Building Systems Viewer", description: "A conceptual, fictional 3D and 2D model for learning how building systems - envelope, HVAC, electrical, water, vertical transport, life safety, building automation and energy - fit together in common commercial building forms." };

export default async function Page() {
  const list = await getList("building_systems");
  return (
    <div className="space-y-4">
      <PageHeader title="Building Systems Viewer" crumbs={crumbsFor("/building-viewer")}
        description="See how the systems inside commercial buildings fit together. Choose a generic building form, switch system layers on and off, separate the floors, and select any layer to read about the building systems it stands for."
        badges={<><Badge>{PROFILES.length} generic profiles</Badge><Badge>{list.count} building systems</Badge><Badge tone="synthetic">Fictional model</Badge></>} />
      <Callout tone="synthetic" title="Conceptual model">Conceptual, fictional model for learning. It does not represent any real building, floor plan or security arrangement. Volumes, risers and bands are abstract symbols placed for clarity, not equipment locations. Each <Link href="/facilities" className="link">facility archetype</Link> links to the profile closest to its building form.</Callout>
      <Suspense fallback={<Loading label="Loading the viewer" />}>
        <BuildingViewer systems={list.items} />
      </Suspense>
    </div>
  );
}
