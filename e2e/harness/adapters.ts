import type { SecurityStorage } from "../../src/application/security";
import type { BackupFiles } from "../../src/application/ledger";
import { validateBackup } from "../../src/domain/backup";
import { modeKey } from "./testApi";

export function createWebSecurityStorage(): SecurityStorage {
  const mode = () => localStorage.getItem(modeKey);
  const prefix = "singil_e2e_sec:";
  return {
    available: async () => mode() !== "unavailable",
    async firstLaunchOfInstall() {
      if (mode() !== "first_launch") return false;
      localStorage.removeItem(modeKey);
      return true;
    },
    async read(key) {
      if (mode() === "error") throw new Error("Secure store unavailable");
      return localStorage.getItem(prefix + key);
    },
    async write(key, value) {
      if (mode() === "write_error") throw new Error("Secure store write failed");
      localStorage.setItem(prefix + key, value);
    },
    async wipe(key) {
      if (mode() === "write_error") throw new Error("Secure store delete failed");
      localStorage.removeItem(prefix + key);
    },
    randomBytes: async (count) => crypto.getRandomValues(new Uint8Array(count)),
  };
}

export function createWebBackupFiles(): BackupFiles {
  const input = document.querySelector<HTMLInputElement>('[data-testid="backup-file-input"]')!;
  return {
    async share(data) {
      if (window.__singilTest.backupShareShouldFail) throw new Error("Backup share failed");
      const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `Singil-${data.savedAt}.json`;
      window.__singilTest.lastExportedBackup = data;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 0);
    },
    async pick() {
      const file = await new Promise<File | undefined>(resolve => {
        input.value = "";
        input.onchange = () => resolve(input.files?.[0]);
        input.oncancel = () => resolve(undefined);
        input.click();
      });
      input.value = "";
      return file ? validateBackup(JSON.parse(await file.text())) : undefined;
    },
  };
}
