import type { SQLiteDatabase } from "expo-sqlite";
import { validateBackup, type BackupData } from "../domain/backup.ts";
import { recordBackup } from "./schema.ts";
export function readBackup(db: SQLiteDatabase): BackupData {
  let result: BackupData | undefined;
  db.withTransactionSync(() => {
    result = {
      format: "singil",
      version: 1,
      savedAt: Date.now(),
      customers: db.getAllSync<BackupData["customers"][number]>(
        "SELECT id,name,phone FROM customers ORDER BY id",
      ),
      entries: db.getAllSync<BackupData["entries"][number]>(
        "SELECT id,customer,amount,note,created FROM entries ORDER BY id",
      ),
      reversals: db.getAllSync<BackupData["reversals"][number]>(
        "SELECT original,reversal FROM reversals ORDER BY original",
      ),
    };
  });
  return validateBackup(result);
}

export function restoreBackup(db: SQLiteDatabase, value: unknown) {
  const data = validateBackup(value);
  db.withTransactionSync(() => {
    db.execSync(`DELETE FROM reversals;
      DROP TRIGGER immutable_delete;
      DELETE FROM entries;
      DELETE FROM customers;`);
    for (const c of data.customers)
      db.runSync(
        "INSERT INTO customers(id,name,phone) VALUES(?,?,?)",
        c.id,
        c.name,
        c.phone,
      );
    for (const e of data.entries)
      db.runSync(
        "INSERT INTO entries(id,customer,amount,note,created) VALUES(?,?,?,?,?)",
        e.id,
        e.customer,
        e.amount,
        e.note,
        e.created,
      );
    for (const r of data.reversals)
      db.runSync(
        "INSERT INTO reversals(original,reversal) VALUES(?,?)",
        r.original,
        r.reversal,
      );
    // The restored file is itself a backup of these records.
    db.runSync(recordBackup, data.savedAt, data.entries.length);
    db.execSync(
      "CREATE TRIGGER immutable_delete BEFORE DELETE ON entries BEGIN SELECT RAISE(ABORT,'Immutable entry'); END;",
    );
  });
}
