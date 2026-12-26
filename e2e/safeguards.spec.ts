import type { Page } from "@playwright/test";
import { test, expect, openTab } from "./fixtures/app";

const text = (page: Page, value: string) => page.getByText(value, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const amount = (page: Page) => page.getByRole("textbox", { name: "Amount in pesos" });

type App = {
  setAppState(state: "active" | "background"): Promise<void>;
  pressBack(): Promise<boolean>;
};

async function enterPin(page: Page) {
  for (const digit of "2580") await button(page, digit).click();
}
async function setPin(page: Page) {
  await openTab(page, "Settings");
  await page.getByRole("button", { name: /Security/ }).click();
  await button(page, "Set up app PIN").click();
  await enterPin(page);
  await expect(heading(page, "Confirm your PIN")).toBeVisible();
  await enterPin(page);
  await button(page, "I wrote it down").click();
  await button(page, "Done").click();
}
async function addCustomer(page: Page) {
  await openTab(page, "Customers");
  await button(page, "New customer").click();
  await page.getByPlaceholder("Full name").fill("Aling Nena");
  await button(page, "Save customer").click();
}
async function pressBackWhileLocked(page: Page, app: App) {
  await app.setAppState("background");
  await app.setAppState("active");
  await expect(heading(page, "Singil is locked")).toBeVisible();
  expect(await app.pressBack()).toBe(true);
  await expect(heading(page, "Singil is locked")).toBeVisible();
  await enterPin(page);
  await expect(heading(page, "Singil is locked")).toHaveCount(0);
}

test.beforeEach(async ({ page, app }) => {
  await page.goto("/");
  await app.skipIntro();
});

test("PIN setup warns about losing the PIN and leads to backup", async ({ page, app }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openTab(page, "Settings");
  await page.getByRole("button", { name: /Security/ }).click();
  await button(page, "Set up app PIN").click();
  await expect(page.getByText(/lose both the PIN and the code/)).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Back up first")).toBeInViewport({ ratio: 1 });
  await expect(button(page, "0")).toBeInViewport({ ratio: 1 });
  await button(page, "Back up first").click();
  await expect(heading(page, "Backup & restore")).toBeVisible();
  expect(await app.pressBack()).toBe(true);
  await expect(heading(page, "Security")).toBeVisible();
});

test("without a recovery code, the lock screen explains what is left", async ({ page, app }) => {
  await page.setViewportSize({ width: 360, height: 568 });
  await setPin(page);
  // A PIN from before recovery codes existed.
  await page.evaluate(() => localStorage.removeItem("singil_e2e_sec:singil.lock.recovery"));
  await page.reload();
  await button(page, "Forgot PIN?").click();
  await expect(app.getAlertDialog()).toContainText("This PIN has no recovery code, so Singil can’t reset your PIN");
  await expect(app.getAlertDialog()).toContainText("erases the records on this phone");
  await app.clickAlertButton("OK");
  await expect(heading(page, "Singil is locked")).toBeVisible();
});

test("Back while locked keeps an unfinished entry", async ({ page, app }) => {
  await setPin(page);
  await addCustomer(page);
  await button(page, "Add utang").click();
  await amount(page).fill("77");
  await pressBackWhileLocked(page, app);
  await expect(amount(page)).toHaveValue("77");
  // Back works normally again after unlocking.
  expect(await app.pressBack()).toBe(true);
  await app.clickAlertButton("Discard");
  await expect(text(page, "Remaining balance")).toBeVisible();
});

test("Back asks before discarding a typed amount or note, but not an empty entry", async ({ page, app }) => {
  await addCustomer(page);
  await button(page, "Add utang").click();
  await button(page, "Back").click();
  await expect(app.getAlertDialog()).toHaveCount(0);
  await expect(text(page, "Remaining balance")).toBeVisible();

  await button(page, "Add utang").click();
  await amount(page).fill("77");
  await button(page, "Back").click();
  await expect(app.getAlertDialog()).toContainText("Discard this entry?");
  await app.clickAlertButton("Keep editing");
  await expect(amount(page)).toHaveValue("77");
  await button(page, "Back").click();
  await app.clickAlertButton("Discard");
  await expect(text(page, "Remaining balance")).toBeVisible();

  await button(page, "Add utang").click();
  await expect(amount(page)).toHaveValue("");
  await page.getByLabel("Note (optional)").fill("Bigas");
  expect(await app.pressBack()).toBe(true);
  await app.clickAlertButton("Discard");
  await expect(text(page, "Remaining balance")).toBeVisible();
  expect(await app.querySql("SELECT * FROM entries")).toHaveLength(0);
});

test("Back while locked keeps the backup screen open", async ({ page, app }) => {
  await setPin(page);
  await openTab(page, "Settings");
  await page.getByRole("button", { name: /Backup & restore/ }).click();
  await pressBackWhileLocked(page, app);
  await expect(heading(page, "Backup & restore")).toBeVisible();
});

test("Back while locked keeps the replayed introduction open", async ({ page, app }) => {
  await setPin(page);
  await openTab(page, "Settings");
  await page.getByRole("button", { name: /Replay introduction/ }).click();
  await pressBackWhileLocked(page, app);
  await expect(button(page, "Skip introduction")).toBeVisible();
});

test("Back while locked keeps the practice tour open", async ({ page, app }) => {
  await setPin(page);
  await openTab(page, "Settings");
  await page.getByRole("button", { name: /Take a guided tour/ }).click();
  await pressBackWhileLocked(page, app);
  await expect(button(page, "Skip tour")).toBeVisible();
});

test("tabs are hidden while recording an entry and return afterwards", async ({ page }) => {
  await addCustomer(page);
  await button(page, "Add utang").click();
  await amount(page).fill("77");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await button(page, "Review utang").click();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await button(page, "Confirm utang · ₱77.00").click();
  await button(page, "Done").click();
  await expect(page.getByRole("tab")).toHaveCount(4);
});

test("hidden amounts stay hidden after restarting until shown again", async ({ page }) => {
  await button(page, "Hide amounts").click();
  await page.reload();
  await expect(button(page, "Show amounts")).toBeVisible();
  await expect(page.locator("#root")).not.toContainText("₱");
  await button(page, "Show amounts").click();
  await page.reload();
  await expect(button(page, "Hide amounts")).toBeVisible();
});

test("amounts still hide when the preference cannot be saved", async ({ page, app }) => {
  await app.execSql(
    "CREATE TRIGGER fail_pref BEFORE INSERT ON local_preferences BEGIN SELECT RAISE(ABORT, 'disk full'); END;",
  );
  await button(page, "Hide amounts").click();
  await expect(app.getAlertDialog()).toContainText("Couldn’t save this setting");
  await app.clickAlertButton("OK");
  await expect(button(page, "Show amounts")).toBeVisible();
});
