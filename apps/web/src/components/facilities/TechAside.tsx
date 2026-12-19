import Link from "next/link";
import { Card, DefinitionList } from "@atlas/ui";
import { TECH_LAYERS } from "./layers";

export function TechAside({ d, home }: { d: any; home: string }) {
  const layer = TECH_LAYERS.find((l) => l.key === (d.layer ?? d.details.layer));
  return (
    <Card>
      <h2 className="mb-2 text-base font-semibold">At a glance</h2>
      <DefinitionList items={[
        ["Layer", layer ? <span key="l" className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block size-2.5 rounded-sm" style={{ background: layer.color }} />{layer.label}</span> : String(d.details.layer ?? "—")],
        ["Category", d.category ?? "—"],
      ]} />
      <p className="mt-3 text-sm"><Link href={home} className="link">Back to the library</Link></p>
    </Card>
  );
}

