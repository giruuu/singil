import type { SQLiteDatabase } from "expo-sqlite";
import type { LedgerStore } from "../application/ledger";
import type { Customer, Entry } from "../domain/activity";
import { activityQuery, finishTutorial, needsTutorial } from "./schema.ts";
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
    customers: () =>
      db.getAllSync<Customer>(
        "SELECT * FROM balances ORDER BY balance DESC,name COLLATE NOCASE",
      ),
    entries: () => db.getAllSync<Entry>(activityQuery),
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
    backup: () => readBackup(db),
    restore: (data) => restoreBackup(db, data),
  };
}
