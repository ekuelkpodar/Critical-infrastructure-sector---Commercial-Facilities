import { Callout } from "@atlas/ui";
import { detailMetadata, getList } from "@/components/content";
import { SecurityDetailPage } from "@/components/security/detail";
import { LinkList } from "@/components/security/list";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("threat_categories", (await params).slug); }
const ORDER = ["Govern", "Identify", "Protect", "Detect", "Respond", "Recover"];
export default async function Page({ params }: P) {
  const { slug } = await params;
  return <SecurityDetailPage table="threat_categories" slug={slug} moduleHref="/cyber"
    notice={<Callout title="Defensive education">This page describes a category of threat and how organisations defend against it. It deliberately contains no attack techniques, tools or step-by-step methods.</Callout>}
    sections={[{ key: "plain_language", label: "In plain language", style: "lead" }, { key: "business_consequences", label: "Why it matters: business consequences" }, { key: "defensive_principles", label: "Defensive principles" },
      { key: "prevention", label: "Prevention" }, { key: "detection", label: "Detection" }, { key: "incident_response", label: "Incident response" }, { key: "recovery", label: "Recovery" },
      { key: "workforce_education", label: "Workforce education" }, { key: "guidance", label: "Authoritative guidance" }]}
    after={async () => {
      const controls = (await getList("security_controls")).items.filter((c) => ((c as any).threats_addressed ?? []).includes(slug));
      controls.sort((a, b) => ORDER.indexOf((a as any).csf_function) - ORDER.indexOf((b as any).csf_function) || a.name.localeCompare(b.name));
      return <LinkList title={`Controls that address this threat (${controls.length})`} description="Defensive controls in the Cyber Defense Center whose records list this threat category, ordered by NIST CSF 2.0 function."
        items={controls.map((c) => ({ href: c.route, label: c.name, meta: (c as any).csf_function }))} more={{ href: "/cyber-defense", label: "Browse all controls" }} />;
    }} />;
}
