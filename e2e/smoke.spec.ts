import { test, expect } from "./fixtures/app";

test("skipping the introduction persists across reload", async ({ page, app }) => {
  await page.goto("/");
  const intro = page.getByText("Your tindahan’s listahan, on your phone", { exact: true });
  await expect(intro).toBeVisible();
  await app.skipIntro();
  const home = page.getByText("Total to collect", { exact: true });
  const total = page.getByText("₱0.00", { exact: true }).first();
  await expect(home).toBeVisible();
  await expect(total).toBeVisible();
  await page.reload();
  await expect(home).toBeVisible();
  await expect(total).toBeVisible();
  await expect(intro).toHaveCount(0);
});
