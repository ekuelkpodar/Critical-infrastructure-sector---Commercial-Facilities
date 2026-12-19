import type { Metadata } from "next";
import { GUIDANCE, GuidanceModulePage } from "@/components/security/guidance";

export const metadata: Metadata = { title: "Business Continuity", description: GUIDANCE["business-continuity"].description };
export default function Page() { return <GuidanceModulePage module="business-continuity" />; }
