import type { Page } from "@playwright/test";
import { test, expect, openTab } from "./fixtures/app";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true });
const field = (page: Page) => page.getByRole("textbox", { name: "Recovery code" });
const saved = (page: Page, key: string) =>
  page.evaluate((k) => localStorage.getItem("singil_e2e_sec:singil.lock." + k), key);

async function type(page: Page, pin: string) {
  for (const digit of pin) await button(page, digit).click();
}
/** Copies the code off the screen, like the owner does. */
async function readCode(page: Page) {
  await expect(heading(page, "Your recovery code")).toBeVisible();
  return (await page.getByText(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/).textContent())!;
}
async function openSecurity(page: Page) {
  await openTab(page, "Settings");
  await page.getByRole("button", { name: /^Security/ }).click();
}
async function setPin(page: Page) {
  await openSecurity(page);
  await button(page, "Set up app PIN").click();
  await type(page, "25802580");
  const code = await readCode(page);
  await button(page, "I wrote it down").click();
  await button(page, "Done").click();
  return code;
}
async function enterCode(page: Page, code: string) {
  await button(page, "Forgot PIN?").click();
  await field(page).fill(code);
  await button(page, "Continue").click();
}

test.beforeEach(async ({ page, app }) => {
  await page.goto("/");
  await app.skipIntro();
});

test("a recovery code replaces a forgotten PIN, keeps the records and works once", async ({ page }) => {
  await openTab(page, "Customers");
  await button(page, "New customer").click();
  await page.getByPlaceholder("Full name").fill("Aling Nena");
  await button(page, "Save customer").click();
  const first = await setPin(page);
  await button(page, "Lock now").click();

  // Typed the way people type: lower case, with a space.
  await enterCode(page, first.toLowerCase().replace("-", " "));
  await expect(heading(page, "Create a new PIN")).toBeVisible();
  await type(page, "1111");
  await expect(page.getByText("That PIN is easy to guess. Pick another one.")).toBeVisible();
  await type(page, "13791379");
  const second = await readCode(page);
  expect(second).not.toBe(first);
  await expect(page.getByText("Your old code no longer works. Throw it away.")).toBeVisible();
  await button(page, "I wrote it down").click();
  await expect(heading(page, "Security")).toBeVisible();
  await expect(page.getByText(/^Last used /)).toBeVisible();
  await openTab(page, "Customers");
  await expect(page.getByText("Aling Nena")).toBeVisible();

  await page.reload();
  await expect(page.getByText(/^PIN reset with the recovery code on /)).toBeVisible();
  await type(page, "2580");
  await expect(page.getByText("Wrong PIN. Try again.")).toBeVisible();
  await enterCode(page, first);
  await expect(page.getByText(/^That code isn’t right/)).toBeVisible();
  await button(page, "Back").click();
  await type(page, "1379");
  await expect(heading(page, "Singil is locked")).toHaveCount(0);
});

test("wrong codes make people wait, also after a restart, but the PIN still works", async ({ page }) => {
  await page.clock.install();
  const code = await setPin(page);
  await button(page, "Lock now").click();
  await button(page, "Forgot PIN?").click();
  await field(page).fill("ABCD");
  await expect(button(page, "Continue")).toBeDisabled();
  for (let i = 0; i < 5; i++) {
    await field(page).fill("22222222");
    await button(page, "Continue").click();
    await expect(page.getByText(i < 4 ? /^That code isn’t right/ : /^Too many tries/)).toBeVisible();
  }
  await page.reload();
  await button(page, "Forgot PIN?").click();
  await field(page).fill(code);
  await expect(page.getByText(/^Too many tries/)).toBeVisible();
  await expect(button(page, "Continue")).toBeDisabled();
  await page.clock.fastForward(31_000);
  await button(page, "Continue").click();
  await expect(heading(page, "Create a new PIN")).toBeVisible();
  // Leaving now changes nothing.
  await button(page, "Back").click();
  await type(page, "2580");
  await expect(heading(page, "Singil is locked")).toHaveCount(0);
});

test("a blocked PIN pad doesn’t block the recovery code", async ({ page }) => {
  const code = await setPin(page);
  await button(page, "Lock now").click();
  for (let i = 0; i < 5; i++) {
    await expect(button(page, "9")).toBeEnabled();
    await type(page, "9999");
    await expect(page.getByText(i < 4 ? /^Wrong PIN/ : /^Too many tries/)).toBeVisible();
  }
  await enterCode(page, code);
  await type(page, "13791379");
  await button(page, "I wrote it down").click();
  await button(page, "Lock now").click();
  await expect(button(page, "9")).toBeEnabled();
});

test("leaving the app or pressing Back goes back to the PIN pad at every step", async ({ page, app }) => {
  const code = await setPin(page);
  await button(page, "Lock now").click();
  const locked = heading(page, "Singil is locked");
  const steps = [
    () => button(page, "Forgot PIN?").click(),
    () => enterCode(page, code),
    async () => { await enterCode(page, code); await type(page, "2468"); },
  ];
  for (const go of steps) {
    await go();
    await expect(locked).toHaveCount(0);
    expect(await app.pressBack()).toBe(true);
    await expect(locked).toBeVisible();
    await go();
    await app.setAppState("background");
    await app.setAppState("active");
    await expect(locked).toBeVisible();
  }
  // The new PIN already counts, but its code was never written down.
  await enterCode(page, code);
  await type(page, "13791379");
  await readCode(page);
  await app.setAppState("background");
  await app.setAppState("active");
  await expect(locked).toBeVisible();
  await type(page, "1379");
  await expect(page.getByText(/Not confirmed as written down/)).toBeVisible();
  await button(page, "Back").click();
  await expect(page.getByText("PIN on · No recovery code")).toBeVisible();
});

test("a failed save keeps the old PIN and code", async ({ page, app }) => {
  const code = await setPin(page);
  await button(page, "Lock now").click();
  await enterCode(page, code);
  await type(page, "1379");
  await app.configureSecurity("write_error");
  await type(page, "1379");
  await expect(page.getByText("Couldn’t save to secure storage. Try again.")).toBeVisible();
  await app.configureSecurity("normal");
  expect(await saved(page, "pin")).toBe("2580");
  // The covered Security screen has a Back button too.
  await button(page, "Back").last().click();
  await enterCode(page, code);
  await expect(heading(page, "Create a new PIN")).toBeVisible();
});

test("an older PIN can get a code, and turning the lock off removes it", async ({ page }) => {
  await setPin(page);
  await page.evaluate(() => localStorage.removeItem("singil_e2e_sec:singil.lock.recovery"));
  await page.reload();
  await type(page, "2580");
  await openTab(page, "Settings");
  await expect(page.getByText("PIN on · No recovery code")).toBeVisible();
  await openSecurity(page);
  await button(page, "Get recovery code").click();
  await type(page, "9999");
  await expect(page.getByText("Wrong PIN. Try again.")).toBeVisible();
  await type(page, "2580");
  const first = await readCode(page);
  await expect(page.getByText(/Your old code no longer works/)).toHaveCount(0);
  await button(page, "I wrote it down").click();
  await button(page, "Replace recovery code").click();
  await type(page, "2580");
  expect(await readCode(page)).not.toBe(first);
  await button(page, "I wrote it down").click();
  await button(page, "Turn off app PIN").click();
  await type(page, "2580");
  await button(page, "Done").click();
  expect(await saved(page, "recovery")).toBeNull();
  await expect(page.getByText("Recovery code", { exact: true })).toHaveCount(0);
});
