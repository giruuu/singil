import type { Locator, Page } from "@playwright/test";
import { test, expect, openTab } from "./fixtures/app";

async function assertLockedOverlayBlocks(page: Page, blocked: Locator) {
  await expect(
    page.getByRole("heading", { name: "Singil is locked", exact: true }),
  ).toBeVisible();
  const isCovered = await blocked.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return hit !== null && hit !== el && !el.contains(hit);
  });
  expect(isCovered, "lock overlay should cover underlying ledger controls").toBe(true);
  await expect(blocked.click({ trial: true, timeout: 500 })).rejects.toThrow();
}

async function assertLedgerInteractive(page: Page) {
  const homeTab = page.getByRole("tab", { name: "Home", exact: true });
  await expect(
    page.getByRole("heading", { name: "Singil is locked", exact: true }),
  ).toHaveCount(0);
  await openTab(page, "Settings");
  await expect(page.getByText("Settings", { exact: true }).first()).toBeVisible();
  await homeTab.click();
  await expect(page.getByText("Total to collect", { exact: true })).toBeVisible();
}

/** Something the lock has to cover, whichever screen was open. */
const underneath = (page: Page) =>
  page
    .getByRole("tab", { name: "Home", exact: true })
    .or(page.getByRole("button", { name: "Back", exact: true }))
    .first();

async function openSecurity(page: Page) {
  await openTab(page, "Settings");
  await page.getByRole("button", { name: /Security/ }).click();
  await expect(
    page.getByRole("heading", { name: "Security", exact: true }),
  ).toBeVisible();
}

async function enterPin(page: Page, pin: string) {
  for (const digit of pin) {
    await page.getByRole("button", { name: digit, exact: true }).click();
  }
}

async function setupPin(page: Page, pin: string, hasBiometry = false) {
  await openSecurity(page);
  await page.getByRole("button", { name: "Set up app PIN", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Create a PIN", exact: true }),
  ).toBeVisible();
  await enterPin(page, pin);
  await expect(
    page.getByRole("heading", { name: "Confirm your PIN", exact: true }),
  ).toBeVisible();
  await enterPin(page, pin);
  await page.getByRole("button", { name: "I wrote it down", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "PIN is on", exact: true }),
  ).toBeVisible();
  if (!hasBiometry) {
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.getByText("PIN on", { exact: true })).toBeVisible();
  }
}

test.describe("Security PIN & biometric lock", () => {
  test("validates weak/mismatched PINs, enforces cooldown across reload, auto-locks on background, and turns off PIN", async ({
    page,
    app,
  }) => {
    await page.clock.install();
    await page.goto("/");
    await app.skipIntro();

    await openSecurity(page);
    await expect(page.getByText("Off", { exact: true })).toBeVisible();
    await expect(page.getByText("Set up a PIN first", { exact: true })).toBeVisible();
    const bioSwitch = page.getByRole("switch", { name: "Fingerprint", exact: true });
    await expect(bioSwitch).toBeDisabled();

    // Weak PIN validation and mismatch check.
    await page.getByRole("button", { name: "Set up app PIN", exact: true }).click();
    for (const weak of ["1111", "1234", "9876"]) {
      await enterPin(page, weak);
      await expect(
        page.getByText("That PIN is easy to guess. Pick another one.", { exact: true }),
      ).toBeVisible();
    }

    await enterPin(page, "2580");
    await expect(
      page.getByRole("heading", { name: "Confirm your PIN", exact: true }),
    ).toBeVisible();
    await enterPin(page, "2581");
    await expect(
      page.getByText("PINs don’t match. Try again.", { exact: true }),
    ).toBeVisible();

    await enterPin(page, "2580");
    await page.getByRole("button", { name: "I wrote it down", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "PIN is on", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.getByText("PIN on", { exact: true })).toBeVisible();

    // Lock now -> cover ledger.
    await page.getByRole("button", { name: "Lock now", exact: true }).click();
    await assertLockedOverlayBlocks(
      page,
      underneath(page),
    );

    // 4 wrong PINs -> remaining-tries warnings; 5th -> 30s cooldown.
    await enterPin(page, "9999");
    await expect(page.getByText("Wrong PIN. Try again.", { exact: true })).toBeVisible();
    await enterPin(page, "9999");
    await expect(page.getByText("Wrong PIN. Try again.", { exact: true })).toBeVisible();
    await enterPin(page, "9999");
    await expect(
      page.getByText("Wrong PIN. 2 tries left before a short wait.", { exact: true }),
    ).toBeVisible();
    await enterPin(page, "9999");
    await expect(
      page.getByText("Wrong PIN. 1 try left before a short wait.", { exact: true }),
    ).toBeVisible();
    await enterPin(page, "9999");
    await expect(page.getByText(/Too many tries\. Try again in \d+s\./)).toBeVisible();
    await expect(page.getByRole("button", { name: "1", exact: true })).toBeDisabled();

    // Reload while cooling down -> stays locked with cooldown still active.
    await page.reload();
    await assertLockedOverlayBlocks(
      page,
      underneath(page),
    );
    await expect(page.getByText(/Too many tries\. Try again in \d+s\./)).toBeVisible();
    await expect(page.getByRole("button", { name: "1", exact: true })).toBeDisabled();

    // Advance virtual clock past 30s -> keypad re-enables -> unlock cleanly.
    await page.clock.fastForward(31_000);
    await expect(page.getByRole("button", { name: "1", exact: true })).toBeEnabled();
    await enterPin(page, "2580");
    await assertLedgerInteractive(page);

    // Simulated background/foreground auto-locks.
    await app.setAppState("background");
    await app.setAppState("active");
    await assertLockedOverlayBlocks(
      page,
      underneath(page),
    );
    await enterPin(page, "2580");
    await assertLedgerInteractive(page);

    // Turn off PIN: hardware Back from verify step returns to Security overview, wrong PIN fails, correct PIN disables lock.
    await openSecurity(page);
    await page.getByRole("button", { name: "Turn off app PIN", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Enter your PIN", exact: true }),
    ).toBeVisible();
    expect(await app.pressBack()).toBe(true);
    await expect(
      page.getByRole("heading", { name: "Security", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Turn off app PIN", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Enter your PIN", exact: true }),
    ).toBeVisible();
    await enterPin(page, "9999");
    await expect(page.getByText("Wrong PIN. Try again.", { exact: true })).toBeVisible();

    await enterPin(page, "2580");
    await expect(
      page.getByRole("heading", { name: "App lock is off", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.getByText("Off", { exact: true })).toBeVisible();

    await page.reload();
    await assertLedgerInteractive(page);
  });

  test("supports Face unlock opt-in, failed scan handling, lock/unlock, and toggle off", async ({
    page,
    app,
  }) => {
    await page.goto("/");
    await app.skipIntro();

    // Enable Face unlock hardware (types: [2] -> "Face unlock" on web), initially failing scan.
    await app.configureBiometry({ available: true, types: [2], nextScanResult: false });
    await page.reload();

    // Set up PIN -> OfferBio step appears -> failed scan shows error message.
    await setupPin(page, "2580", true);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Use Face unlock?", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Turn on Face unlock", exact: true }).click();
    await expect(
      page.getByText("Face unlock didn’t turn on. You can try again later.", {
        exact: true,
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Not now", exact: true }).click();
    await expect(page.getByText("PIN on", { exact: true })).toBeVisible();

    // Toggle Face unlock switch on with succeeding scan.
    await app.configureBiometry({ nextScanResult: true });
    const faceSwitch = page.getByRole("switch", { name: "Face unlock", exact: true });
    await expect(faceSwitch).toBeEnabled();
    await faceSwitch.click();
    await expect(
      page.getByRole("heading", { name: "Face unlock is on", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.getByText("PIN + Face unlock", { exact: true })).toBeVisible();

    // Lock now: failed biometric scan actually invokes scan and stays locked; successful scan unlocks.
    await page.getByRole("button", { name: "Lock now", exact: true }).click();
    await assertLockedOverlayBlocks(
      page,
      underneath(page),
    );
    const unlockBioBtn = page.getByRole("button", {
      name: "Unlock with Face unlock",
      exact: true,
    });
    await expect(unlockBioBtn).toBeVisible();

    const promptsBeforeFail = (await app.getBiometryPrompts()).length;
    await app.configureBiometry({ nextScanResult: false });
    await unlockBioBtn.click();
    await expect
      .poll(async () => (await app.getBiometryPrompts()).length)
      .toBe(promptsBeforeFail + 1);
    await assertLockedOverlayBlocks(
      page,
      underneath(page),
    );

    const promptsBeforePass = (await app.getBiometryPrompts()).length;
    await app.configureBiometry({ nextScanResult: true });
    await unlockBioBtn.click();
    await expect
      .poll(async () => (await app.getBiometryPrompts()).length)
      .toBe(promptsBeforePass + 1);
    await expect(
      page.getByRole("heading", { name: "Singil is locked", exact: true }),
    ).toHaveCount(0);

    // Reload auto-prompts biometrics and unlocks automatically when scan succeeds.
    await page.reload();
    await expect.poll(() => app.getBiometryPrompts()).toContain("Unlock Singil");
    await assertLedgerInteractive(page);

    // Background -> active auto-prompts biometrics; failed scan keeps app locked.
    const promptsBeforeBg = (await app.getBiometryPrompts()).length;
    await app.configureBiometry({ nextScanResult: false });
    await app.setAppState("background");
    await app.setAppState("active");
    await expect
      .poll(async () => (await app.getBiometryPrompts()).length)
      .toBe(promptsBeforeBg + 1);
    await assertLockedOverlayBlocks(
      page,
      underneath(page),
    );
    await enterPin(page, "2580");
    await assertLedgerInteractive(page);

    // Toggle Face unlock off -> summary reverts to "PIN on".
    await openSecurity(page);
    await faceSwitch.click();
    await expect(page.getByText("PIN on", { exact: true })).toBeVisible();
    await expect(faceSwitch).not.toBeChecked();
  });

  test("handles unavailable secure storage mode", async ({ page, app }) => {
    await page.goto("/");
    await app.skipIntro();
    await app.configureSecurity("unavailable");
    await page.reload();

    await openSecurity(page);
    await expect(page.getByText("Not available", { exact: true })).toBeVisible();
    await expect(
      page.getByText("This device has no secure storage for a PIN", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Set up app PIN", exact: true }),
    ).toHaveCount(0);
  });

  test("fails closed on secure storage error and recovers on Try again", async ({
    page,
    app,
  }) => {
    await page.goto("/");
    await app.skipIntro();
    await app.configureSecurity("error");
    await page.reload();

    await expect(page.getByText("Singil is locked", { exact: true })).toBeVisible();
    await expect(
      page.getByText(
        "Couldn’t read the lock settings from this device’s secure storage.",
        { exact: true },
      ),
    ).toBeVisible();

    await app.configureSecurity("normal");
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await assertLedgerInteractive(page);
  });

  test("handles PIN check read failure and secure storage write/delete errors", async ({
    page,
    app,
  }) => {
    await page.goto("/");
    await app.skipIntro();

    // Write error during PIN setup leaves security Off.
    await openSecurity(page);
    await app.configureSecurity("write_error");
    await page.getByRole("button", { name: "Set up app PIN", exact: true }).click();
    await enterPin(page, "2580");
    await expect(
      page.getByRole("heading", { name: "Confirm your PIN", exact: true }),
    ).toBeVisible();
    await enterPin(page, "2580");
    await expect(
      page.getByText("Couldn’t save to secure storage. Try again.", { exact: true }),
    ).toBeVisible();
    expect(await app.pressBack()).toBe(true);
    await expect(page.getByText("Off", { exact: true })).toBeVisible();

    // Switch back to normal, set up PIN, then verify error when checking PIN to turn off.
    await app.configureSecurity("normal");
    await page.getByRole("button", { name: "Set up app PIN", exact: true }).click();
    await enterPin(page, "2580");
    await expect(
      page.getByRole("heading", { name: "Confirm your PIN", exact: true }),
    ).toBeVisible();
    await enterPin(page, "2580");
    await page.getByRole("button", { name: "I wrote it down", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "PIN is on", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.getByText("PIN on", { exact: true })).toBeVisible();

    await app.configureSecurity("write_error");
    await page.getByRole("button", { name: "Turn off app PIN", exact: true }).click();
    await enterPin(page, "2580");
    await expect(
      page.getByText("Couldn’t check your PIN. Try again.", { exact: true }),
    ).toBeVisible();
    expect(await app.pressBack()).toBe(true);
    await expect(page.getByText("PIN on", { exact: true })).toBeVisible();

    // Lock screen: read error during PIN verification keeps app locked; restoring normal unlocks.
    await app.configureSecurity("error");
    await page.getByRole("button", { name: "Lock now", exact: true }).click();
    await assertLockedOverlayBlocks(
      page,
      underneath(page),
    );
    await enterPin(page, "2580");
    await expect(
      page.getByText("Couldn’t check your PIN. Try again.", { exact: true }),
    ).toBeVisible();
    await assertLockedOverlayBlocks(
      page,
      underneath(page),
    );

    await app.configureSecurity("normal");
    await enterPin(page, "2580");
    await assertLedgerInteractive(page);
  });

  test("wipes a previously set PIN on first_launch reinstall startup", async ({
    page,
    app,
  }) => {
    await page.goto("/");
    await app.skipIntro();
    await setupPin(page, "2580");

    await app.configureSecurity("first_launch");
    await page.reload();

    // Reinstall wipes the stored PIN so the app opens unlocked with Security Off.
    await expect(page.getByText("Total to collect", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Singil is locked", exact: true }),
    ).toHaveCount(0);

    await openSecurity(page);
    await expect(page.getByText("Off", { exact: true })).toBeVisible();
  });
});
