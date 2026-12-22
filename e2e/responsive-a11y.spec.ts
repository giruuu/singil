import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures/app";

type Viewport = { name: string; width: number; height: number };

const VIEWPORTS: Viewport[] = [
  { name: "compact Android (360x640)", width: 360, height: 640 },
  { name: "standard phone (390x844)", width: 390, height: 844 },
  { name: "tablet (768x1024)", width: 768, height: 1024 },
];

const NAV_TABS = ["Home", "Customers", "Activity", "Settings"] as const;

async function assertNoHorizontalOverflow(page: Page) {
  const result = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth > window.innerWidth + 1;
    const scrollerOverflows: { tag: string; scrollWidth: number; clientWidth: number }[] = [];
    for (const el of document.querySelectorAll("*")) {
      const style = getComputedStyle(el);
      const isScroller = style.overflowY === "auto" || style.overflowY === "scroll";
      if (!isScroller || el.clientWidth <= 0 || el.clientHeight <= 0) continue;
      if (el.scrollWidth > el.clientWidth + 1) {
        scrollerOverflows.push({
          tag: el.tagName,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
        });
      }
    }
    return {
      docScrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      docOverflow,
      scrollerOverflows,
    };
  });
  expect(result.docScrollWidth, "document horizontal overflow").toBeLessThanOrEqual(
    result.innerWidth + 1,
  );
  expect(result.scrollerOverflows, "scroll container horizontal overflow").toEqual([]);
}

async function assertWithinViewport(locator: Locator, viewport: Viewport) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box!.y).toBeGreaterThanOrEqual(-1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
}

async function assertBottomNav(page: Page, viewport: Viewport) {
  for (const tab of NAV_TABS) {
    await assertWithinViewport(
      page.getByRole("tab", { name: tab, exact: true }),
      viewport,
    );
  }
}

test.describe("Responsive layout & accessibility", () => {
  for (const vp of VIEWPORTS) {
    test(`renders key screens without overflow and preserves a11y on ${vp.name}`, async ({
      page,
      app,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/");

      // 1. Tutorial
      await expect(
        page.getByText("Your tindahan’s listahan, on your phone", { exact: true }),
      ).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertWithinViewport(
        page.getByRole("button", { name: "Continue", exact: true }),
        vp,
      );
      await assertWithinViewport(
        page.getByRole("button", { name: "Skip introduction", exact: true }),
        vp,
      );
      await app.skipIntro();

      // Seed one customer and transaction so Home, Customers, Profile, and Activity show real data.
      await page.getByRole("tab", { name: "Customers", exact: true }).click();
      await page.getByRole("button", { name: "New customer", exact: true }).click();
      await page.getByPlaceholder("Full name").fill("Maria Santos");
      await page.getByPlaceholder("09…").fill("09171234567");
      await page.getByRole("button", { name: "Save customer", exact: true }).click();

      await page.getByRole("button", { name: "Add utang", exact: true }).click();
      await page.getByLabel("Amount in pesos").fill("150");
      await page.getByLabel("Note (optional)").fill("Bigas");
      await page.getByRole("button", { name: "Review utang", exact: true }).click();
      await page
        .getByRole("button", { name: "Confirm utang · ₱150.00", exact: true })
        .click();
      await page.getByRole("button", { name: "Done", exact: true }).click();

      // 2. Home with data
      await expect(page.getByText("Total to collect", { exact: true })).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertBottomNav(page, vp);
      await assertWithinViewport(
        page.getByRole("button", { name: "Add utang", exact: true }),
        vp,
      );
      await assertWithinViewport(
        page.getByRole("button", { name: "Bayad", exact: true }),
        vp,
      );
      const hideBtn = page.getByRole("button", { name: "Hide amounts", exact: true });
      await assertWithinViewport(hideBtn, vp);
      await hideBtn.click();
      const showBtn = page.getByRole("button", { name: "Show amounts", exact: true });
      await assertWithinViewport(showBtn, vp);
      await showBtn.click();
      await expect(hideBtn).toBeVisible();

      // 3. Customers
      await page.getByRole("tab", { name: "Customers", exact: true }).click();
      await assertNoHorizontalOverflow(page);
      await assertBottomNav(page, vp);
      await assertWithinViewport(page.getByLabel("Search customers"), vp);
      await assertWithinViewport(
        page.getByRole("button", { name: "New customer", exact: true }),
        vp,
      );

      // 4. Customer Profile
      await page.getByRole("button", { name: /Maria Santos/ }).click();
      await assertNoHorizontalOverflow(page);
      await assertBottomNav(page, vp);
      await assertWithinViewport(
        page.getByRole("button", { name: "Back", exact: true }),
        vp,
      );
      await assertWithinViewport(
        page.getByRole("button", { name: "Add utang", exact: true }),
        vp,
      );
      await assertWithinViewport(
        page.getByRole("button", { name: "Bayad", exact: true }),
        vp,
      );

      // 5. EntryFlow edit & review
      await page.getByRole("button", { name: "Add utang", exact: true }).click();
      await assertNoHorizontalOverflow(page);
      await assertWithinViewport(
        page.getByRole("button", { name: "Back", exact: true }),
        vp,
      );
      await expect(page.getByLabel("Amount in pesos")).toBeVisible();
      const noteInput = page.getByLabel("Note (optional)");
      await expect(noteInput).toBeVisible();
      await expect(noteInput).toHaveAttribute("aria-label", "Note, optional");
      await assertWithinViewport(
        page.getByRole("button", { name: "Review utang", exact: true }),
        vp,
      );

      await page.getByLabel("Amount in pesos").fill("50");
      await page.getByLabel("Note (optional)").fill("Kape");
      await page.getByRole("button", { name: "Review utang", exact: true }).click();

      await expect(
        page.getByRole("heading", { name: "Review", exact: true }),
      ).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertWithinViewport(
        page.getByRole("button", { name: "Back", exact: true }),
        vp,
      );
      await assertWithinViewport(
        page.getByRole("button", { name: "Confirm utang · ₱50.00", exact: true }),
        vp,
      );

      // Navigate back to Customer Profile -> Transaction -> Void screen to check "Reason for voiding".
      await page.getByRole("button", { name: "Back", exact: true }).click();
      await page.getByRole("button", { name: "Back", exact: true }).click();
      await app.clickAlertButton("Discard");
      await page.getByRole("button", { name: /Bigas/ }).click();
      await assertNoHorizontalOverflow(page);
      await page.getByRole("button", { name: "Void transaction", exact: true }).click();
      await assertNoHorizontalOverflow(page);
      await expect(page.getByLabel("Reason for voiding")).toBeVisible();
      await assertWithinViewport(
        page.getByRole("button", { name: "Back", exact: true }),
        vp,
      );

      // 6. Activity
      await page.getByRole("tab", { name: "Activity", exact: true }).click();
      await expect(page.getByText("Activity", { exact: true }).first()).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertBottomNav(page, vp);

      // 7. Settings
      await page.getByRole("tab", { name: "Settings", exact: true }).click();
      await expect(page.getByText("Settings", { exact: true }).first()).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertBottomNav(page, vp);

      // 8. Security
      await page.getByRole("button", { name: /Security/ }).click();
      await expect(
        page.getByRole("heading", { name: "Security", exact: true }),
      ).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertBottomNav(page, vp);
      await assertWithinViewport(
        page.getByRole("button", { name: "Back", exact: true }),
        vp,
      );
      await assertWithinViewport(
        page.getByRole("button", { name: "Set up app PIN", exact: true }),
        vp,
      );
      await page.getByRole("button", { name: "Back", exact: true }).click();

      // 9. Backup & restore
      await page.getByRole("button", { name: /Backup & restore/ }).click();
      await expect(
        page.getByRole("heading", { name: "Backup & restore", exact: true }),
      ).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertBottomNav(page, vp);
      await assertWithinViewport(
        page.getByRole("button", { name: "Back", exact: true }),
        vp,
      );
      await assertWithinViewport(
        page.getByRole("button", { name: "Create backup", exact: true }),
        vp,
      );
    });
  }
});
