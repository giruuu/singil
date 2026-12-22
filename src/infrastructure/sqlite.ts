import type { SQLiteDatabase } from "expo-sqlite";
import type { LedgerStore } from "../application/ledger";
import type { Customer, Entry } from "../domain/activity";
import type { BackupRecord } from "../domain/backup";
import {
  activityQuery,
  amountsHidden,
  customerQuery,
  finishTutorial,
  hideAmounts,
  homeQuery,
  lastBackup,
  needsTutorial,
  recordBackup,
  showAmounts,
} from "./schema.ts";
import { readBackup, restoreBackup } from "./backup.ts";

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
    needsIntroduction: () => !!db.getFirstSync(needsTutorial),
    finishIntroduction: () => {
      db.runSync(finishTutorial);
    },
    amountsHidden: () => !!db.getFirstSync(amountsHidden),
    setAmountsHidden: (hidden) => {
      db.runSync(hidden ? hideAmounts : showAmounts);
    },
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
      db.runSync("INSERT INTO customers(name,phone) VALUES(?,?)", name, phone)
        .lastInsertRowId,
    update: (id, name, phone) => {
      db.runSync(
        "UPDATE customers SET name=?,phone=? WHERE id=?",
        name,
        phone,
        id,
      );
    },
    post: insert,
    reverse(entry, reason, created) {
      db.withTransactionSync(() => {
        const id = insert(entry.customer, -entry.amount, reason, created);
        db.runSync(
          "INSERT INTO reversals(original,reversal) VALUES(?,?)",
          entry.id,
          id,
        );
      });
    },
    lastBackup: () => db.getFirstSync<BackupRecord>(lastBackup) ?? undefined,
    recordBackup: ({ saved, entries }) => {
      db.runSync(recordBackup, saved, entries);
    },
    backup: () => readBackup(db),
    restore: (data) => restoreBackup(db, data),
  };
}
