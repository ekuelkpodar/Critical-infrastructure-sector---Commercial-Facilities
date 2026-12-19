import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, SyntheticBadge } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { SimulationLab } from "./SimulationLab";

export const metadata: Metadata = { title: "Simulation Laboratory", description: "Ten seeded, synthetic simulations of commercial facility operations and resilience - supply chains, inventory, hotel revenue, building energy, maintenance, continuity, networks, real estate markets, guest queues and sustainability - on fictional systems." };
export default function Page() {
  return (
    <div>
      <PageHeader title="Simulation Laboratory" crumbs={crumbsFor("/simulation")} badges={<SyntheticBadge label="Fictional systems - not predictions" />}
        description="Experiment with operations and resilience ideas on fictional commercial systems. Change the assumptions, run a seeded model, see the uncertainty, compare scenarios and find which defensive levers matter most." />
      <Suspense fallback={<Loading label="Loading models" />}><SimulationLab /></Suspense>
    </div>
  );
}
