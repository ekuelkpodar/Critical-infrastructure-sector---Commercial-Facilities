import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { ALL_MODULES, EXTRA_LINKS } from "../../apps/web/src/lib/nav";

// Every navigation entry plus representative detail pages: each must render a heading and no error state.
const DETAILS = ["/facilities/movie-theater", "/regulations/ada-title-iii", "/cyber-defense/cybersecurity-governance", "/incidents/target-payment-card-breach-2013",
  "/public-safety/safety-management-system", "/building-systems/building-envelope", "/technology/property-management-system", "/processes/site-selection",
  "/physical-security/security-governance", "/cyber/ransomware", "/organizations/dhs", "/industries/721110", "/academy/introduction-to-critical-infrastructure",
  "/subsectors/retail?program=qcew"];
const ROUTES = Array.from(new Set(["/", ...ALL_MODULES.map((m) => m.href), ...EXTRA_LINKS.map((m) => m.href), "/account", "/admin", "/search?q=hotel", "/browse/security", ...DETAILS]));

for (const route of ROUTES) {
  test(`renders ${route}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(route);
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
    await expect(page.getByText("data service is not reachable")).toHaveCount(0);
    expect(errors, errors.join("\n")).toEqual([]);
  });
}

test("unknown records show a not-found page, not an error", async ({ page }) => {
  await page.goto("/facilities/not-a-real-archetype");
  await expect(page.getByText(/not found|could not be found|doesn’t exist|does not exist/i).first()).toBeVisible();
});

for (const route of ["/", "/overview", "/subsectors/lodging", "/facilities/movie-theater", "/building-viewer", "/cyber-defense", "/regulations/ada-title-iii", "/calculators", "/assessment", "/academy/introduction-to-critical-infrastructure", "/data", "/atlas"]) {
  for (const theme of ["light", "dark"] as const) {
    test(`no serious accessibility violations on ${route} (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("atlas.theme", t), theme);
      await page.goto(route);
      await expect(page.locator("h1").first()).toBeVisible();
      await page.waitForTimeout(1200);                       // let charts and the map finish their first paint
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).exclude(".maplibregl-map").exclude("[data-nextjs-dev-overlay]").exclude("nextjs-portal").analyze();
      const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      expect(serious.map((v) => `${v.id}: ${v.nodes.length} × ${v.nodes[0]?.html.slice(0, 160)}`)).toEqual([]);
    });
  }
}
