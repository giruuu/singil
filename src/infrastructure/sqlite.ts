import type { SQLiteDatabase } from "expo-sqlite";
import type { LedgerStore } from "../application/ledger";
import type { Customer, Entry } from "../domain/activity";
import type { BackupRecord } from "../domain/backup";
import { DuplicateCustomerError, LedgerRuleError } from "../application/errors.ts";
import {
  activityQuery,
  customerQuery,
  homeQuery,
  lastBackup,
  recordBackup,
} from "./schema.ts";
import { readBackup, restoreBackup } from "./backup.ts";

/** Runs a write, turning constraint failures into errors the app understands. */
function write<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    const text = String(error);
    if (text.includes("UNIQUE constraint failed: customers"))
      throw new DuplicateCustomerError("Customer already exists");
    const rule = /Invalid (balance|reversal)/.exec(text);
    if (rule) throw new LedgerRuleError(rule[0]);
    throw error;
  }
}

export function sqliteStore(db: SQLiteDatabase): LedgerStore {
  function insert(
    customer: number,
    amount: number,
    note: string,
    created: number,
  ) {
    return db.runSync(
      "INSERT INTO entries(customer,amount,note,created) VALUES(?,?,?,?)",
      customer,
      amount,
      note,
      created,
    ).lastInsertRowId;
  }
  return {
    customers: () =>
      db.getAllSync<Customer>(
        "SELECT * FROM balances ORDER BY balance DESC,name COLLATE NOCASE",
      ),
    entries: (customer) => customer === undefined
      ? db.getAllSync<Entry>(activityQuery)
      : db.getAllSync<Entry>(customerQuery, customer),
    homeEntries: (start) => db.getAllSync<Entry>(homeQuery, start),
    entryCount: () => db.getFirstSync<{ count: number }>("SELECT count(*) AS count FROM entries")!.count,
    create: (name, phone) =>
      write(
        () =>
          db.runSync("INSERT INTO customers(name,phone) VALUES(?,?)", name, phone)
            .lastInsertRowId,
      ),
    update: (id, name, phone) => {
      write(() =>
        db.runSync(
          "UPDATE customers SET name=?,phone=? WHERE id=?",
          name,
          phone,
          id,
        ),
      );
    },
    post: (...entry) => {
      write(() => insert(...entry));
    },
    reverse(entry, reason, created) {
      write(() =>
        db.withTransactionSync(() => {
          const id = insert(entry.customer, -entry.amount, reason, created);
          db.runSync(
            "INSERT INTO reversals(original,reversal) VALUES(?,?)",
            entry.id,
            id,
          );
        }),
      );
    },
    lastBackup: () => db.getFirstSync<BackupRecord>(lastBackup) ?? undefined,
    recordBackup: ({ saved, entries }) => {
      db.runSync(recordBackup, saved, entries);
    },
    backup: () => readBackup(db),
    restore: (data) => restoreBackup(db, data),
  };
}
