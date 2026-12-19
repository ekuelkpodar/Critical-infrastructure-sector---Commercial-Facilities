import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge, Loading } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { api } from "@/lib/api";
import { SupplyChainExplorer } from "./SupplyChainExplorer";

export const metadata: Metadata = { title: "Supply Chain", description: "Category-level supply and service dependencies of Commercial Facilities: the inputs, services, channels and customers that facilities rely on, each with evidence status and confidence." };

export default async function Page() {
  const d = await api<any>("/supply-chain");
  return (
    <div>
      <PageHeader title="Supply Chain" crumbs={crumbsFor("/supply-chain")} badges={<><Badge>{d.nodes.length} categories</Badge><Badge>{d.links.length} relationships</Badge><Badge tone="accent">No company-to-company links</Badge><Badge>No quantities implied</Badge></>}
        description="What commercial facilities depend on to open their doors (power, water, connectivity, software, goods, services and people) and the channels through which they reach shoppers, guests, fans and tenants. Relationships are between categories, each labelled with its evidence and confidence." />
      <Suspense fallback={<Loading />}><SupplyChainExplorer data={d} /></Suspense>
    </div>
  );
}
