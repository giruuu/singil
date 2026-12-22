import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures/app";

const text = (page: Page, value: string) => page.getByText(value, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const amount = (page: Page) => page.getByRole("textbox", { name: "Amount in pesos" });
const rows = (page: Page) => page.getByRole("button").filter({ hasText: /(Utang|Bayad) · / });
const listed = (page: Page, name: string) => page.getByRole("button").filter({ hasText: name });
const detail = (page: Page, label: string) => text(page, label).locator("..");
const today = (page: Page, label: "Bayad today" | "Utang today") => text(page, label).locator("../..");
const totalCard = (page: Page) => text(page, "Total to collect").locator("../..");

async function createCustomer(page: Page, name: string, phone = "") {
  await tab(page, "Customers").click();
  await button(page, "New customer").click();
  await page.getByPlaceholder("Full name").fill(name);
  if (phone) await page.getByPlaceholder("09…").fill(phone);
  await button(page, "Save customer").click();
  await expect(text(page, "Remaining balance")).toBeVisible();
}

test.beforeEach(async ({ page, app }) => {
  await page.clock.install({ time: new Date(2026, 11, 20, 10, 0, 0) });
  await page.goto("/");
  await app.skipIntro();
});

test("records an utang with a note, then partial payments, and keeps it all after reload", async ({ page, app }) => {
  const note = "2 kilo bigas, 1 sardinas";
  await createCustomer(page, "Aling Nena", "09171234567");

  await button(page, "Add utang").click();
  await amount(page).fill("150.50");
  await page.getByPlaceholder("e.g. 2 kilo bigas, 1 sardinas").fill(note);
  await expect(detail(page, "New balance")).toHaveText("New balance₱150.50");
  await button(page, "Review utang").click();
  await expect(detail(page, "Previous balance")).toHaveText("Previous balance₱0.00");
  await expect(detail(page, "New balance")).toHaveText("New balance₱150.50");
  await expect(detail(page, "Note")).toHaveText("Note" + note);

  await button(page, "Edit amount").click();
  await expect(amount(page)).toHaveValue("150.50");
  await expect(page.getByPlaceholder("e.g. 2 kilo bigas, 1 sardinas")).toHaveValue(note);
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱150.50").click();
  await expect(text(page, "Utang added")).toBeVisible();
  await expect(text(page, "Balance · ₱150.50")).toBeVisible();
  await button(page, "View customer").click();
  await expect(text(page, "09171234567")).toBeVisible();
  await expect(text(page, note)).toBeVisible();

  // Quick-amount chips fill the field.
  await button(page, "Add utang").click();
  for (const [chip, value] of [["₱50", "50.00"], ["₱100", "100.00"], ["₱500", "500.00"]]) {
    await button(page, chip).click();
    await expect(amount(page)).toHaveValue(value);
  }
  await button(page, "Back").click();
  await app.clickAlertButton("Discard");

  await button(page, "Bayad").click();
  await button(page, "₱50").click();
  await page.getByPlaceholder("e.g. GCash").fill("Cash");
  await button(page, "Review bayad").click();
  await expect(detail(page, "Previous balance")).toHaveText("Previous balance₱150.50");
  await expect(detail(page, "New balance")).toHaveText("New balance₱100.50");
  await button(page, "Confirm bayad · ₱50.00").click();
  await expect(text(page, "Bayad recorded")).toBeVisible();
  await expect(text(page, "Balance · ₱100.50")).toBeVisible();
  await button(page, "Done").click();

  const verifyHome = async () => {
    await expect(totalCard(page)).toContainText("₱100.50");
    await expect(text(page, "1 customer with a balance")).toBeVisible();
    await expect(today(page, "Bayad today")).toHaveText("Bayad today₱50.00");
    await expect(today(page, "Utang today")).toHaveText("Utang today₱150.50");
    await expect(rows(page)).toHaveCount(2);
  };
  await verifyHome();

  await page.reload();
  await verifyHome();
  await tab(page, "Customers").click();
  await listed(page, "Aling Nena").click();
  await expect(text(page, "09171234567")).toBeVisible();
  await expect(text(page, "Remaining balance").locator("../..")).toContainText("₱100.50");
  await expect(text(page, note)).toBeVisible();
  await expect(text(page, "Cash")).toBeVisible();
  await expect(text(page, "+₱150.50")).toBeVisible();
  await expect(text(page, "−₱50.00")).toBeVisible();
});

test("adds a walk-in customer from the picker and settles them with Bayad lahat", async ({ page }) => {
  await button(page, "Add utang").click();
  await expect(text(page, "Choose customer")).toBeVisible();
  await button(page, "New customer").click();
  await page.getByPlaceholder("Full name").fill("Mang Jose");
  await button(page, "Save customer").click();

  // Lands straight on the amount entry for the new customer.
  await expect(amount(page)).toBeVisible();
  await expect(text(page, "Mang Jose")).toBeVisible();
  await amount(page).fill("200");
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱200.00").click();
  await button(page, "Done").click();

  await button(page, "Bayad").click();
  await listed(page, "Mang Jose").click();
  await button(page, "Bayad lahat").click();
  await expect(amount(page)).toHaveValue("200.00");
  await button(page, "Review bayad").click();
  await button(page, "Confirm bayad · ₱200.00").click();
  await expect(text(page, "Balance · ₱0.00")).toBeVisible();
  await button(page, "Done").click();
  await expect(text(page, "0 customers with a balance")).toBeVisible();

  await tab(page, "Customers").click();
  await expect(listed(page, "Mang Jose")).toContainText("Paid");

  await tab(page, "Home").click();
  await button(page, "Bayad").click();
  await expect(text(page, "No outstanding balances.")).toBeVisible();
  await expect(listed(page, "Mang Jose")).toHaveCount(0);
});

test("Home shows only the three latest transactions while Activity shows all", async ({ page }) => {
  await createCustomer(page, "Aling Nena");
  for (const value of ["10", "20", "30", "40"]) {
    await tab(page, "Home").click();
    await button(page, "Add utang").click();
    await listed(page, "Aling Nena").click();
    await amount(page).fill(value);
    await button(page, "Review utang").click();
    await button(page, `Confirm utang · ₱${value}.00`).click();
    await button(page, "Done").click();
  }

  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page)).toContainText(["+₱40.00", "+₱30.00", "+₱20.00"]);
  await button(page, "View all").click();
  await expect(rows(page)).toHaveCount(4);
  await tab(page, "Home").click();
  await tab(page, "Activity").click();
  await expect(rows(page)).toContainText(["+₱40.00", "+₱30.00", "+₱20.00", "+₱10.00"]);
  await page.reload();
  await expect(rows(page)).toHaveCount(3);
});
