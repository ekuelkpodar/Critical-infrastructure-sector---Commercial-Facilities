import { Callout } from "@atlas/ui";
import { detailMetadata } from "@/components/content";
import { RecordPage } from "@/components/facilities/RecordPage";
import { TechAside } from "@/components/facilities/TechAside";
import { TECH_SECTIONS } from "@/components/facilities/sections";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("technologies", (await params).slug); }

export default async function Page({ params }: P) {
  const { slug } = await params;
  return <RecordPage table="technologies" slug={slug} moduleHref="/technology" sections={TECH_SECTIONS}
    notice={() => <Callout title="Generic description">This explains a category of technology. It contains no configuration, connectivity, vendor or vulnerability details for any real organisation; security notes are defensive principles.</Callout>}
    aside={(d) => <TechAside d={d} home="/technology" />} />;
}
