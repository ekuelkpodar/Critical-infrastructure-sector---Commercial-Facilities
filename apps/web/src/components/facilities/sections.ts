import type { Section } from "./RecordPage";

/** Shared order for building_systems and technologies (FORMAT.md). */
export const TECH_SECTIONS: Section[] = [
  { key: "plain_language", title: "In plain language" },
  { key: "what_it_does", title: "What it does" },
  { key: "why_it_matters", title: "Why it matters" },
  { key: "use_cases", title: "Use cases" },
  { key: "associated_subsectors", title: "Associated subsectors", subsectors: true },
  { key: "lifecycle", title: "Lifecycle" },
  { key: "maintenance_responsibilities", title: "Maintenance responsibilities" },
  { key: "reliability_considerations", title: "Reliability considerations" },
  { key: "defensive_security_principles", title: "Defensive security principles" },
  { key: "standards", title: "Standards and frameworks" },
  { key: "emerging_innovations", title: "Emerging innovations" },
];
