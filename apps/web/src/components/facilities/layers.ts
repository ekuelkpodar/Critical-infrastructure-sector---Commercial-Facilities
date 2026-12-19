/** Layer labels and colour tokens shared by the building systems library and the viewer. */
export const SYSTEM_LAYERS: { key: string; label: string; color: string }[] = [
  { key: "envelope", label: "Envelope", color: "var(--series-1)" },
  { key: "structural", label: "Structure", color: "var(--muted)" },
  { key: "mechanical", label: "Mechanical (HVAC)", color: "var(--series-2)" },
  { key: "environmental", label: "Environmental quality", color: "var(--series-5)" },
  { key: "electrical", label: "Electrical", color: "var(--series-4)" },
  { key: "energy", label: "Energy", color: "var(--series-6)" },
  { key: "plumbing", label: "Plumbing and water", color: "var(--series-3)" },
  { key: "sustainability", label: "Water sustainability", color: "var(--positive)" },
  { key: "vertical-transport", label: "Vertical transport", color: "var(--series-7)" },
  { key: "digital", label: "Building automation", color: "var(--highlight)" },
  { key: "life-safety", label: "Life safety", color: "var(--series-8)" },
  { key: "facility-management", label: "Facility management", color: "var(--accent)" },
  { key: "security", label: "Security systems", color: "var(--caution)" },
];
export const TECH_LAYERS: { key: string; label: string; color: string }[] = [
  { key: "business-application", label: "Business applications", color: "var(--series-1)" },
  { key: "enterprise-it", label: "Enterprise IT", color: "var(--series-7)" },
  { key: "cloud", label: "Cloud", color: "var(--series-3)" },
  { key: "iot", label: "Internet of Things", color: "var(--series-4)" },
  { key: "ot", label: "Operational technology", color: "var(--series-2)" },
  { key: "emerging", label: "Emerging", color: "var(--series-5)" },
];
