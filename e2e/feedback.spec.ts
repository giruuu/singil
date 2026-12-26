import type { Page } from "@playwright/test";
import { test, expect, openTab } from "./fixtures/app";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const toggle = (page: Page, name: string) => page.getByRole("switch", { name, exact: true });

async function recordUtang(page: Page) {
  await openTab(page, "Customers");
  await page.getByRole("button", { name: /Ana/ }).click();
  await button(page, "Add utang").click();
  await button(page, "₱100").click();
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱100.00").click();
  await expect(page.getByRole("heading", { name: "Utang added" })).toBeVisible();
  await button(page, "Done").click();
}

test.beforeEach(async ({ page, app }) => {
  await page.goto("/");
  await app.skipIntro();
  await app.execSql("INSERT INTO customers VALUES(1,'Ana','')");
  await page.reload();
});

test("saving an entry vibrates, and Settings controls vibration and sound separately", async ({ page, app }) => {
  await recordUtang(page);
  expect(await app.getCues()).toEqual(["vibration:saved"]);

  await openTab(page, "Settings");
  await expect(toggle(page, "Vibration")).toBeChecked();
  await expect(toggle(page, "Sound")).not.toBeChecked();
  await toggle(page, "Sound").click();
  await expect(toggle(page, "Sound")).toBeChecked();
  await toggle(page, "Vibration").click();
  await expect(toggle(page, "Vibration")).not.toBeChecked();
  // Turning a channel on plays a sample of it.
  expect(await app.getCues()).toEqual(["vibration:saved", "sound:saved"]);

  await page.reload();
  await recordUtang(page);
  expect(await app.getCues()).toEqual(["sound:saved"]);

  await openTab(page, "Settings");
  await toggle(page, "Sound").click();
  await recordUtang(page);
  expect(await app.getCues()).toEqual(["sound:saved"]);
});

test("a failed save stays silent, and a switch still works when it cannot be saved", async ({ page, app }) => {
  await app.execSql("CREATE TRIGGER fail BEFORE INSERT ON entries BEGIN SELECT RAISE(ABORT,'disk full'); END");
  await openTab(page, "Customers");
  await page.getByRole("button", { name: /Ana/ }).click();
  await button(page, "Add utang").click();
  await button(page, "₱100").click();
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱100.00").click();
  await expect(app.getAlertDialog()).toContainText("Entry not saved");
  expect(await app.getCues()).toEqual([]);
  await app.execSql("DROP TRIGGER fail");
  await app.clickAlertButton("OK");
  await button(page, "Confirm utang · ₱100.00").click();
  await button(page, "Done").click();
  expect(await app.getCues()).toEqual(["vibration:saved"]);

  await app.execSql("CREATE TRIGGER fail BEFORE INSERT ON local_preferences BEGIN SELECT RAISE(ABORT,'disk full'); END");
  await openTab(page, "Settings");
  await toggle(page, "Vibration").click();
  await expect(app.getAlertDialog()).toContainText("Couldn’t save this setting");
  await app.clickAlertButton("OK");
  await expect(toggle(page, "Vibration")).not.toBeChecked();
});

test("a wrong PIN has its own signal and the right one has none", async ({ page, app }) => {
  await openTab(page, "Settings");
  await page.getByRole("button", { name: /^Security/ }).click();
  await button(page, "Set up app PIN").click();
  for (const digit of "25802580") await button(page, digit).click();
  await button(page, "I wrote it down").click();
  await button(page, "Done").click();
  await button(page, "Lock now").click();
  for (const digit of "2581") await button(page, digit).click();
  await expect(page.getByText("Wrong PIN. Try again.")).toBeVisible();
  expect(await app.getCues()).toEqual(["vibration:wrong"]);
  for (const digit of "2580") await button(page, digit).click();
  await expect(page.getByText("Singil is locked")).toHaveCount(0);
  expect(await app.getCues()).toEqual(["vibration:wrong"]);
});

for (const reducedMotion of ["no-preference", "reduce"] as const)
  test(`screens ${reducedMotion === "reduce" ? "stay still with" : "fade in without"} reduced motion`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.reload();
    await expect(tab(page, "Settings")).toBeVisible();
    // Record the faintest the new screen ever gets, from its very first frame.
    await page.evaluate(() => {
      const seen: number[] = ((window as unknown as { seen: number[] }).seen = []);
      const look = () => {
        const heading = [...document.querySelectorAll("[role=heading]")].find((el) => el.textContent === "Appearance");
        let opacity = 1;
        for (let el = heading; el; el = el.parentElement ?? undefined) opacity *= Number(getComputedStyle(el).opacity);
        if (heading) seen.push(opacity);
        requestAnimationFrame(look);
      };
      look();
    });
    await openTab(page, "Settings");
    const seen = () => page.evaluate(() => (window as unknown as { seen: number[] }).seen);
    await expect.poll(async () => (await seen()).at(-1)).toBe(1);
    const faintest = Math.min(...(await seen()));
    if (reducedMotion === "reduce") expect(faintest).toBe(1);
    else expect(faintest).toBeLessThan(0.5);

    await recordUtang(page);
  });
