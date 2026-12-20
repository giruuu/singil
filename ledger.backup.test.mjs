import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { schema } from "./ledger.ts";
import { readBackup, restoreBackup, validateBackup } from "./backup.ts";

function fixture(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec(schema);
  sql.exec(`INSERT INTO customers VALUES(1,'O''Neil','0912'),(2,'Ana','');
    INSERT INTO entries VALUES(1,1,250,'',5),(2,1,-250,'Duplicate',4),(3,2,300,'',3);
    INSERT INTO reversals VALUES(1,2);`);
  const db = {
    getAllSync: (query) => sql.prepare(query).all(),
    runSync: (query, ...args) => sql.prepare(query).run(...args),
    execSync: (query) => sql.exec(query),
    withTransactionSync(fn) {
      sql.exec("BEGIN");
      try {
        fn();
        sql.exec("COMMIT");
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
  };
  return { db, sql, data: JSON.parse(JSON.stringify(readBackup(db))) };
}

test("JSON round trip restores IDs, reasons and posting order, retaining entry protections", (t) => {
  const { db, sql, data } = fixture(t);
  sql.exec("INSERT INTO customers VALUES(9,'Later','')");
  restoreBackup(db, { ...data, entries: [...data.entries].reverse() });
  const restored = JSON.parse(JSON.stringify(readBackup(db)));
  assert.deepEqual({ ...restored, savedAt: data.savedAt }, data);
  assert.throws(() => sql.exec("DELETE FROM entries"), /Immutable/);
  assert.throws(() => sql.exec("UPDATE entries SET note='x'"), /Immutable/);
  assert.throws(
    () => sql.exec("INSERT INTO entries VALUES(4,1,-1,'',1)"),
    /Invalid balance/,
  );
});

test("failure inserting reversal rolls back data and trigger DDL", (t) => {
  const { db, sql, data } = fixture(t);
  sql.exec(
    "CREATE TRIGGER fail BEFORE INSERT ON reversals BEGIN SELECT RAISE(ABORT,'forced'); END;",
  );
  const changed = structuredClone(data);
  changed.customers[0].name = "Changed";
  assert.throws(() => restoreBackup(db, changed), /forced/);
  assert.deepEqual(
    { ...JSON.parse(JSON.stringify(readBackup(db))), savedAt: data.savedAt },
    data,
  );
  assert.throws(() => sql.exec("DELETE FROM entries"), /Immutable/);
});

test("preview rejects malformed records, invalid balances and broken reversal links", (t) => {
  const { data } = fixture(t);
  for (const mutate of [
    (d) => (d.version = 2),
    (d) => (d.extra = 1),
    (d) => (d.customers = null),
    (d) => (d.customers[0].phone = 123),
    (d) => (d.customers[0].name = "  "),
    (d) => d.customers.push({ ...d.customers[1], name: "ANA", id: 3 }),
    (d) => d.entries.push(d.entries[0]),
    (d) => (d.entries[0].created = Infinity),
    (d) => (d.entries[2].customer = 5),
    (d) => (d.entries[2].amount = 1.5),
    (d) => (d.entries[2].amount = 100000000000),
    (d) => (d.entries[2].amount = 0),
    (d) => (d.entries[0].amount = -250),
    (d) => (d.entries[1].note = " "),
    (d) => (d.entries[1].amount = -200),
    (d) => (d.reversals[0].original = 7),
    (d) => d.reversals.push(d.reversals[0]),
    (d) => {
      d.entries[2].amount = 250;
      d.entries[2].customer = 1;
      d.reversals.push({ original: 2, reversal: 3 });
      d.entries[2].note = "chain";
    },
    (d) => {
      d.entries[1].customer = 2;
      d.entries.unshift({
        id: 4,
        customer: 2,
        amount: 250,
        note: "",
        created: 2,
      });
      d.entries[1].id = 5;
      d.entries[2].id = 6;
      d.reversals = [{ original: 5, reversal: 6 }];
    },
  ]) {
    const bad = structuredClone(data);
    mutate(bad);
    assert.throws(
      () => validateBackup(bad),
      /Invalid Singil backup/,
      String(mutate),
    );
  }
});
