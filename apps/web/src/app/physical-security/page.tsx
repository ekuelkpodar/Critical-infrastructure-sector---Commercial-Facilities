import type { Metadata } from "next";
import { GUIDANCE, GuidanceModulePage } from "@/components/security/guidance";

export const metadata: Metadata = { title: "Physical Security", description: GUIDANCE["physical-security"].description };
export default function Page() { return <GuidanceModulePage module="physical-security" />; }
