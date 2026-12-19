import type { Metadata } from "next";
import { PageHeader, crumbsFor } from "@/components/PageHeader";
import { Assistant } from "./Assistant";

export const metadata: Metadata = { title: "Applied Insight Commercial Facilities Assistant", description: "Ask questions about the Commercial Facilities Sector and get answers grounded in, and cited to, published Atlas content." };
export default function Page() {
  return (
    <div>
      <PageHeader title="Applied Insight Commercial Facilities Assistant" crumbs={crumbsFor("/assistant")} actions={false}
        description="Ask a question in plain language about the Commercial Facilities Sector. Answers come only from published Atlas content and show the passages and sources they rely on." />
      <Assistant />
    </div>
  );
}
