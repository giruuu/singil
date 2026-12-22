import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { schema } from "../src/infrastructure/schema.ts";
import { readBackup, restoreBackup } from "../src/infrastructure/backup.ts";
import { validateBackup } from "../src/domain/backup.ts";

import { createLedger } from "../src/application/ledger.ts";
import { sqliteStore } from "../src/infrastructure/sqlite.ts";

function fixture(t) {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  sql.exec(schema);
  sql.exec(`INSERT INTO customers VALUES(1,'O''Neil','0912'),(2,'Ana','');
    INSERT INTO entries VALUES(1,1,250,'',5),(2,1,-250,'Duplicate',4),(3,2,300,'',3);
    INSERT INTO reversals VALUES(1,2);`);
  const db = {
    getAllSync: (query, ...args) => sql.prepare(query).all(...args),
    getFirstSync: (query) => sql.prepare(query).get(),
    runSync: (query, ...args) => ({
      lastInsertRowId: sql.prepare(query).run(...args).lastInsertRowid,
    }),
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

test("scoped reads preserve posting order, reversal links and full ledger counts", (t) => {
  const { db } = fixture(t);
  const ledger = createLedger(sqliteStore(db), () => 1);
  for (let i = 0; i < 4; i++) ledger.post(2, 100, "Older clock");
  const all = ledger.entries();
  assert.equal(ledger.entryCount(), 7);
  assert.deepEqual(ledger.entries(1), all.filter((e) => e.customer === 1));
  assert.deepEqual(ledger.entries(99), []);
  assert.deepEqual(ledger.homeEntries(6), all.slice(0, 3));
  assert.deepEqual(ledger.homeEntries(4), [...all.slice(0, 3), ...all.slice(-2)]);
  assert.deepEqual(ledger.homeEntries(1), all);
});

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

test("a failed payment can be retried once to settle the exact remaining balance", (t) => {
  const { db, sql } = fixture(t);
  const ledger = createLedger(sqliteStore(db));
  const balance = () => ledger.customers().find((row) => row.id === 2).balance;
  ledger.post(2, -125, "");
  assert.equal(balance(), 175);
  const before = ledger.entries();
  assert.throws(() => ledger.post(2, -176, ""), /Invalid balance/);
  sql.exec("CREATE TRIGGER fail_write BEFORE INSERT ON entries BEGIN SELECT RAISE(ABORT,'disk full'); END");
  assert.throws(() => ledger.post(2, -175, ""), /disk full/);
  assert.deepEqual(ledger.entries(), before);
  assert.equal(balance(), 175);
  sql.exec("DROP TRIGGER fail_write");
  ledger.post(2, -175, "");
  assert.equal(balance(), 0);
  assert.throws(() => ledger.post(2, -175, ""), /Invalid balance/);
  assert.equal(ledger.entries().length, before.length + 1);
});

test("ledger service persists customer edits and rolls back duplicate reversals", (t) => {
  const { db } = fixture(t);
  const ledger = createLedger(sqliteStore(db), () => 42);
  assert.throws(() => ledger.create(" ", ""));
  const id = ledger.create(" Ben ", "");
  ledger.update(id, " Benito ", " 0912 ");
  const customer = () => ledger.customers().find((row) => row.id === id);
  assert.equal(customer().name, "Benito");
  assert.throws(() => ledger.post(id, 1.5, ""));
  ledger.post(id, 500, " rice ");
  ledger.post(id, -100, "");
  const payment = ledger
    .entries()
    .find((row) => row.customer === id && row.amount < 0);
  assert.equal(payment.created, 42);
  assert.equal(customer().balance, 400);
  ledger.reverse(payment, "Wrong customer");
  assert.throws(() => ledger.reverse(payment, "Duplicate"));
  assert.equal(customer().balance, 500);
});

test("hidden amounts are remembered on this device and survive a restore", (t) => {
  const { db, data } = fixture(t);
  const ledger = createLedger(sqliteStore(db));
  assert.equal(ledger.amountsHidden(), false);
  ledger.setAmountsHidden(true);
  ledger.setAmountsHidden(true);
  ledger.restore(data);
  assert.equal(createLedger(sqliteStore(db)).amountsHidden(), true);
  assert.equal("preferences" in ledger.backup(), false);
  ledger.setAmountsHidden(false);
  assert.equal(ledger.amountsHidden(), false);
});

test("the last backup is remembered, replaced by a restore and kept when a restore fails", (t) => {
  const { db, sql, data } = fixture(t);
  const ledger = createLedger(sqliteStore(db));
  const last = () => ({ ...ledger.lastBackup() });
  assert.equal(ledger.lastBackup(), undefined);
  ledger.recordBackup({ saved: 10, entries: 2 });
  ledger.recordBackup({ saved: 20, entries: 3 });
  assert.deepEqual(last(), { saved: 20, entries: 3 });
  sql.exec("CREATE TRIGGER fail BEFORE INSERT ON reversals BEGIN SELECT RAISE(ABORT,'forced'); END;");
  assert.throws(() => ledger.restore(data), /forced/);
  assert.deepEqual(last(), { saved: 20, entries: 3 });
  sql.exec("DROP TRIGGER fail");
  ledger.restore(data);
  assert.deepEqual(last(), { saved: data.savedAt, entries: 3 });
});
