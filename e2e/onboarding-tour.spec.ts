import type { Page } from "@playwright/test";
import { test, expect, openTab } from "./fixtures/app";

const text = (page: Page, value: string) => page.getByText(value, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });

const intro = "Your tindahan’s listahan, on your phone";

const SHOTS = process.env.SHOTS;
const TITLES = [
  "What you’re owed", "Add your customers", "Someone buys on credit", "Enter how much",
  "Check, then confirm", "When they pay", "See what’s left", "Keep your records safe",
];
const step = (page: Page, n: number) =>
  expect(page.getByRole("heading", { name: TITLES[n - 1], exact: true })).toBeVisible();
const box = async (page: Page, id: string) => (await page.getByTestId(id).boundingBox())!;
/** The real control that step `n` talks about, seen through the dimmed screen. */
const targets = (page: Page) => [
  text(page, "Total to collect"), text(page, "New customer"), text(page, "Add utang"),
  page.locator("input").first(), text(page, "Confirm utang · ₱100.00"), text(page, "Bayad").first(),
  text(page, "Remaining balance"), text(page, "Settings"),
];

test("new user reads the introduction, completes the tour and keeps an empty ledger", async ({ page, app }) => {
  await page.goto("/");
  await expect(text(page, intro)).toBeVisible();
  await button(page, "Continue").click();
  await expect(text(page, "Ready when you are")).toBeVisible();
  await button(page, "Back").click();
  await expect(text(page, intro)).toBeVisible();
  await button(page, "Continue").click();
  await button(page, "Take a guided tour").click();

  for (let n = 1; n < TITLES.length; n++) {
    await step(page, n);
    await button(page, "Next").click();
  }
  await step(page, TITLES.length);
  await expect(button(page, "Skip tour")).toHaveCount(0);
  await button(page, "Finish tour").click();

  await expect(text(page, "Total to collect")).toBeVisible();
  await expect(page.getByText("No transactions yet.")).toBeVisible();
  expect(await app.querySql("SELECT * FROM customers")).toHaveLength(0);
  expect(await app.querySql("SELECT * FROM entries")).toHaveLength(0);
  await openTab(page, "Customers");
  await expect(text(page, "Add your first customer to start.")).toBeVisible();
  await openTab(page, "Activity");
  await expect(page.getByText("No transactions yet.")).toBeVisible();

  await page.reload();
  await expect(text(page, "Total to collect")).toBeVisible();
  await expect(text(page, intro)).toHaveCount(0);
});

test("Skip on the first page dismisses the introduction for good", async ({ page }) => {
  await page.goto("/");
  await button(page, "Skip introduction").click();
  await expect(text(page, "Total to collect")).toBeVisible();
  await page.reload();
  await expect(text(page, "Total to collect")).toBeVisible();
  await expect(text(page, intro)).toHaveCount(0);
});

test("Start using Singil on the second page dismisses the introduction for good", async ({ page }) => {
  await page.goto("/");
  await button(page, "Continue").click();
  await button(page, "Start using Singil").click();
  await expect(text(page, "Total to collect")).toBeVisible();
  await page.reload();
  await expect(text(page, "Total to collect")).toBeVisible();
  await expect(text(page, "Ready when you are")).toHaveCount(0);
  await expect(text(page, intro)).toHaveCount(0);
});

test("replaying the introduction and tour from Settings leaves real records untouched", async ({ page, app }) => {
  await page.goto("/");
  await app.skipIntro();
  await button(page, "New customer").click();
  await page.getByPlaceholder("Full name").fill("Aling Nena");
  await button(page, "Save customer").click();
  await button(page, "Add utang").click();
  await page.getByRole("textbox", { name: "Amount in pesos" }).fill("75.25");
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱75.25").click();
  await button(page, "Done").click();

  const snapshot = async () => ({
    customers: await app.querySql("SELECT * FROM balances ORDER BY id"),
    entries: await app.querySql("SELECT * FROM entries ORDER BY id"),
  });
  const before = await snapshot();
  expect(before.customers).toHaveLength(1);
  expect(before.entries).toHaveLength(1);

  await openTab(page, "Settings");
  await page.getByRole("button", { name: /^Replay introduction/ }).click();
  await expect(text(page, intro)).toBeVisible();
  await button(page, "Continue").click();
  await button(page, "Start using Singil").click();
  await expect(text(page, "1 customer · 1 entry")).toBeVisible();

  await page.getByRole("button", { name: /^Take a guided tour/ }).click();
  await step(page, 1);
  await expect(page.getByText("Aling Nena")).toHaveCount(0);
  for (let n = 1; n <= 5; n++) await button(page, "Next").click();
  // The practice customer now owes ₱100, but only in the tour.
  await expect(text(page, "₱100.00").first()).toBeVisible();
  await button(page, "Skip tour").click();
  await expect(text(page, "1 customer · 1 entry")).toBeVisible();

  expect(await snapshot()).toEqual(before);
  await openTab(page, "Customers");
  await expect(page.getByRole("button").filter({ hasText: "Aling Nena" })).toContainText("₱75.25");
  await expect(page.getByText("Ana Reyes")).toHaveCount(0);
});

test("the tour moves by its buttons, the lit control and Back, and keeps other taps out", async ({ page, app }) => {
  await page.goto("/");
  await app.skipIntro();
  await openTab(page, "Settings");
  await page.getByRole("button", { name: /^Take a guided tour/ }).click();
  await step(page, 1);
  await expect(button(page, "Previous")).toHaveCount(0);
  // The screen underneath is only for looking at.
  await expect(tab(page, "Customers")).toHaveCount(0);
  await page.mouse.click(5, 5);
  await step(page, 1);
  await page.getByTestId("tour-spot").click();
  await step(page, 2);
  await button(page, "Previous").click();
  await step(page, 1);
  await button(page, "Next").click();
  await button(page, "Next").click();
  await button(page, "Next").click();
  await step(page, 4);
  // Phone Back is one step back, not "Discard this entry?".
  await app.pressBack();
  await step(page, 3);
  for (let n = 3; n > 1; n--) await app.pressBack();
  await step(page, 1);
  await app.pressBack();
  await expect(text(page, "0 customers · 0 entries")).toBeVisible();
});

for (const [name, width, height, scheme] of [
  ["small", 320, 568, "light"], ["phone", 390, 844, "dark"], ["landscape", 844, 390, "dark"], ["tablet", 1180, 820, "light"],
  // About what a small phone has left at a large text size, so the tour must scroll.
  ["cramped", 280, 460, "light"],
] as const)
  test(`every tour step lights its control and explains it beside it: ${name}`, async ({ page, app }) => {
    await page.setViewportSize({ width, height });
    // The phone run keeps motion on, so the light also has to land where it glides to.
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: name === "phone" ? "no-preference" : "reduce" });
    await page.goto("/");
    await app.skipIntro();
    await openTab(page, "Settings");
    await page.getByRole("button", { name: /^Take a guided tour/ }).click();
    for (let n = 1; n <= TITLES.length; n++) {
      await step(page, n);
      const target = targets(page)[n - 1];
      await expect(async () => {
        const [spot, tip, control] = [await box(page, "tour-spot"), await box(page, "tour-tip"), (await target.boundingBox())!];
        const middle = { x: control.x + control.width / 2, y: control.y + control.height / 2 };
        expect(middle.x > spot.x && middle.x < spot.x + spot.width, `step ${n} lights its control`).toBe(true);
        expect(middle.y > spot.y && middle.y < spot.y + spot.height, `step ${n} lights its control`).toBe(true);
        expect(n === 2 || control.y >= 60, `step ${n} control is not under the title bar`).toBe(true);
        expect(control.x + control.width <= width, `step ${n} control on screen`).toBe(true);
        expect(tip.x >= 0 && tip.y >= 0 && tip.x + tip.width <= width && tip.y + tip.height <= height, `step ${n} tip on screen`).toBe(true);
        const apart = tip.y >= spot.y + spot.height || tip.y + tip.height <= spot.y || tip.x >= spot.x + spot.width || tip.x + tip.width <= spot.x;
        expect(apart, `step ${n} tip clear of the control`).toBe(true);
      }).toPass({ timeout: 4000 });
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/tour-${name}-${n}.png` });
      await button(page, n < TITLES.length ? "Next" : "Finish tour").click();
    }
    await expect(page.getByText("Local ledger")).toBeVisible();
  });
