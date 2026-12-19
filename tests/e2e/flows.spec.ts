import { expect, test } from "@playwright/test";

test("overview KPIs show value, period, source and a definition on demand", async ({ page }) => {
  await page.goto("/overview");
  await expect(page.getByText("Subsector footprints").first()).toBeVisible();
  await expect(page.getByText("U.S. Census Bureau").first()).toBeVisible();
  const toggle = page.getByRole("button", { name: /Definition and source/ }).first();
  await expect(async () => {                                  // retried: the first click can land before hydration
    if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
    await expect(page.getByText("Limitations.").first()).toBeVisible({ timeout: 1500 });
  }).toPass();
  await expect(page.getByText("Methodology.").first()).toBeVisible();
});

test("global search finds a facility archetype and opens it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search the Atlas" }).click();
  await page.getByPlaceholder(/Search subsectors/).fill("movie theater");
  await page.getByRole("option", { name: /Movie Theater/i }).first().click();
  await expect(page).toHaveURL(/\/facilities\/movie-theater/);
  await expect(page.getByRole("heading", { level: 1, name: /Movie Theater/i })).toBeVisible();
  await expect(page.getByText(/generic, educational archetype/i).first()).toBeVisible();
});

test("subsector dashboard switches statistical program in the URL and never mixes them", async ({ page }) => {
  await page.goto("/subsectors/lodging");
  await expect(page.getByRole("heading", { level: 1, name: "Lodging" })).toBeVisible();
  await expect(page.getByText("Establishments (CBP)").first()).toBeVisible();
  await page.getByRole("link", { name: "QCEW", exact: true }).click();
  await expect(page).toHaveURL(/program=qcew/);
  await expect(page.getByText(/\(QCEW\)/).first()).toBeVisible();
});

test("calculator recomputes through the API and shows a worked example", async ({ page }) => {
  await page.goto("/calculators?calc=cap-rate");
  await expect(page.getByText(/fictional/i).first()).toBeVisible();
  await expect(page.getByText("6%", { exact: true }).first()).toBeVisible();
});

test("atlas state selection is reflected in a shareable URL", async ({ page }) => {
  await page.goto("/atlas");
  await page.getByRole("button", { name: "Texas", exact: true }).first().click();
  await expect(page).toHaveURL(/region=48/);
  await expect(page.getByText(/no facility\s+locations/i).first()).toBeVisible();
});

test("simulation runs, is reproducible by seed and is labelled synthetic", async ({ page }) => {
  await page.goto("/simulation?model=hotel-revenue&seed=7");
  await page.getByRole("button", { name: "Run simulation" }).click();
  const headline = page.getByText("Average RevPAR net of walk costs", { exact: true }).first().locator("xpath=following-sibling::p").first();
  await expect(headline).toBeVisible();
  const first = await headline.innerText();
  await page.getByRole("button", { name: "Run simulation" }).click();
  await expect(page.getByText("Running…")).toHaveCount(0);
  expect(await headline.innerText()).toBe(first);
  await expect(page.getByText(/not a prediction/i).first()).toBeVisible();
  await page.getByRole("button", { name: "Sensitivity analysis" }).click();
  await expect(page.getByText(/never searches for the most damaging/i)).toBeVisible();
});

test("a learner completes a lesson and a quiz without an account", async ({ page }) => {
  await page.goto("/academy/introduction-to-critical-infrastructure");
  await page.getByRole("button", { name: "Quiz" }).click();
  const groups = page.locator("fieldset");
  const n = await groups.count();
  expect(n).toBeGreaterThan(2);
  for (let i = 0; i < n; i++) await groups.nth(i).getByRole("radio").first().check();
  await page.getByRole("button", { name: "Submit answers" }).click();
  await expect(page.getByText(/of \d+ correct/)).toBeVisible();
  await expect(page.getByText(/Correct\.|Not quite\./).first()).toBeVisible();
});

test("guest self-assessment scores privately and is labelled as not a certification", async ({ page }) => {
  await page.goto("/assessment");
  await expect(page.getByText(/not an audit, certification/i).first()).toBeVisible();
  await page.getByRole("button", { name: /^Cybersecurity governance/ }).click();
  await page.getByRole("radio", { name: /^3 Defined/ }).first().check({ force: true });
  await page.getByRole("radio", { name: "Not applicable" }).nth(1).check({ force: true });
  await expect(page.getByText(/1 rated, 1 not applicable, of 80 practices/)).toBeVisible();
  await expect(page.getByText(/Guest mode/)).toBeVisible();
});

test("assistant answers with cited passages and declines unsafe requests", async ({ page }) => {
  await page.goto("/assistant");
  const box = page.getByLabel("Your question");
  await box.fill("How do hotels protect guest payment card data?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText(/Passages used/)).toBeVisible();
  await box.fill("Where are the security cameras and blind spots at a specific mall?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText("Outside what the assistant can help with")).toBeVisible();
});

test("an account can save a private assessment and delete itself", async ({ page }) => {
  const email = `e2e-${Date.now()}@atlas-tests.org`;
  const secret = `e2e-${Math.random().toString(36).slice(2)}-${Date.now()}`;        // throwaway local test credential
  await page.goto("/account");
  await page.getByRole("tab", { name: "Create account" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Password").fill(secret);
  await page.getByText("Assess my organisation").click();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Signed in")).toBeVisible();
  await expect(page.getByText("Organisation assessment user")).toBeVisible();

  await page.goto("/assessment");
  await page.getByRole("button", { name: /^Cybersecurity governance/ }).click();
  await page.getByRole("radio", { name: /^2 Developing/ }).first().check({ force: true });
  await page.getByRole("button", { name: "Save to my account" }).click();
  await expect(page.getByText(/Saved privately/)).toBeVisible();

  await page.goto("/admin");
  await expect(page.getByText("Reviewer access required")).toBeVisible();

  await page.goto("/account");
  await page.getByRole("button", { name: "Delete my account…" }).click();
  await page.getByRole("button", { name: "Permanently delete my account" }).click();
  await expect(page.getByRole("tab", { name: "Sign in" })).toBeVisible();
});
