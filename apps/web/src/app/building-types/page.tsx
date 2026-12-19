import Link from "next/link";
import type { Metadata } from "next";
import { Callout } from "@atlas/ui";
import { Library } from "@/components/Library";

export const metadata: Metadata = { title: "Building Types", description: "The building activities that commercial facilities occupy, aligned with the principal building activities of the EIA Commercial Buildings Energy Consumption Survey (CBECS)." };

export default function Page() {
  return <Library href="/building-types" table="building_types" title="Building Types" noun="building types"
    description="The kinds of buildings and sites commercial facilities occupy - offices, hotels, stores, arenas, convention centers, temporary event sites and more - with how each uses energy and how it lines up with CBECS building activities."
    facets={[{ key: "category", label: "Group" }, { key: "cbecs_activity", label: "CBECS activity" }]}
    metaKeys={[{ key: "cbecs_activity", label: "CBECS:", tone: "neutral" }]}
    notice={<Callout title="CBECS covers all commercial buildings, not just this sector">The EIA Commercial Buildings Energy Consumption Survey (CBECS) describes the entire U.S. commercial building stock - including schools, hospitals and government buildings that belong to other critical infrastructure sectors - and excludes buildings under 1,000 square feet. The CBECS activity shown on each type is an editorial alignment for orientation; CBECS figures cannot be read as counts of Commercial Facilities sector buildings. See <Link href="/energy" className="link">Buildings and Energy</Link> for the survey&apos;s published statistics.</Callout>} />;
}
