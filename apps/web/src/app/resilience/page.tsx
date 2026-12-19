import type { Metadata } from "next";
import { GUIDANCE, GuidanceModulePage } from "@/components/security/guidance";

export const metadata: Metadata = { title: "Resilience", description: GUIDANCE["resilience"].description };
export default function Page() { return <GuidanceModulePage module="resilience" />; }
