import { Callout } from "@atlas/ui";
import { detailMetadata } from "@/components/content";
import { SecurityDetailPage } from "@/components/security/detail";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("safety_controls", (await params).slug); }
export default async function Page({ params }: P) {
  const { slug } = await params;
  return <SecurityDetailPage table="safety_controls" slug={slug} moduleHref="/public-safety"
    notice={<Callout title="General good practice">An educational summary. Requirements depend on the codes your jurisdiction has adopted and on the authority having jurisdiction; confirm with qualified professionals.</Callout>}
    sections={[{ key: "plain_language", label: "In plain language", style: "lead" }, { key: "what_it_is", label: "What it is" }, { key: "why_it_matters", label: "Why it matters in commercial facilities" },
      { key: "key_elements", label: "Key elements" }, { key: "common_pitfalls", label: "Common pitfalls" }, { key: "related_requirements", label: "Related requirements and guidance (summarised)" }]} />;
}
