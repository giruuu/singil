import type { SQLiteDatabase } from "expo-sqlite";

type Customer = { id: number; name: string; phone: string };
type Entry = {
  id: number;
  customer: number;
  amount: number;
  note: string;
  created: number;
};
type Reversal = { original: number; reversal: number };
export type BackupData = {
  format: "singil";
  version: 1;
  savedAt: number;
  customers: Customer[];
  entries: Entry[];
  reversals: Reversal[];
};

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error("Invalid Singil backup");
}

function fields(row: unknown, keys: string[]) {
  check(
    row &&
      typeof row === "object" &&
      !Array.isArray(row) &&
      Object.keys(row).length === keys.length &&
      keys.every((key) => Object.prototype.hasOwnProperty.call(row, key)),
  );
}
function id(n: number) {
  check(Number.isSafeInteger(n) && n > 0 && n < Number.MAX_SAFE_INTEGER);
}
function date(n: number) {
  check(Number.isSafeInteger(n) && n >= 0 && n <= 8640000000000000);
}
function stringField(s: string, max: number) {
  check(
    typeof s === "string" && s.length <= max && !/\0|[\ud800-\udfff]/u.test(s),
  );
}

export function validateBackup(value: unknown): BackupData {
  fields(value, [
    "format",
    "version",
    "savedAt",
    "customers",
    "entries",
    "reversals",
  ]);
  const data = value as BackupData;
  check(data.format === "singil" && data.version === 1);
  date(data.savedAt);
  check(
    Array.isArray(data.customers) &&
      Array.isArray(data.entries) &&
      Array.isArray(data.reversals),
  );
  const balances = new Map<number, number>();
  const names = new Set<string>();
  for (const c of data.customers) {
    fields(c, ["id", "name", "phone"]);
    id(c.id);
    stringField(c.name, 80);
    stringField(c.phone, 30);
    // SQLite NOCASE folds only ASCII letters.
    const key =
      c.name.replace(/[A-Z]/g, (x) => x.toLowerCase()) + "\0" + c.phone;
    check(c.name.trim() && !names.has(key) && !balances.has(c.id));
    names.add(key);
    balances.set(c.id, 0);
  }
  const entries = new Map<number, Entry>();
  for (const e of data.entries) {
    fields(e, ["id", "customer", "amount", "note", "created"]);
    id(e.id);
    id(e.customer);
    date(e.created);
    stringField(e.note, 200);
    check(
      Number.isSafeInteger(e.amount) &&
        e.amount !== 0 &&
        Math.abs(e.amount) <= 99999999999,
    );
    check(!entries.has(e.id) && balances.has(e.customer));
    entries.set(e.id, e);
  }
  // Posting order is determined by ID, even if the device clock changed.
  const ordered = [...entries.values()].sort((a, b) => a.id - b.id);
  for (const e of ordered) {
    const next = balances.get(e.customer)! + e.amount;
    check(next >= 0 && next <= 99999999999);
    balances.set(e.customer, next);
  }
  const paired = new Set<number>();
  for (const r of data.reversals) {
    fields(r, ["original", "reversal"]);
    const a = entries.get(r.original),
      b = entries.get(r.reversal);
    check(
      a &&
        b &&
        a.id < b.id &&
        a.customer === b.customer &&
        a.amount === -b.amount &&
        b.note.trim() &&
        !paired.has(a.id) &&
        !paired.has(b.id),
    );
    paired.add(a.id);
    paired.add(b.id);
  }
  return { ...data, entries: ordered };
}

export function readBackup(db: SQLiteDatabase): BackupData {
  let result: BackupData | undefined;
  db.withTransactionSync(() => {
    result = {
      format: "singil",
      version: 1,
      savedAt: Date.now(),
      customers: db.getAllSync<Customer>(
        "SELECT id,name,phone FROM customers ORDER BY id",
      ),
      entries: db.getAllSync<Entry>(
        "SELECT id,customer,amount,note,created FROM entries ORDER BY id",
      ),
      reversals: db.getAllSync<Reversal>(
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
    db.execSync(
      "CREATE TRIGGER immutable_delete BEFORE DELETE ON entries BEGIN SELECT RAISE(ABORT,'Immutable entry'); END;",
    );
  });
}
