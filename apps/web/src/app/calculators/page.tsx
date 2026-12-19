import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge, Loading } from "@atlas/ui";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { Calculators } from "./Calculators";

export const metadata: Metadata = { title: "Financial Calculators", description: "Fifteen educational property, hospitality, retail and investment calculators - NOI, cap rate, DSCR, RevPAR, NPV, IRR and more - with formulas, worked examples and sensitivity analysis." };
export default function Page() {
  return (
    <div>
      <PageHeader title="Financial Calculators" crumbs={crumbsFor("/calculators")} badges={<><Badge>15 calculators</Badge><Badge tone="caution">Educational, not advice</Badge></>}
        description="Work through the standard measures used to run and finance commercial property, hotels and stores. Each calculator shows its formula, a fictional worked example, how to read the result, its limitations and how sensitive it is to each input." />
      <Suspense fallback={<Loading label="Loading calculators" />}><Calculators /></Suspense>
    </div>
  );
}
