import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures/app";

const text = (page: Page, value: string) => page.getByText(value, { exact: true });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
const radio = (page: Page, name: string) => page.getByRole("radio", { name });
const SHOTS = process.env.SHOTS;
const NOW = "2026-12-23T10:00:00+08:00";
const at = (value: string) => Date.parse(value + "+08:00");
const seed =
  "INSERT INTO customers VALUES(1,'Ana Reyes','09171234567'),(2,'Ben Cruz',''),(3,'Liza Tan','09185556666');" +
  ([[1, 125000, "Bigas", "2026-12-21T09:00"], [3, 45000, "", "2026-12-22T09:00"], [1, -30000, "GCash", "2026-12-22T10:00"],
    [1, 9500, "Kape", "2026-12-23T08:10"], [3, -20000, "", "2026-12-23T09:15"]] as const)
    .map(([c, a, n, d]) => `INSERT INTO entries(customer,amount,note,created) VALUES(${c},${a},'${n}',${at(d)});`).join("");
const background = (page: Page) =>
  tab(page, "Settings").evaluate((el) => {
    let node = el.parentElement!.parentElement;
    while (node && getComputedStyle(node).backgroundColor === "rgba(0, 0, 0, 0)") node = node.parentElement;
    return node ? getComputedStyle(node).backgroundColor : "";
  });
const LIGHT = "rgb(247, 248, 245)";
const DARK = "rgb(14, 24, 21)";

/** Compares every visible text with whatever is painted behind it. */
async function audit(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
  const problems = await page.evaluate(() => {
    const parse = (v: string) => (v.match(/[\d.]+/g) ?? []).map(Number);
    const over = (top: number[], under: number[]) => {
      const a = top[3] ?? 1;
      return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a));
    };
    const lum = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const found: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("#root *")) {
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
      const box = el.getBoundingClientRect();
      if (!own || !box.width || !box.height) continue;
      const chain: HTMLElement[] = [];
      for (let n: HTMLElement | null = el; n; n = n.parentElement) chain.push(n);
      // Disabled and deliberately faded controls are exempt.
      if (chain.some((n) => Number(getComputedStyle(n).opacity) < 1)) continue;
      const layers: number[][] = [];
      for (const n of chain) {
        const style = getComputedStyle(n);
        const stops = style.backgroundImage.match(/rgba?\([^)]*\)/g);
        // Light text: the lightest gradient stop is the hardest case.
        if (stops) layers.push(stops.map(parse).sort((a, b) => lum(b) - lum(a))[0]);
        else if (style.backgroundColor !== "rgba(0, 0, 0, 0)") layers.push(parse(style.backgroundColor));
      }
      const back = layers.reverse().reduce((under, layer) => over(layer, under), [255, 255, 255]);
      const [hi, lo] = [lum(over(parse(getComputedStyle(el).color), back)), lum(back)].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      if (ratio < 4.5) found.push(`${el.textContent!.trim().slice(0, 40)}: ${ratio.toFixed(2)}`);
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) found.push("horizontal overflow");
    return found;
  });
  expect.soft(problems, name).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date(NOW));
});

test("the theme follows the device until one is chosen, and the choice survives a restart", async ({ page, app }) => {
  await page.goto("/");
  await app.skipIntro();
  await tab(page, "Settings").click();
  await expect(radio(page, "System")).toBeChecked();
  expect(await background(page)).toBe(LIGHT);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => background(page)).toBe(DARK);

  await radio(page, "Light").click();
  await expect.poll(() => background(page)).toBe(LIGHT);
  await page.emulateMedia({ colorScheme: "light" });
  await radio(page, "Dark").click();
  await expect.poll(() => background(page)).toBe(DARK);
  await page.reload();
  await tab(page, "Settings").click();
  expect(await background(page)).toBe(DARK);
  await expect(radio(page, "Dark")).toBeChecked();
  await expect(radio(page, "System")).not.toBeChecked();

  await app.execSql("CREATE TRIGGER fail BEFORE DELETE ON local_preferences BEGIN SELECT RAISE(ABORT,'disk full'); END");
  await radio(page, "System").click();
  await expect(app.getAlertDialog()).toContainText("Couldn’t save this setting");
});

const sizes = [
  { name: "small", width: 360, height: 640 },
  { name: "landscape", width: 844, height: 390 },
  { name: "tablet", width: 1180, height: 820 },
];
for (const scheme of ["light", "dark"] as const)
  for (const { name, ...viewport } of sizes)
    test(`every screen is readable and fits: ${scheme}, ${name}`, async ({ page, app }) => {
      test.setTimeout(60_000);
      const check = (screen: string) => audit(page, `${scheme}-${name}-${screen}`);
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize(viewport);
      await page.goto("/");
      await expect(button(page, "Continue")).toBeInViewport({ ratio: 1 });
      await check("00-intro");
      await button(page, "Continue").click();
      await check("01-intro2");
      await button(page, "Start using Singil").click();
      await check("02-empty");
      await app.execSql(seed);
      await page.reload();
      await expect(text(page, "Recent activity")).toBeVisible();
      await check("03-home");
      await tab(page, "Customers").click();
      await check("04-customers");
      await page.getByLabel("Search customers").fill("Carla");
      await button(page, "Add “Carla”").click();
      await page.getByPlaceholder("Full name").fill("");
      await button(page, "Save customer").click();
      await check("05-form");
      await tab(page, "Customers").click();
      await button(page, /Ana Reyes/).click();
      await expect(text(page, "History")).toBeVisible();
      await check("06-profile");
      await button(page, "Add utang").click();
      await button(page, "₱100").click();
      await expect(button(page, "Review utang")).toBeInViewport({ ratio: 1 });
      await check("07-entry");
      await button(page, "Review utang").click();
      await check("08-review");
      await button(page, "Confirm utang · ₱100.00").click();
      await check("09-success");
      await button(page, "Done").click();
      await tab(page, "Activity").click();
      await check("10-activity");
      await button(page, /Liza Tan/).first().click();
      await check("11-details");
      await button(page, "Void transaction").click();
      await page.getByLabel("Reason for voiding").fill("Mali");
      await check("12-void");
      await tab(page, "Settings").click();
      await check("13-settings");
      await button(page, /Backup & restore/).click();
      await check("14-backup");
      await button(page, "Create backup").click();
      await check("15-question");
      await tab(page, "Settings").click();
      await button(page, /guided tour/).click();
      await check("16-tour");
      await button(page, "Skip tour").click();
      await button(page, /^Security/).click();
      await check("17-security");
      await button(page, "Set up app PIN").click();
      await check("18-pin");
      for (const digit of "25802580") await button(page, digit).click();
      await button(page, "Done").click();
      await button(page, "Lock now").click();
      await check("19-lock");
      for (const key of ["1", "0", "Delete"]) await expect(button(page, key)).toBeInViewport({ ratio: 1 });
    });

test("turning the phone keeps a half-typed entry and moves the tabs", async ({ page, app }) => {
  await page.goto("/");
  await app.skipIntro();
  await app.execSql(seed);
  await page.reload();
  const place = async () => {
    const home = (await tab(page, "Home").boundingBox())!;
    const settings = (await tab(page, "Settings").boundingBox())!;
    return Math.abs(home.x - settings.x) < 10 ? "side" : "bottom";
  };
  expect(await place()).toBe("bottom");
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(place).toBe("side");
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, "Add utang").click();
  await button(page, /Ana Reyes/).click();
  await page.getByLabel("Amount in pesos").fill("77");
  await page.getByLabel("Note (optional)").fill("Suka");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.getByLabel("Amount in pesos")).toHaveValue("77");
  await expect(page.getByLabel("Note (optional)")).toHaveValue("Suka");
});

test("a void reason survives turning the phone while the tabs move", async ({ page, app }) => {
  await page.goto("/");
  await app.skipIntro();
  await app.execSql(seed);
  await page.reload();
  await tab(page, "Activity").click();
  await button(page, /Liza Tan/).first().click();
  await button(page, "Void transaction").click();
  await page.getByLabel("Reason for voiding").fill("Mali");
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByLabel("Reason for voiding")).toHaveValue("Mali");
});
