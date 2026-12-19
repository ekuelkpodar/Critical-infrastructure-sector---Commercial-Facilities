// Capture README screenshots from the locally running app:  node scripts/capture-screenshots.mjs
// Needs `pnpm dev:api` and `pnpm dev:web` running. Uses the system Chrome (no browser download).
import { chromium } from "@playwright/test";

const BASE = process.env.ATLAS_E2E_URL ?? "http://localhost:3000";
const OUT = new URL("../docs/screenshots/", import.meta.url).pathname;
const SHOTS = [
  ["home", "/", "dark"],
  ["overview", "/overview", "light"],
  ["overview-dark", "/overview", "dark"],
  ["subsectors", "/subsectors", "light"],
  ["subsector-lodging", "/subsectors/lodging", "dark"],
  ["atlas", "/atlas", "light"],
  ["atlas-divisions", "/atlas?level=division&metric=cbecs-buildings&entity=cbecs:all-buildings", "dark"],
  ["facility-archetype", "/facilities/regional-enclosed-mall", "light"],
  ["building-viewer-3d", "/building-viewer?profile=stadium", "dark", async (page) => {
    await page.locator("canvas").first().waitFor(); await page.waitForTimeout(3000);
    await page.locator("canvas").first().evaluate((el) => el.scrollIntoView({ block: "center" }));
  }, false],
  ["building-viewer-2d", "/building-viewer?profile=mall&view=2d", "light", async (page) => {
    await page.locator("[role=tabpanel] svg").first().evaluate((el) => el.scrollIntoView({ block: "center" }));
  }, false],
  ["graph", "/graph?path=protecting-payment-data", "dark", async (page) => {
    await page.waitForTimeout(4000);
    await page.getByText("Protecting payment data at the point of sale").last().evaluate((el) => el.scrollIntoView({ block: "start" }));
  }, false],
  ["economy", "/economy", "light"],
  ["cyber-defense", "/cyber-defense", "dark"],
  ["simulation", "/simulation?model=hotel-revenue&seed=42", "dark", async (page) => {
    await page.getByRole("button", { name: "Run simulation" }).click();
    await page.getByText("Average RevPAR net of walk costs", { exact: true }).first().waitFor();
  }],
  ["calculators", "/calculators?calc=revpar", "light"],
  ["assessment", "/assessment", "light", async (page) => {
    await page.getByRole("button", { name: /^Cybersecurity governance/ }).click();
    const levels = ["3", "2", "4", "1", "3"];
    for (let i = 0; i < levels.length; i++) await page.locator("fieldset").nth(i).getByRole("radio", { name: new RegExp(`^${levels[i]} `) }).check({ force: true });
    await page.getByText(/5 rated, 0 not applicable, of 80 practices/).waitFor();
  }, false],
  ["assistant", "/assistant", "dark", async (page) => {
    await page.getByLabel("Your question").fill("How do hotels protect guest payment card data?");
    await page.getByRole("button", { name: "Ask" }).click();
    await page.getByText(/Passages used/).waitFor();
  }, false],
  ["regulations", "/regulations", "light"],
];

const browser = await chromium.launch({ channel: "chrome" });
const ONLY = process.argv.slice(2);
for (const [name, path, theme, act, top = true] of SHOTS.filter(([n]) => !ONLY.length || ONLY.includes(n))) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: theme });
  await ctx.addInitScript((t) => { localStorage.setItem("atlas.theme", t); localStorage.setItem("atlas.tour", "done"); }, theme);
  const page = await ctx.newPage();
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.locator("h1").first().waitFor();
  if (act) await act(page);
  await page.waitForTimeout(2500);                      // charts, map and graph layout settle
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });   // hide the framework's development badge
  if (top) await page.evaluate(() => { window.scrollTo(0, 0); document.querySelector("main")?.scrollTo?.(0, 0); });
  await page.screenshot({ path: `${OUT}${name}.png` });
  console.log("saved", name);
  await ctx.close();
}
await browser.close();
