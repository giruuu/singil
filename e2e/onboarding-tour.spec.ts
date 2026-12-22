import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures/app";

const text = (page: Page, value: string) => page.getByText(value, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });

const intro = "Your tindahan’s listahan, on your phone";

async function walkTour(page: Page) {
  const step = (n: number) => expect(text(page, `PRACTICE ${n}/14`)).toBeVisible();

  await step(1);
  await button(page, "New customer").click();
  await step(2);
  await page.getByPlaceholder("Full name").pressSequentially("Ana");
  await button(page, "Save customer").click();
  await step(3);
  await button(page, "Add utang").click();
  await step(4);
  await button(page, "₱100").click();
  await step(5);
  await button(page, "Review utang").click();
  await step(6);
  await button(page, "Confirm utang · ₱100.00").click();
  await step(7);
  await button(page, "Done").click();
  await step(8);
  await button(page, "Bayad").click();
  await step(9);
  await button(page, "₱40").click();
  await step(10);
  await button(page, "Review bayad").click();
  await step(11);
  await expect(text(page, "New balance").locator("..")).toHaveText("New balance₱60.00");
  await button(page, "Confirm bayad · ₱40.00").click();
  await step(12);
  await button(page, "Done").click();
  await step(13);
  await tab(page, "Activity").click();
  await step(14);
  await expect(text(page, "₱60.00")).toBeVisible();
  await expect(text(page, "+₱100.00")).toBeVisible();
  await expect(text(page, "-₱40.00")).toBeVisible();
  await button(page, "Finish tour").click();
}

test("new user reads the introduction, completes all 14 tour steps and keeps an empty ledger", async ({ page, app }) => {
  await page.goto("/");
  await expect(text(page, intro)).toBeVisible();
  await button(page, "Continue").click();
  await expect(text(page, "Ready when you are")).toBeVisible();
  await button(page, "Back").click();
  await expect(text(page, intro)).toBeVisible();
  await button(page, "Continue").click();
  await button(page, "Take a guided tour").click();

  await walkTour(page);

  await expect(text(page, "Total to collect")).toBeVisible();
  await expect(page.getByText("No transactions yet.")).toBeVisible();
  expect(await app.querySql("SELECT * FROM customers")).toHaveLength(0);
  expect(await app.querySql("SELECT * FROM entries")).toHaveLength(0);
  await tab(page, "Customers").click();
  await expect(text(page, "Add your first customer to start.")).toBeVisible();
  await tab(page, "Activity").click();
  await expect(text(page, "No transactions yet.")).toBeVisible();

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

  await tab(page, "Settings").click();
  await page.getByRole("button", { name: /^Replay introduction/ }).click();
  await expect(text(page, intro)).toBeVisible();
  await button(page, "Continue").click();
  await button(page, "Start using Singil").click();
  await expect(text(page, "Local ledger · 1 customers · 1 entries")).toBeVisible();

  await page.getByRole("button", { name: /^Take a guided tour/ }).click();
  await expect(text(page, "PRACTICE 1/14")).toBeVisible();
  await expect(page.getByText("Aling Nena")).toHaveCount(0);
  await button(page, "New customer").click();
  await page.getByPlaceholder("Full name").fill("Ana");
  await button(page, "Save customer").click();
  await button(page, "Add utang").click();
  await button(page, "₱100").click();
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱100.00").click();
  await button(page, "Skip tour").click();
  await expect(text(page, "Local ledger · 1 customers · 1 entries")).toBeVisible();

  expect(await snapshot()).toEqual(before);
  await tab(page, "Customers").click();
  await expect(page.getByRole("button").filter({ hasText: "Aling Nena" })).toContainText("₱75.25");
  await expect(page.getByText("Ana", { exact: true })).toHaveCount(0);
});
