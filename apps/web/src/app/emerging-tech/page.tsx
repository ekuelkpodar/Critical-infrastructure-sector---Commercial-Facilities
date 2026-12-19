import Link from "next/link";
import type { Metadata } from "next";
import { Callout } from "@atlas/ui";
import { Library } from "@/components/Library";

export const metadata: Metadata = { title: "Emerging Technologies", description: "Artificial intelligence, digital twins, robotics, computer vision, predictive maintenance and smart building platforms in commercial facilities - what each could change, and the governance, privacy and security questions it raises." };

export default function Page() {
  return <Library href="/emerging-tech" table="technologies" title="Emerging Technologies" noun="technologies" filter={(i) => i.category === "Emerging technologies"} facets={[]}
    description="Technologies that are changing how commercial facilities are designed, operated and experienced - and the governance, privacy and security questions that come with them."
    notice={<Callout title="Maturity varies">These technologies are at different stages of adoption. Profiles describe uses, limits and defensive considerations; they are not forecasts, product endorsements or investment advice. Technologies that commercial facilities already run every day are in <Link href="/technology" className="link">Business Technology</Link>; uses of video analytics are also covered under <Link href="/privacy" className="link">Privacy</Link>.</Callout>} />;
}
