// Shared helpers for regulatory documents (usable from server and client components).
export type RegItem = { slug: string; name: string; route: string; summary: string | null; category: string | null; doc_type: string; jurisdiction: string; jurisdiction_group: string; legal_status: string | null; last_verified: string | null; issuing_authority: string | null };

export const DOC_TYPE_LABEL: Record<string, string> = {
  federal_law: "Federal law", state_law: "State law", local_law: "Local law", regulation: "Regulation", model_code: "Model code", voluntary_standard: "Voluntary standard",
  program: "Program", guidance: "Guidance", best_practice: "Best practice", contractual: "Contractual standard",
};
export const docTypeLabel = (t: string) => DOC_TYPE_LABEL[t] ?? t.replace(/_/g, " ");

/** Group the many precise jurisdiction descriptions into a few comparable kinds, for filtering only. The precise text stays on each card. */
export function jurisdictionGroup(j: string): string {
  const s = j.toLowerCase();
  if (s.startsWith("global")) return "Global or international";
  if (s.includes("model")) return "Model code or standard (binding where adopted)";
  if (s.startsWith("united states (federal") || s.includes("mandatory for federal") || s.includes("national framework")) return "U.S. federal";
  if (s.includes("voluntary")) return "U.S. voluntary";
  return "State and local";
}
export const GROUP_ORDER = ["U.S. federal", "State and local", "Model code or standard (binding where adopted)", "U.S. voluntary", "Global or international"];

