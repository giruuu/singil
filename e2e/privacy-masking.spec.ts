import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures/app";

const text = (page: Page, value: string) => page.getByText(value, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const rows = (page: Page) => page.getByRole("button").filter({ hasText: /(Utang|Bayad) · / });
const app_ = (page: Page) => page.locator("#root");
const profile = async (page: Page) => {
  await tab(page, "Customers").click();
  await page.getByRole("button").filter({ hasText: "Aling Nena" }).click();
};
const today = (page: Page, label: "Bayad today" | "Utang today") => text(page, label).locator("../..");

async function record(page: Page, kind: "utang" | "bayad", value: string) {
  await button(page, kind === "utang" ? "Add utang" : "Bayad").click();
  await page.getByRole("textbox", { name: "Amount in pesos" }).fill(value);
  await button(page, "Review " + kind).click();
  await page.getByRole("button", { name: new RegExp(`^Confirm ${kind} · `) }).click();
  await button(page, "View customer").click();
}

test.beforeEach(async ({ page, app }) => {
  await page.goto("/");
  await app.skipIntro();
  await button(page, "New customer").click();
  await page.getByPlaceholder("Full name").fill("Aling Nena");
  await button(page, "Save customer").click();
  await record(page, "utang", "150");
  await record(page, "bayad", "40");
  await tab(page, "Home").click();
  await button(page, "Hide amounts").click();
});

test("Hide amounts masks every balance until Show amounts is pressed", async ({ page }) => {
  await expect(app_(page)).not.toContainText("₱");
  await expect(text(page, "Total to collect").locator("../..")).toContainText("••••");
  await expect(today(page, "Bayad today")).toHaveText("Bayad today••••");
  await expect(today(page, "Utang today")).toHaveText("Utang today••••");
  await expect(rows(page)).toContainText(["−••••", "+••••"]);

  await tab(page, "Customers").click();
  await expect(page.getByRole("button").filter({ hasText: "Aling Nena" })).toContainText("••••");
  await expect(app_(page)).not.toContainText("₱");

  await page.getByRole("button").filter({ hasText: "Aling Nena" }).click();
  await expect(text(page, "Remaining balance")).toBeVisible();
  await expect(text(page, "••••")).toBeVisible();
  await expect(app_(page)).not.toContainText("₱");

  await tab(page, "Activity").click();
  await expect(rows(page)).toHaveCount(2);
  await expect(app_(page)).not.toContainText("₱");
  await rows(page).first().click();
  await expect(text(page, "Bayad received")).toBeVisible();
  await expect(text(page, "Balance change").locator("..")).toHaveText("Balance change••••");
  await expect(text(page, "Current balance").locator("..")).toHaveText("Current balance••••");
  await expect(app_(page)).not.toContainText("₱");

  await tab(page, "Home").click();
  await button(page, "Show amounts").click();
  await expect(text(page, "Total to collect").locator("../..")).toContainText("₱110.00");
  await expect(today(page, "Bayad today")).toHaveText("Bayad today₱40.00");
  await expect(today(page, "Utang today")).toHaveText("Utang today₱150.00");
  await expect(rows(page)).toContainText(["−₱40.00", "+₱150.00"]);
});

test("starting an entry while masked asks before showing the balance", async ({ page, app }) => {
  for (const [action, heading] of [["Add utang", "Choose customer"], ["Bayad", "Choose customer"]]) {
    await tab(page, "Home").click();
    await button(page, action).click();
    await expect(app.getAlertDialog()).toContainText("Show amounts for this entry?");
    await app.clickAlertButton("Cancel");
    await expect(app.getAlertDialog()).toHaveCount(0);
    await expect(text(page, "Total to collect")).toBeVisible();

    await button(page, action).click();
    await app.clickAlertButton("Continue");
    await expect(text(page, heading)).toBeVisible();
  }
});

test("sharing while masked only shares after Continue", async ({ page, app }) => {
  await profile(page);
  await button(page, "Share reminder").click();
  await expect(app.getAlertDialog()).toContainText("Show balance in reminder?");
  await app.clickAlertButton("Cancel");
  await expect(app.getAlertDialog()).toHaveCount(0);
  expect(await app.getSharedMessages()).toEqual([]);

  await button(page, "Share reminder").click();
  await app.clickAlertButton("Continue");
  await expect.poll(() => app.getSharedMessages())
    .toEqual(["Hi Aling Nena, your remaining balance is ₱110.00. Thank you!"]);
  // Consent to share does not unmask the screen.
  await expect(app_(page)).not.toContainText("₱");
});

test("voiding while masked requires showing amounts first", async ({ page, app }) => {
  await tab(page, "Activity").click();
  await rows(page).first().click();
  await button(page, "Void transaction").click();
  await expect(app.getAlertDialog()).toContainText("Show amounts to review this void?");
  await app.clickAlertButton("Cancel");
  await expect(text(page, "Bayad received")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Reason for voiding" })).toHaveCount(0);
  await expect(app_(page)).not.toContainText("₱");

  await button(page, "Void transaction").click();
  await app.clickAlertButton("Show amounts");
  await expect(page.getByRole("textbox", { name: "Reason for voiding" })).toBeVisible();
  await expect(text(page, "Reversal").locator("..")).toHaveText("Reversal+₱40.00");
  await expect(text(page, "Current balance").locator("..")).toHaveText("Current balance₱110.00");
  await expect(text(page, "New balance").locator("..")).toHaveText("New balance₱150.00");
});
