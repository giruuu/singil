import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures/app";

const text = (page: Page, value: string) => page.getByText(value, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
// Customer list rows are the only buttons that end in a balance or "Paid".
const list = (page: Page) => page.getByRole("button").filter({ hasText: /(Paid|₱[\d,]+\.\d\d)$/ });
const listed = (page: Page, name: string) => list(page).filter({ hasText: name });
const search = (page: Page) => page.getByPlaceholder("Search name or last 4 digits");

async function createCustomer(page: Page, name: string, phone = "") {
  await tab(page, "Customers").click();
  await button(page, "New customer").click();
  await page.getByPlaceholder("Full name").fill(name);
  if (phone) await page.getByPlaceholder("09…").fill(phone);
  await button(page, "Save customer").click();
  await expect(text(page, "Remaining balance")).toBeVisible();
}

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
});

test("searches by name or last four digits and restores the sorted list", async ({ page }) => {
  await createCustomer(page, "zeny", "09170000001");
  await createCustomer(page, "Bea");
  await createCustomer(page, "ana");
  await createCustomer(page, "Carlo", "09171234567");
  await record(page, "utang", "100");
  await createCustomer(page, "Dina");
  await record(page, "utang", "200");
  await tab(page, "Customers").click();

  const sorted = [/Dina.*₱200\.00/, /Carlo.*₱100\.00/, /ana.*Paid/, /Bea.*Paid/, /zeny.*Paid/];
  await expect(list(page)).toHaveText(sorted);

  await search(page).fill("CARL");
  await expect(list(page)).toHaveText([/Carlo/]);
  await search(page).fill("4567");
  await expect(list(page)).toHaveText([/Carlo/]);
  await expect(listed(page, "Carlo")).toContainText("•••• 4567");
  await expect(page.getByText("09171234567")).toHaveCount(0);

  await search(page).fill("nobody");
  await expect(text(page, "No matching customers.")).toBeVisible();
  await expect(list(page)).toHaveCount(0);
  await search(page).fill("");
  await expect(list(page)).toHaveText(sorted);

  await listed(page, "Carlo").click();
  await expect(text(page, "09171234567")).toBeVisible();
});

test("editing a customer renames their past transactions", async ({ page }) => {
  await createCustomer(page, "Aling Nena", "09171234567");
  await record(page, "utang", "80");

  await button(page, "Edit").click();
  await expect(page.getByPlaceholder("Full name")).toHaveValue("Aling Nena");
  await expect(page.getByPlaceholder("09…")).toHaveValue("09171234567");
  await page.getByPlaceholder("Full name").fill("Nena Santos");
  await page.getByPlaceholder("09…").fill("09998887777");
  await button(page, "Save changes").click();
  await expect(text(page, "Nena Santos")).toBeVisible();
  await expect(text(page, "09998887777")).toBeVisible();

  await tab(page, "Activity").click();
  await expect(text(page, "Nena Santos")).toBeVisible();
  await expect(page.getByText("Aling Nena")).toHaveCount(0);
  await page.reload();
  await expect(text(page, "Nena Santos")).toBeVisible();
});

test("rejects blank names and case-insensitive duplicates", async ({ page, app }) => {
  await createCustomer(page, "Aling Nena", "09171234567");
  await tab(page, "Customers").click();
  await button(page, "New customer").click();

  for (const blank of ["", "   "]) {
    await page.getByPlaceholder("Full name").fill(blank);
    await button(page, "Save customer").click();
    await expect(text(page, "Enter a customer name.")).toBeVisible();
    await expect(app.getAlertDialog()).toHaveCount(0);
  }

  // Typing clears the message.
  await page.getByPlaceholder("Full name").fill("  ALING NENA  ");
  await expect(text(page, "Enter a customer name.")).toHaveCount(0);
  await page.getByPlaceholder("09…").fill("09171234567");
  await button(page, "Save customer").click();
  const duplicate = "This customer already exists. Change the name or phone number.";
  await expect(text(page, duplicate)).toBeVisible();
  expect(await app.querySql("SELECT * FROM customers")).toHaveLength(1);

  // The same name with a different number is a different customer.
  await page.getByPlaceholder("09…").fill("09170000000");
  await expect(text(page, duplicate)).toHaveCount(0);
  await button(page, "Save customer").click();
  await expect(text(page, "Remaining balance")).toBeVisible();
  expect(await app.querySql("SELECT * FROM customers")).toHaveLength(2);
});

test("shares a reminder only for outstanding balances and reports share failures", async ({ page, app }) => {
  await createCustomer(page, "Aling Nena");
  const share = button(page, "Share reminder");
  await expect(share).toHaveCount(0);

  await record(page, "utang", "1234.5");
  await share.click();
  const message = "Hi Aling Nena, your remaining balance is ₱1,234.50. Thank you!";
  await expect.poll(() => app.getSharedMessages()).toEqual([message]);
  await expect(app.getAlertDialog()).toHaveCount(0);

  await app.setShareShouldFail(true);
  await share.click();
  await expect(app.getAlertDialog()).toContainText("Unable to share");
  await app.clickAlertButton("OK");

  await app.setShareShouldFail(false);
  await share.click();
  await expect.poll(() => app.getSharedMessages()).toEqual([message, message, message]);
  await expect(app.getAlertDialog()).toHaveCount(0);

  await record(page, "bayad", "1234.50");
  await expect(share).toHaveCount(0);
});
