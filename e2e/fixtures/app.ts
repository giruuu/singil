import { test as base, expect, type Page } from "@playwright/test";
import type { Biometry, SecurityMode, State } from "../harness/testApi";
export { expect };
export type { Biometry, SecurityMode, State };

/** Opens a tab the way a person does: forms have no tabs, so Back comes first. */
export async function openTab(page: Page, name: string) {
  const target = page.getByRole("tab", { name, exact: true });
  const back = page.getByRole("button", { name: "Back", exact: true });
  for (let steps = 0; steps < 4; steps++) {
    await expect(target.or(back).first()).toBeVisible();
    if (await target.isVisible()) break;
    await back.click();
  }
  await target.click();
}

function helpers(page: Page) {
  // WebAssembly initialization can finish after the navigation load event.
  const ready = page.locator("html[data-ready]");
  const getAlertDialog = () => page.getByRole("alertdialog");
  return {
    async resetApp() {
      if (page.url() === "about:blank") await page.goto("/");
      await Promise.all([
        page.waitForEvent("load"),
        ready.evaluate(() => window.__singilTest.resetAll()),
      ]);
      await ready.waitFor({ state: "attached" });
    },
    async skipIntro() {
      await page.getByRole("button", { name: "Skip introduction" }).click();
      await expect(page.getByText("Total to collect", { exact: true })).toBeVisible();
    },
    getAlertDialog,
    clickAlertButton: (label: string) =>
      getAlertDialog().getByRole("button", { name: label, exact: true }).click(),
    configureSecurity: (mode: SecurityMode) =>
      ready.evaluate((_, m) => window.__singilTest.setSecurityMode(m), mode),
    configureBiometry: (config: Partial<Biometry>) =>
      ready.evaluate((_, c) => window.__singilTest.setBiometry(c), config),
    getBiometryPrompts: () => ready.evaluate(() => [...window.__singilTest.biometry.prompts]),
    getSharedMessages: () => ready.evaluate(() => window.__singilTest.sharedMessages),
    getCues: () => ready.evaluate(() => [...window.__singilTest.cues]),
    setShareShouldFail: (flag: boolean) =>
      ready.evaluate((_, f) => { window.__singilTest.shareShouldFail = f; }, flag),
    setBackupShareShouldFail: (flag: boolean) =>
      ready.evaluate((_, f) => { window.__singilTest.backupShareShouldFail = f; }, flag),
    setAppState: (state: State) => ready.evaluate((_, s) => window.__singilTest.setAppState(s), state),
    pressBack: () => ready.evaluate(() => window.__singilTest.pressBack()),
    execSql: (sql: string) => ready.evaluate((_, s) => window.__singilTest.execSql(s), sql),
    querySql: (sql: string) => ready.evaluate((_, s) => window.__singilTest.querySql(s), sql),
    getLastExportedBackup: () => ready.evaluate(() => window.__singilTest.lastExportedBackup),
  };
}

export const test = base.extend<{
  app: ReturnType<typeof helpers>;
  allowConsoleErrors: (pattern: RegExp) => void;
}>({
  app: async ({ page }, use) => { await use(helpers(page)); },
  allowConsoleErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    const allowed: RegExp[] = [];
    page.on("pageerror", error => errors.push(error.stack ?? error.message));
    page.on("console", msg => {
      if (msg.type() === "error" && !allowed.some(pattern => pattern.test(msg.text())))
        errors.push(msg.text());
    });
    await use(pattern => allowed.push(pattern));
    expect(errors, "Unexpected page or console errors").toEqual([]);
  }, { auto: true }],
});
