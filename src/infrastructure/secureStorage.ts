import * as SecureStore from "expo-secure-store";
import { openDatabaseAsync } from "expo-sqlite";
import type { SecurityStorage } from "../application/security";

const STORE: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

const read = (k: string) => SecureStore.getItemAsync(k, STORE);
const write = (k: string, v: string) => SecureStore.setItemAsync(k, v, STORE);
const wipe = (k: string) => SecureStore.deleteItemAsync(k, STORE);

/**
 * iOS keeps Keychain items after the app is deleted. The ledger database is
 * deleted with the app, so a reinstall would otherwise open an empty Singil
 * behind a PIN nobody remembers. A tiny marker database (deleted together with
 * the app) tells a real reinstall apart from a normal launch.
 * Returns true when this is the first launch of this install.
 */
async function firstLaunchOfInstall(): Promise<boolean> {
  const db = await openDatabaseAsync("singil-security.db");
  try {
    await db.execAsync(
      "CREATE TABLE IF NOT EXISTS install (id INTEGER PRIMARY KEY CHECK (id = 1), created INTEGER NOT NULL)",
    );
    const row = await db.getFirstAsync<{ id: number }>(
      "SELECT id FROM install WHERE id = 1",
    );
    if (row) return false;
    await db.runAsync(
      "INSERT INTO install (id, created) VALUES (1, ?)",
      Date.now(),
    );
    return true;
  } finally {
    await db.closeAsync().catch(() => {});
  }
}

export const secureStorage: SecurityStorage = {
  available: () => SecureStore.isAvailableAsync(),
  firstLaunchOfInstall,
  read,
  write,
  wipe,
};
