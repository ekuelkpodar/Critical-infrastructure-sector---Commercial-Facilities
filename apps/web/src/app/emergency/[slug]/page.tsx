import { detailMetadata } from "@/components/content";
import { GuidanceDetailPage } from "@/components/security/guidance";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("guidance_topics", (await params).slug); }
export default async function Page({ params }: P) { return <GuidanceDetailPage module="emergency-preparedness" slug={(await params).slug} />; }
