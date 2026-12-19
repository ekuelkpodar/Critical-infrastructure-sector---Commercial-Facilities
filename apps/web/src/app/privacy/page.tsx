import type { Metadata } from "next";
import { GUIDANCE, GuidanceModulePage } from "@/components/security/guidance";

export const metadata: Metadata = { title: "Privacy", description: GUIDANCE["privacy"].description };
export default function Page() { return <GuidanceModulePage module="privacy" />; }
