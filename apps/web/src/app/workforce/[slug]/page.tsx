import { Badge, Card, DefinitionList } from "@atlas/ui";
import { detailMetadata } from "@/components/content";
import { refMap } from "@/components/facilities/links";
import { RecordPage } from "@/components/facilities/RecordPage";

type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P) { return detailMetadata("occupations", (await params).slug); }

export default async function Page({ params }: P) {
  const { slug } = await params;
  const [systems, tech] = await Promise.all([refMap("building_systems"), refMap("technologies")]);
  return <RecordPage table="occupations" slug={slug} moduleHref="/workforce"
    sections={[
      { key: "plain_language", title: "In plain language" },
      { key: "typical_tasks", title: "Typical tasks" },
      { key: "skills", title: "Skills" },
      { key: "related_systems", title: "Systems and technology they work with", maps: [systems, tech] },
      { key: "relevant_subsectors", title: "Relevant subsectors", subsectors: true },
    ]}
    aside={(d) => (
      <Card>
        <h2 className="mb-2 text-base font-semibold">Classification</h2>
        <DefinitionList items={[
          ["SOC 2018 code", d.soc_code ? <Badge key="s" tone="accent">{d.soc_code}</Badge> : "—"],
          ["SOC major group", d.category ?? "—"],
        ]} />
        <p className="mt-3 text-xs text-muted">Codes follow the 2018 Standard Occupational Classification published by the U.S. Bureau of Labor Statistics.</p>
      </Card>
    )} />;
}
