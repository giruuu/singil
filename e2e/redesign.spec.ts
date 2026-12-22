import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures/app";

const text = (page: Page, value: string) => page.getByText(value, { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const NOW = new Date("2026-12-23T10:00:00+08:00");
const at = (value: string) => new Date(value + "+08:00").getTime();
const seed = (rows: [amount: number, created: string][]) =>
  "INSERT INTO customers VALUES(1,'Ana Reyes','09171234567'),(2,'Ben Cruz','');" +
  rows.map(([amount, created]) =>
    `INSERT INTO entries(customer,amount,note,created) VALUES(1,${amount},'',${at(created)});`).join("");
const five: [number, string][] = [
  [10000, "2025-12-30T09:00"], [5000, "2026-12-21T09:00"], [-2000, "2026-12-22T08:00"],
  [3000, "2026-12-22T17:30"], [1500, "2026-12-23T09:15"],
];

test.beforeEach(async ({ page, app }) => {
  await page.clock.setFixedTime(NOW);
  await page.goto("/");
  await app.skipIntro();
});

test("backup reminder starts at five entries and returns weekly only with new entries", async ({ page, app }) => {
  await app.execSql(seed(five.slice(0, 4)));
  await page.reload();
  await expect(text(page, "Recent activity")).toBeVisible();
  await expect(button(page, "Back up now")).toHaveCount(0);

  await app.execSql(`INSERT INTO entries(customer,amount,note,created) VALUES(1,1500,'',${NOW.getTime()})`);
  await page.reload();
  await expect(text(page, "Back up your records")).toBeVisible();
  await button(page, "Back up now").click();
  await expect(text(page, "No backup yet")).toBeVisible();

  // Sharing alone doesn’t count.
  await button(page, "Create backup").click();
  await button(page, "No, not yet").click();
  await expect(text(page, "No backup yet")).toBeVisible();
  await button(page, "Create backup").click();
  await button(page, "Yes, I saved it").click();
  await expect(text(page, "Last backup · Dec 23")).toBeVisible();
  await button(page, "Back").click();
  await expect(text(page, "Recent activity")).toBeVisible();
  await expect(button(page, "Back up now")).toHaveCount(0);
  await tab(page, "Settings").click();
  await expect(text(page, "Last backup · Dec 23")).toBeVisible();

  await page.clock.setFixedTime(new Date("2026-12-31T10:00:00+08:00"));
  await page.reload();
  await expect(text(page, "Recent activity")).toBeVisible();
  await expect(button(page, "Back up now")).toHaveCount(0);
  await app.execSql(`INSERT INTO entries(customer,amount,note,created) VALUES(1,100,'',${NOW.getTime()})`);
  await page.reload();
  await expect(text(page, "1 new entry since Dec 23.")).toBeVisible();
});

test("the backup question is fully on screen on a small phone, even after scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await tab(page, "Settings").click();
  await page.getByRole("button", { name: /Backup & restore/ }).click();
  await button(page, "Create backup").scrollIntoViewIfNeeded();
  await button(page, "Create backup").click();
  const nav = (await tab(page, "Home").boundingBox())!;
  for (const target of [text(page, "Did you save the backup file?"), button(page, "Yes, I saved it"), button(page, "No, not yet")]) {
    const box = (await target.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
  }
});

test("a failed write keeps the backup unconfirmed so it can be retried", async ({ page, app }) => {
  await app.execSql("CREATE TRIGGER fail BEFORE INSERT ON last_backup BEGIN SELECT RAISE(ABORT,'disk full'); END");
  await tab(page, "Settings").click();
  await page.getByRole("button", { name: /Backup & restore/ }).click();
  await button(page, "Create backup").click();
  await button(page, "Yes, I saved it").click();
  await expect(app.getAlertDialog()).toContainText("Couldn’t save the backup date");
  await app.clickAlertButton("OK");
  await app.execSql("DROP TRIGGER fail");
  await button(page, "Yes, I saved it").click();
  await expect(text(page, "Last backup · Dec 23")).toBeVisible();
});

test("activity and customer history are grouped by day", async ({ page, app }) => {
  await app.execSql(seed(five));
  await page.reload();
  const days = ["Today", "Yesterday", "Mon, Dec 21", "Tue, Dec 30, 2025"];
  await tab(page, "Activity").click();
  await expect(page.getByRole("heading").filter({ hasText: /day$|, / })).toHaveText(days);
  await expect(text(page, "Utang · 5:30 PM")).toBeVisible();
  await tab(page, "Customers").click();
  await page.getByRole("button", { name: /Ana Reyes/ }).click();
  await expect(page.getByRole("heading").filter({ hasText: /day$|, / })).toHaveText(days);
});

test("a search without a match offers to add that name", async ({ page, app }) => {
  await app.execSql(seed(five));
  await page.reload();
  await tab(page, "Customers").click();
  const search = page.getByLabel("Search customers");
  await search.fill("9999");
  await expect(text(page, "No matching customers.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Add “/ })).toHaveCount(0);
  await search.fill(" Carla ");
  await button(page, "Add “Carla”").click();
  await expect(page.getByPlaceholder("Full name")).toHaveValue("Carla");
  await button(page, "Save customer").click();
  await expect(text(page, "Remaining balance")).toBeVisible();

  // From Add utang, the new customer goes straight to the amount.
  await tab(page, "Home").click();
  await button(page, "Add utang").click();
  await search.fill("Dino");
  await button(page, "Add “Dino”").click();
  await button(page, "Save customer").click();
  await expect(page.getByLabel("Amount in pesos")).toBeVisible();

  // Ben exists but owes nothing, so Bayad must not offer a duplicate.
  await button(page, "Back").click();
  await tab(page, "Home").click();
  await button(page, "Bayad").click();
  await search.fill("Ben");
  await expect(text(page, "No matching customers with a balance.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Add “/ })).toHaveCount(0);
});

test("amounts accept thousands separators", async ({ page, app }) => {
  await app.execSql(seed([]));
  await page.reload();
  await tab(page, "Customers").click();
  await page.getByRole("button", { name: /Ana Reyes/ }).click();
  await button(page, "Add utang").click();
  await page.getByLabel("Amount in pesos").fill("12,50");
  await expect(button(page, "Review utang")).toBeDisabled();
  await page.getByLabel("Amount in pesos").fill("1,250.50");
  await button(page, "Review utang").click();
  await button(page, "Confirm utang · ₱1,250.50").click();
  await expect(text(page, "Balance · ₱1,250.50")).toBeVisible();
});

test("the fingerprint label stays on one line and clear of its neighbours", async ({ page, app }) => {
  await app.configureBiometry({ available: true, types: [1], nextScanResult: true });
  await page.reload();
  await tab(page, "Settings").click();
  await page.getByRole("button", { name: /Security/ }).click();
  await button(page, "Set up app PIN").click();
  for (const digit of "25802580") await button(page, digit).click();
  await button(page, "Continue").click();
  await page.getByRole("button", { name: /^Turn on/ }).click();
  await button(page, "Done").click();
  await app.configureBiometry({ nextScanResult: false });
  await button(page, "Lock now").click();
  const unlock = page.getByRole("button", { name: /^Unlock with/ });
  const size = await unlock.locator("div").evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return { lines: range.getClientRects().length, right: range.getBoundingClientRect().right, cut: el.scrollWidth > el.clientWidth };
  });
  expect(size.lines).toBe(1);
  expect(size.cut).toBe(false);
  expect(size.right).toBeLessThan((await button(page, "0").boundingBox())!.x);
});

test("the tour search hint sits beside its icon", async ({ page }) => {
  await tab(page, "Settings").click();
  await page.getByRole("button", { name: /Take a guided tour/ }).click();
  const hint = text(page, "Search customers");
  const icon = (await hint.locator("..").locator("svg").first().boundingBox())!;
  const left = await hint.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect().left;
  });
  expect(left - (icon.x + icon.width)).toBeLessThan(20);
});
