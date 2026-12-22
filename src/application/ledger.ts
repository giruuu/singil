import { LedgerRuleError } from "./errors.ts";
import type { Customer, Entry } from "../domain/activity";
import type { BackupData, BackupRecord } from "../domain/backup";

export interface LedgerStore {
  customers(): Customer[];
  entries(customer?: number): Entry[];
  homeEntries(start: number): Entry[];
  entryCount(): number;
  create(name: string, phone: string): number;
  update(id: number, name: string, phone: string): void;
  post(customer: number, amount: number, note: string, created: number): void;
  reverse(entry: Entry, reason: string, created: number): void;
  lastBackup(): BackupRecord | undefined;
  recordBackup(record: BackupRecord): void;
  backup(): BackupData;
  restore(data: BackupData): void;
}

export interface BackupFiles {
  share(data: BackupData): Promise<void>;
  pick(): Promise<BackupData | undefined>;
}

export function createLedger(store: LedgerStore, clock = Date.now) {
  function customerFields(name: string, phone: string) {
    if (!name.trim() || name.trim().length > 80 || phone.trim().length > 30)
      throw new LedgerRuleError("Invalid customer");
    return [name.trim(), phone.trim()] as const;
  }
  return {
    customers: store.customers,
    entries: store.entries,
    homeEntries: store.homeEntries,
    entryCount: store.entryCount,
    lastBackup: store.lastBackup,
    recordBackup: store.recordBackup,
    backup: store.backup,
    restore: store.restore,
    create: (name: string, phone: string) =>
      store.create(...customerFields(name, phone)),
    update: (id: number, name: string, phone: string) =>
      store.update(id, ...customerFields(name, phone)),
    post(customer: number, amount: number, note: string) {
      if (!Number.isSafeInteger(amount) || !amount || note.length > 200)
        throw new LedgerRuleError("Invalid transaction");
      store.post(customer, amount, note.trim(), clock());
    },
    reverse(entry: Entry, reason: string) {
      if (
        !reason.trim() ||
        reason.length > 120 ||
        entry.reversal ||
        entry.original
      )
        throw new LedgerRuleError("Invalid reversal");
      store.reverse(entry, reason.trim(), clock());
    },
  };
}
export type LedgerService = ReturnType<typeof createLedger>;
