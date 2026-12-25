import type { Page } from "@playwright/test";
import { test, expect, openTab } from "./fixtures/app";

const text = (page: Page, value: string) => page.getByText(value, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const amount = (page: Page) => page.getByRole("textbox", { name: "Amount in pesos" });
const rows = (page: Page) => page.getByRole("button").filter({ hasText: /(Utang|Bayad|Reversal) · / });
const today = (page: Page, label: "Bayad today" | "Utang today") => text(page, label).locator("../..");
const totalCard = (page: Page) => text(page, "Total to collect").locator("../..");

async function createCustomer(page: Page, name: string) {
  await openTab(page, "Customers");
  await button(page, "New customer").click();
  await page.getByPlaceholder("Full name").fill(name);
  await button(page, "Save customer").click();
  await expect(text(page, "Remaining balance")).toBeVisible();
}

// Starts from a customer profile and returns to it.
async function record(page: Page, kind: "utang" | "bayad", value: string) {
  await button(page, kind === "utang" ? "Add utang" : "Bayad").click();
  await amount(page).fill(value);
  await button(page, "Review " + kind).click();
  await page.getByRole("button", { name: new RegExp(`^Confirm ${kind} · `) }).click();
  await button(page, "View customer").click();
}

async function open(page: Page, installClock = true) {
  if (installClock) await page.clock.install({ time: new Date(2026, 11, 20, 10, 0, 0) });
  await page.goto("/");
  await button(page, "Skip introduction").click();
  await expect(text(page, "Total to collect")).toBeVisible();
}

test("voiding keeps both sides in history and removes them from today's totals", async ({ page, app }) => {
  await open(page);
  await createCustomer(page, "Aling Nena");
  await record(page, "utang", "200");
  await record(page, "utang", "100");

  await openTab(page, "Activity");
  await rows(page).filter({ hasText: "+₱100.00" }).click();
  await button(page, "Void transaction").click();
  const reason = page.getByRole("textbox", { name: "Reason for voiding" });
  const confirm = button(page, "Confirm void · ₱100.00");
  await expect(confirm).toBeDisabled();
  await reason.fill("   ");
  await expect(confirm).toBeDisabled();
  await reason.fill("Wrong amount");
  await confirm.click();
  await expect(app.getAlertDialog()).toContainText("Transaction voided");
  await expect(app.getAlertDialog()).toContainText("New balance · ₱200.00");
  await app.clickAlertButton("OK");

  const [{ original, reversal }] = await app.querySql("SELECT * FROM reversals");
  await expect(text(page, `Voided · #${reversal}`)).toBeVisible();
  await expect(text(page, "Void reason").locator("..")).toHaveText("Void reasonWrong amount");
  await expect(button(page, "Void transaction")).toHaveCount(0);

  await button(page, "View activity").click();
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).filter({ hasText: "Voided · Utang" })).toContainText("+₱100.00");
  await rows(page).filter({ hasText: "Reversal · " }).click();
  await expect(text(page, `Reverses #${original}`)).toBeVisible();
  await expect(text(page, "Reason").locator("..")).toHaveText("ReasonWrong amount");
  await expect(button(page, "Void transaction")).toHaveCount(0);

  await openTab(page, "Home");
  await expect(totalCard(page)).toContainText("₱200.00");
  await expect(today(page, "Utang today")).toHaveText("Utang today₱200.00");
  await expect(today(page, "Bayad today")).toHaveText("Bayad today₱0.00");
});

test("a voided payment is not counted in Bayad today", async ({ page, app }) => {
  await open(page);
  await createCustomer(page, "Aling Nena");
  await record(page, "utang", "100");
  await record(page, "bayad", "60");

  await openTab(page, "Activity");
  await rows(page).filter({ hasText: "−₱60.00" }).click();
  await button(page, "Void transaction").click();
  await page.getByRole("textbox", { name: "Reason for voiding" }).fill("Not paid");
  await button(page, "Confirm void · ₱60.00").click();
  await expect(app.getAlertDialog()).toContainText("New balance · ₱100.00");
  await app.clickAlertButton("OK");

  await openTab(page, "Home");
  await expect(totalCard(page)).toContainText("₱100.00");
  await expect(today(page, "Bayad today")).toHaveText("Bayad today₱0.00");
  await expect(today(page, "Utang today")).toHaveText("Utang today₱100.00");
});

test("an utang that was partly paid cannot be voided", async ({ page }) => {
  await open(page);
  await createCustomer(page, "Aling Nena");
  await record(page, "utang", "100");
  await record(page, "bayad", "60");

  await openTab(page, "Activity");
  await rows(page).filter({ hasText: "+₱100.00" }).click();
  await expect(text(page, "Utang added")).toBeVisible();
  await expect(button(page, "Void transaction")).toHaveCount(0);
  await expect(text(page,
    "This reversal would take the balance outside the allowed range. Check later transactions first.",
  )).toBeVisible();
});

test("invalid amounts and overpayments cannot be reviewed", async ({ page, app }) => {
  await open(page);
  await createCustomer(page, "Aling Nena");
  await button(page, "Add utang").click();
  const review = button(page, "Review utang");
  const invalid = text(page, "Enter a valid positive amount within the balance limit.");
  await expect(review).toBeDisabled();
  for (const value of ["0", "0.00", "-10", "12.345", "abc", "1000000000"]) {
    await amount(page).fill(value);
    await expect(invalid, value).toBeVisible();
    await expect(review, value).toBeDisabled();
  }
  await button(page, "Back").click();
  await app.clickAlertButton("Discard");
  await record(page, "utang", "100");

  // A valid number that would push the balance past the limit.
  await button(page, "Add utang").click();
  await amount(page).fill("999999999.99");
  await expect(invalid).toBeVisible();
  await expect(review).toBeDisabled();
  await button(page, "Back").click();
  await app.clickAlertButton("Discard");

  await button(page, "Bayad").click();
  await amount(page).fill("110");
  await expect(text(page,
    "Payment is ₱10.00 over the balance. Tap Bayad lahat to record ₱100.00.",
  )).toBeVisible();
  await expect(button(page, "Review bayad")).toBeDisabled();
  await button(page, "Bayad lahat").click();
  await expect(button(page, "Review bayad")).toBeEnabled();
  expect(await app.querySql("SELECT * FROM entries")).toHaveLength(1);
});

test("double-tapping Review shows the review instead of posting", async ({ page, app }) => {
  await open(page);
  await createCustomer(page, "Aling Nena");
  await button(page, "Add utang").click();
  await amount(page).fill("25");
  await button(page, "Review utang").click({ trial: true });
  const at = (await button(page, "Review utang").boundingBox())!;
  for (let taps = 0; taps < 2; taps++) await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2, { delay: 20 });
  await expect(button(page, "Confirm utang · ₱25.00")).toBeVisible();
  expect(await app.querySql("SELECT * FROM entries")).toHaveLength(0);
});

test("double-tapping Confirm posts only one entry", async ({ page, app }) => {
  await open(page);
  await createCustomer(page, "Aling Nena");

  await button(page, "Add utang").click();
  await amount(page).fill("25");
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱25.00").dblclick();
  // The second tap falls where the button was, not on one of the next screen.
  await button(page, "Done").click();
  await openTab(page, "Customers");
  await expect(page.getByRole("button").filter({ hasText: "Aling Nena" })).toContainText("₱25.00");
  expect(await app.querySql("SELECT * FROM entries")).toHaveLength(1);

  // Two clicks in the same tick, before the screen can re-render.
  await openTab(page, "Customers");
  await page.getByRole("button").filter({ hasText: "Aling Nena" }).click();
  await button(page, "Add utang").click();
  await amount(page).fill("5");
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱5.00").evaluate((element: HTMLElement) => {
    element.click();
    element.click();
  });
  await expect(text(page, "New balance").locator("..")).toHaveText("New balance₱30.00");
  expect(await app.querySql("SELECT * FROM entries")).toHaveLength(2);
});

test("names and notes with accents, quotes and symbols survive a reload", async ({ page, app }) => {
  const name = "Ñoño O'Neil";
  const note = "2× bigas — 'special'";
  await open(page);
  await createCustomer(page, name);
  await button(page, "Add utang").click();
  await amount(page).fill("42");
  await page.getByPlaceholder("e.g. 2 kilo bigas, 1 sardinas").fill(note);
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱42.00").click();
  await expect(text(page, name)).toBeVisible();
  await button(page, "Done").click();

  await page.reload();
  await openTab(page, "Customers");
  await page.getByPlaceholder("Search name or last 4 digits").fill("o'neil");
  await page.getByRole("button").filter({ hasText: name }).click();
  await expect(text(page, name)).toBeVisible();
  await expect(text(page, note)).toBeVisible();
  await button(page, "Share reminder").click();
  await expect.poll(() => app.getSharedMessages())
    .toEqual([`Hi ${name}, your remaining balance is ₱42.00. Thank you!`]);
});

test("failed entry save preserves draft and succeeds on retry after error clears", async ({
  page,
  app,
}) => {
  await open(page);
  await createCustomer(page, "Aling Nena");
  await button(page, "Add utang").click();
  await amount(page).fill("75");
  await page.getByPlaceholder("e.g. 2 kilo bigas, 1 sardinas").fill("Keep draft");
  await button(page, "Review utang").click();

  await app.execSql(
    "CREATE TRIGGER fail_entry BEFORE INSERT ON entries BEGIN SELECT RAISE(ABORT, 'disk full'); END;",
  );
  await button(page, "Confirm utang · ₱75.00").click();
  await expect(app.getAlertDialog()).toContainText("Entry not saved");
  await app.clickAlertButton("OK");
  await expect(page.getByRole("heading", { name: "Review", exact: true })).toBeVisible();
  await expect(text(page, "New balance").locator("..")).toHaveText("New balance₱75.00");
  await expect(text(page, "Keep draft")).toBeVisible();
  expect(await app.querySql("SELECT * FROM entries")).toHaveLength(0);

  await app.execSql("DROP TRIGGER fail_entry");
  await button(page, "Confirm utang · ₱75.00").click();
  await expect(text(page, "Utang added")).toBeVisible();
  await expect(text(page, "New balance").locator("..")).toHaveText("New balance₱75.00");
  expect(await app.querySql("SELECT * FROM entries")).toHaveLength(1);
});

test("hardware Back navigates EntryFlow from Review to Edit to Profile", async ({ page, app }) => {
  await open(page);
  await createCustomer(page, "Aling Nena");
  await button(page, "Add utang").click();
  await amount(page).fill("75");
  await page.getByPlaceholder("e.g. 2 kilo bigas, 1 sardinas").fill("Keep draft");
  await button(page, "Review utang").click();
  await expect(page.getByRole("heading", { name: "Review", exact: true })).toBeVisible();

  expect(await app.pressBack()).toBe(true);
  await expect(amount(page)).toHaveValue("75");
  await expect(page.getByPlaceholder("e.g. 2 kilo bigas, 1 sardinas")).toHaveValue("Keep draft");

  expect(await app.pressBack()).toBe(true);
  await app.clickAlertButton("Discard");
  await expect(text(page, "Remaining balance")).toBeVisible();
});

test("today's totals reset at local midnight while balances and recent activity remain", async ({ page }) => {
  // Installed before load; the clock keeps running so sql.js can initialise.
  await page.clock.install({ time: new Date(2026, 11, 20, 23, 55, 0) });
  await open(page, false);
  await createCustomer(page, "Aling Nena");
  await record(page, "utang", "100");
  await record(page, "utang", "50");
  await record(page, "bayad", "30");
  await record(page, "utang", "10");
  await openTab(page, "Home");
  await expect(today(page, "Utang today")).toHaveText("Utang today₱160.00");
  await expect(today(page, "Bayad today")).toHaveText("Bayad today₱30.00");

  // No reload: the app's own periodic refresh must notice the new day.
  await page.clock.fastForward("10:00");
  await expect(text(page, "Monday, Dec 21")).toBeVisible();
  await expect(today(page, "Utang today")).toHaveText("Utang today₱0.00");
  await expect(today(page, "Bayad today")).toHaveText("Bayad today₱0.00");
  await expect(totalCard(page)).toContainText("₱130.00");
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page)).toContainText([/Dec 20, \d/, /Dec 20, \d/, /Dec 20, \d/]);

  await page.reload();
  await expect(today(page, "Utang today")).toHaveText("Utang today₱0.00");
  await expect(totalCard(page)).toContainText("₱130.00");
  await expect(rows(page)).toHaveCount(3);

  await button(page, "Add utang").click();
  await page.getByRole("button").filter({ hasText: "Aling Nena" }).filter({ hasText: /₱130\.00$/ }).click();
  await amount(page).fill("5");
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱5.00").click();
  await button(page, "Done").click();
  await expect(today(page, "Utang today")).toHaveText("Utang today₱5.00");
  await expect(totalCard(page)).toContainText("₱135.00");
});
