import type { Metadata } from "next";
import { Badge } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { Assessment } from "./Assessment";

export const metadata: Metadata = { title: "Maturity Self-Assessment", description: "A private, voluntary self-assessment of security and resilience practices for commercial facility organisations across sixteen domains.", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <div>
      <PageHeader title="Maturity Self-Assessment" crumbs={crumbsFor("/assessment")} actions={false}
        badges={<><Badge tone="caution">Private to you</Badge><Badge>16 domains · 80 practices</Badge><Badge>Educational, not a certification</Badge></>}
        description="Rate your organisation’s security and resilience practices from 0 to 5 across sixteen domains and get a private profile, radar chart and 30-day, 90-day and annual roadmap. Nothing is published, ranked or shared." />
      <Assessment />
    </div>
  );
}
