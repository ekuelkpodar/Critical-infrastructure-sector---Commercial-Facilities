import type { Metadata } from "next";
import { GUIDANCE, GuidanceModulePage } from "@/components/security/guidance";

export const metadata: Metadata = { title: "Emergency Preparedness", description: GUIDANCE["emergency-preparedness"].description };
export default function Page() { return <GuidanceModulePage module="emergency-preparedness" />; }
