import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures/app";

async function addCustomer(page: Page, name: string, phone?: string) {
  await page.getByRole("tab", { name: "Customers", exact: true }).click();
  await page.getByRole("button", { name: "New customer", exact: true }).click();
  await page.getByPlaceholder("Full name").fill(name);
  if (phone) {
    await page.getByPlaceholder("09…").fill(phone);
  }
  await page.getByRole("button", { name: "Save customer", exact: true }).click();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
}

async function recordEntryFromProfile(
  page: Page,
  kind: "utang" | "bayad",
  amount: string,
  note: string,
) {
  await page
    .getByRole("button", { name: kind === "utang" ? "Add utang" : "Bayad", exact: true })
    .click();
  await page.getByLabel("Amount in pesos").fill(amount);
  await page.getByLabel("Note (optional)").fill(note);
  await page
    .getByRole("button", { name: `Review ${kind}`, exact: true })
    .click();
  await page
    .getByRole("button", { name: new RegExp(`^Confirm ${kind} ·`) })
    .click();
  await page.getByRole("button", { name: "View customer", exact: true }).click();
}

async function openBackupScreen(page: Page) {
  await page.getByRole("tab", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: /Backup & restore/ }).click();
  await expect(
    page.getByRole("heading", { name: "Backup & restore", exact: true }),
  ).toBeVisible();
}

async function uploadBackup(page: Page, jsonContent: string) {
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.getByRole("button", { name: /Restore backup/ }).click(),
  ]);
  await chooser.setFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(jsonContent, "utf-8"),
  });
}

function countsColumn(page: Page, label: "Customers" | "Transactions", index = 0): Locator {
  return page.getByText(label, { exact: true }).nth(index).locator("xpath=../..");
}

async function sqlSnapshot(app: { querySql: (sql: string) => Promise<Record<string, unknown>[]> }) {
  const [customers, entries, reversals] = await Promise.all([
    app.querySql("SELECT id, name, phone FROM customers ORDER BY id"),
    app.querySql("SELECT id, customer, amount, note, created FROM entries ORDER BY id"),
    app.querySql("SELECT original, reversal FROM reversals ORDER BY original"),
  ]);
  return { customers, entries, reversals };
}

async function enterPin(page: Page, pin: string) {
  for (const digit of pin) {
    await page.getByRole("button", { name: digit, exact: true }).click();
  }
}

test.describe("Backup & restore", () => {
  test.beforeEach(async ({ page, app }) => {
    await page.goto("/");
    await app.skipIntro();
  });

  test("exports JSON, previews counts, honors cancellations, restores exact state, and persists across reload", async ({
    page,
    app,
  }) => {
    // Seed 2 customers with utang, bayad, and a voided transaction.
    await addCustomer(page, "Maria Santos", "09171234567");
    await recordEntryFromProfile(page, "utang", "250", "Bigas at kape");
    await recordEntryFromProfile(page, "bayad", "100", "Partial cash");
    await recordEntryFromProfile(page, "utang", "75", "Wrong entry");

    // Void the ₱75.00 utang so the backup contains a reversal link.
    await page.getByRole("button", { name: /Wrong entry/ }).click();
    await page.getByRole("button", { name: "Void transaction", exact: true }).click();
    await page.getByLabel("Reason for voiding").fill("Duplicate utang");
    await page.getByRole("button", { name: "Confirm void · ₱75.00", exact: true }).click();
    await expect(app.getAlertDialog()).toContainText("Transaction voided");
    await app.clickAlertButton("OK");

    await addCustomer(page, "Pedro Cruz", "09189998888");
    await recordEntryFromProfile(page, "utang", "80", "Sardinas");

    // Open Settings -> Backup & restore and verify exact current counts (2 customers, 5 entries).
    await page.getByRole("tab", { name: "Settings", exact: true }).click();
    await expect(
      page.getByText("2 customers · 5 entries", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Backup & restore/ }).click();
    await expect(countsColumn(page, "Customers", 0)).toContainText("2");
    await expect(countsColumn(page, "Transactions", 0)).toContainText("5");

    // Export backup and validate both downloaded file and harness mirror.
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Create backup", exact: true }).click(),
    ]);
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    const exportedJson = readFileSync(downloadPath!, "utf-8");
    const parsed = JSON.parse(exportedJson) as {
      format: string;
      version: number;
      savedAt: number;
      customers: unknown[];
      entries: unknown[];
      reversals: unknown[];
    };

    expect(parsed.format).toBe("singil");
    expect(parsed.version).toBe(1);
    expect(typeof parsed.savedAt).toBe("number");
    expect(parsed.customers).toHaveLength(2);
    expect(parsed.entries).toHaveLength(5);
    expect(parsed.reversals).toHaveLength(1);

    const lastExported = await app.getLastExportedBackup();
    expect(lastExported).toEqual(parsed);
    const snapshotBeforeMutate = await sqlSnapshot(app);

    // Mutate ledger with an extra customer and utang (now 3 customers, 6 entries).
    await addCustomer(page, "Extra Customer", "09190001111");
    await recordEntryFromProfile(page, "utang", "500", "Temporary entry");

    await openBackupScreen(page);
    await expect(countsColumn(page, "Customers", 0)).toContainText("3");
    await expect(countsColumn(page, "Transactions", 0)).toContainText("6");

    // Upload exported JSON and verify side-by-side Saved backup vs Current records counts.
    await uploadBackup(page, exportedJson);
    await expect(
      page.getByRole("heading", { name: "Restore backup", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Saved backup", { exact: true })).toBeVisible();
    await expect(page.getByText("Current records", { exact: true })).toBeVisible();
    await expect(countsColumn(page, "Customers", 0)).toContainText("2");
    await expect(countsColumn(page, "Transactions", 0)).toContainText("5");
    await expect(countsColumn(page, "Customers", 1)).toContainText("3");
    await expect(countsColumn(page, "Transactions", 1)).toContainText("6");

    // Hardware Back on preview -> returns to Backup & restore without changing records.
    expect(await app.pressBack()).toBe(true);
    await expect(
      page.getByRole("heading", { name: "Backup & restore", exact: true }),
    ).toBeVisible();
    await expect(countsColumn(page, "Customers", 0)).toContainText("3");
    await expect(countsColumn(page, "Transactions", 0)).toContainText("6");

    // Upload again, Cancel on preview button -> records remain unchanged.
    await uploadBackup(page, exportedJson);
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Backup & restore", exact: true }),
    ).toBeVisible();
    await expect(countsColumn(page, "Customers", 0)).toContainText("3");
    await expect(countsColumn(page, "Transactions", 0)).toContainText("6");

    // Upload again, open destructive confirmation alert, then Cancel -> records unchanged.
    await uploadBackup(page, exportedJson);
    await page
      .getByRole("button", { name: "Replace records & restore", exact: true })
      .click();
    await expect(app.getAlertDialog()).toContainText("Replace all current records?");
    await app.clickAlertButton("Cancel");
    await expect(countsColumn(page, "Customers", 1)).toContainText("3");
    await expect(countsColumn(page, "Transactions", 1)).toContainText("6");

    // Confirm destructive Replace -> Backup restored.
    await page
      .getByRole("button", { name: "Replace records & restore", exact: true })
      .click();
    await expect(app.getAlertDialog()).toContainText("Replace all current records?");
    await app.clickAlertButton("Replace");
    await expect(app.getAlertDialog()).toContainText("Backup restored");
    await app.clickAlertButton("OK");

    // Counts and exact SQL snapshot reflect the restored backup.
    await expect(countsColumn(page, "Customers", 0)).toContainText("2");
    await expect(countsColumn(page, "Transactions", 0)).toContainText("5");
    expect(await sqlSnapshot(app)).toEqual(snapshotBeforeMutate);

    // Verify restored totals, customers, notes, and reversal link.
    await page.getByRole("tab", { name: "Home", exact: true }).click();
    await expect(page.getByText("₱230.00", { exact: true }).first()).toBeVisible();

    await page.getByRole("tab", { name: "Customers", exact: true }).click();
    await expect(page.getByText("Maria Santos", { exact: true })).toBeVisible();
    await expect(page.getByText("Pedro Cruz", { exact: true })).toBeVisible();
    await expect(page.getByText("Extra Customer", { exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: /Maria Santos/ }).click();
    await expect(page.getByText("₱150.00", { exact: true })).toBeVisible();
    await expect(page.getByText("Bigas at kape", { exact: true })).toBeVisible();
    await expect(page.getByText("Partial cash", { exact: true })).toBeVisible();
    await expect(page.getByText("Duplicate utang", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: /Wrong entry/ }).click();
    await expect(page.getByText(/Voided · #/)).toBeVisible();
    await expect(page.getByText("Void reason", { exact: true }).locator("..")).toHaveText("Void reasonDuplicate utang");

    // Reload and verify restored ledger persists.
    await page.reload();
    await expect(page.getByText("Total to collect", { exact: true })).toBeVisible();
    await expect(page.getByText("₱230.00", { exact: true }).first()).toBeVisible();

    await page.getByRole("tab", { name: "Customers", exact: true }).click();
    await expect(page.getByText("Maria Santos", { exact: true })).toBeVisible();
    await expect(page.getByText("Pedro Cruz", { exact: true })).toBeVisible();
    await expect(page.getByText("Extra Customer", { exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: /Maria Santos/ }).click();
    await expect(page.getByText("₱150.00", { exact: true })).toBeVisible();
    await expect(page.getByText("Duplicate utang", { exact: true })).toBeVisible();
    expect(await sqlSnapshot(app)).toEqual(snapshotBeforeMutate);
  });

  test("rejects malformed or invalid backups without modifying existing records", async ({
    page,
    app,
  }) => {
    await addCustomer(page, "Ana Reyes", "09175550101");
    await recordEntryFromProfile(page, "utang", "100", "Initial load");

    await openBackupScreen(page);
    await expect(countsColumn(page, "Customers", 0)).toContainText("1");
    await expect(countsColumn(page, "Transactions", 0)).toContainText("1");

    const invalidPayloads: string[] = [
      "{ not valid json",
      JSON.stringify({
        format: "singil",
        version: 2,
        savedAt: Date.now(),
        customers: [],
        entries: [],
        reversals: [],
      }),
      JSON.stringify({
        format: "singil",
        version: 1,
        savedAt: Date.now(),
        customers: [{ id: 1, name: "Negative User", phone: "" }],
        entries: [
          {
            id: 1,
            customer: 1,
            amount: -5000,
            note: "Overpayment",
            created: Date.now(),
          },
        ],
        reversals: [],
      }),
      JSON.stringify({
        format: "singil",
        version: 1,
        savedAt: Date.now(),
        customers: [
          { id: 1, name: "Juan", phone: "" },
          { id: 2, name: "juan", phone: "" },
        ],
        entries: [],
        reversals: [],
      }),
    ];

    for (const payload of invalidPayloads) {
      await uploadBackup(page, payload);
      await expect(app.getAlertDialog()).toContainText("Couldn’t open backup");
      await expect(app.getAlertDialog()).toContainText(
        "Choose a valid Singil JSON backup. Your records haven’t changed.",
      );
      await app.clickAlertButton("OK");
      await expect(countsColumn(page, "Customers", 0)).toContainText("1");
      await expect(countsColumn(page, "Transactions", 0)).toContainText("1");
    }

    await page.getByRole("tab", { name: "Customers", exact: true }).click();
    await expect(page.getByText("Ana Reyes", { exact: true })).toBeVisible();
    await expect(page.getByText("₱100.00", { exact: true })).toBeVisible();
  });

  test("rolls back restore cleanly when a database write fails", async ({ page, app }) => {
    await addCustomer(page, "Liza Tan");
    await recordEntryFromProfile(page, "utang", "120", "Milk");

    await page.getByRole("button", { name: /Milk/ }).click();
    await page.getByRole("button", { name: "Void transaction", exact: true }).click();
    await page.getByLabel("Reason for voiding").fill("Cancelled order");
    await page.getByRole("button", { name: "Confirm void · ₱120.00", exact: true }).click();
    await app.clickAlertButton("OK");

    await openBackupScreen(page);
    await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Create backup", exact: true }).click(),
    ]);
    const backup = await app.getLastExportedBackup();
    expect(backup).toBeTruthy();
    expect(backup!.reversals).toHaveLength(1);

    // Mutate records after taking backup.
    await addCustomer(page, "Kept Customer");
    await recordEntryFromProfile(page, "utang", "300", "Must survive rollback");
    const snapshotBeforeFailedRestore = await sqlSnapshot(app);

    // Inject a trigger that aborts any insert into reversals during restore.
    await app.execSql(
      "CREATE TRIGGER fail_reversals_insert BEFORE INSERT ON reversals BEGIN SELECT RAISE(ABORT, 'simulated write failure'); END;",
    );

    await openBackupScreen(page);
    await expect(countsColumn(page, "Customers", 0)).toContainText("2");
    await expect(countsColumn(page, "Transactions", 0)).toContainText("3");

    await uploadBackup(page, JSON.stringify(backup));
    await page
      .getByRole("button", { name: "Replace records & restore", exact: true })
      .click();
    await app.clickAlertButton("Replace");

    await expect(app.getAlertDialog()).toContainText("Restore failed");
    await expect(app.getAlertDialog()).toContainText("Your current records were kept.");
    await app.clickAlertButton("OK");

    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(countsColumn(page, "Customers", 0)).toContainText("2");
    await expect(countsColumn(page, "Transactions", 0)).toContainText("3");

    await page.getByRole("tab", { name: "Customers", exact: true }).click();
    await expect(page.getByText("Kept Customer", { exact: true })).toBeVisible();
    await expect(page.getByText("₱300.00", { exact: true })).toBeVisible();
    expect(await sqlSnapshot(app)).toEqual(snapshotBeforeFailedRestore);
  });

  test("shows alert when backup sharing fails and preserves preview when locked during file pick", async ({
    page,
    app,
  }) => {
    await addCustomer(page, "Rosa Dizon");
    await recordEntryFromProfile(page, "utang", "90", "Tinapay");

    await openBackupScreen(page);
    await app.setBackupShareShouldFail(true);
    await page.getByRole("button", { name: "Create backup", exact: true }).click();
    await expect(app.getAlertDialog()).toContainText("Couldn’t share backup");
    await expect(app.getAlertDialog()).toContainText("Check available storage and try again.");
    await app.clickAlertButton("OK");

    await app.setBackupShareShouldFail(false);
    await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Create backup", exact: true }).click(),
    ]);
    const backup = await app.getLastExportedBackup();
    expect(backup).toBeTruthy();

    // Mutate ledger so the restore preview clearly differs from current records.
    await addCustomer(page, "Extra After Backup");
    await recordEntryFromProfile(page, "utang", "50", "Kape");

    // Enable PIN lock, open file chooser, background app to lock, supply file, then unlock.
    await page.getByRole("tab", { name: "Settings", exact: true }).click();
    await page.getByRole("button", { name: /Security/ }).click();
    await page.getByRole("button", { name: "Set up app PIN", exact: true }).click();
    await enterPin(page, "2580");
    await enterPin(page, "2580");
    await page.getByRole("button", { name: "Done", exact: true }).click();

    await openBackupScreen(page);
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: /Restore backup/ }).click(),
    ]);
    await app.setAppState("background");
    await app.setAppState("active");
    await expect(
      page.getByRole("heading", { name: "Singil is locked", exact: true }),
    ).toBeVisible();

    await chooser.setFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(backup), "utf-8"),
    });

    await enterPin(page, "2580");
    await expect(
      page.getByRole("heading", { name: "Singil is locked", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Restore backup", exact: true }),
    ).toBeVisible();
    await expect(countsColumn(page, "Customers", 0)).toContainText("1");
    await expect(countsColumn(page, "Customers", 1)).toContainText("2");
  });
});
