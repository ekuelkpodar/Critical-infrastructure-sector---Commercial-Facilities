import { Callout } from "@atlas/ui";
import { detailMetadata } from "@/components/content";
import { RecordPage } from "@/components/facilities/RecordPage";
import { TECH_SECTIONS } from "@/components/facilities/sections";
import { TechAside } from "@/components/facilities/TechAside";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("technologies", (await params).slug); }

export default async function Page({ params }: P) {
  const { slug } = await params;
  return <RecordPage table="technologies" slug={slug} moduleHref="/emerging-tech" sections={TECH_SECTIONS}
    notice={() => <Callout title="Emerging and generic">This explains a category of emerging technology and its governance questions. It is not a forecast or endorsement, and contains no configuration or vulnerability details for any real organisation.</Callout>}
    aside={(d) => <TechAside d={d} home="/emerging-tech" />} />;
}
