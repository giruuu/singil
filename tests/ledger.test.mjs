import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { cents, peso } from "../src/domain/money.ts";
import { schema } from "../src/infrastructure/schema.ts";
test("exact centavos and invalid inputs", () => {
  assert.equal(cents("12.3"), 1230);
  assert.equal(peso(cents("1234.05")), "₱1,234.05");
  assert.equal(cents("1,250.50"), 125050);
  assert.equal(cents("999,999,999.99"), 99999999999);
  for (const s of ["-1", "1e2", "1.234", "", "0", "1,2", "12,50", "1,2500", ",250", "1,250.505", "1,000,000,000"])
    assert.equal(cents(s), 0);
});
test("separate accounts, partial payment, overpayment and settlement", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  db.exec(schema);
  db.exec("INSERT INTO customers VALUES(1,'Ana',''),(2,'Ben','')");
  const add = db.prepare(
    "INSERT INTO entries(customer,amount,note,created) VALUES(?,?,'',1)",
  );
  const balance = (id) =>
    db.prepare("SELECT balance FROM balances WHERE id=?").get(id).balance;
  add.run(1, 10005);
  add.run(1, -5000);
  assert.equal(balance(1), 5005);
  assert.equal(balance(2), 0);
  for (const n of [-5006, 0, 99999999999]) assert.throws(() => add.run(1, n));
  assert.throws(() => add.run(3, 5));
  add.run(1, -5005);
  assert.equal(balance(1), 0);
});
test("posted entries cannot be rewritten", () => {
  assert.equal(peso(-5), "-₱0.05");
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  db.exec(
    "INSERT INTO customers VALUES(1,'Ana',''); INSERT INTO entries VALUES(1,1,100,'',1)",
  );
  for (const sql of [
    "DELETE FROM entries",
    "UPDATE entries SET amount=-99",
    "INSERT OR REPLACE INTO entries VALUES(1,1,1,'',2)",
  ])
    assert.throws(() => db.exec(sql), /Immutable/);
  db.close();
});
import { daily } from "../src/domain/activity.ts";
test("daily totals separate payments and credit at local midnight", () => {
  const now = new Date(2026, 11, 20, 12);
  const rows = [
    [-1, 700],
    [0, -500],
    [1, 1250],
    [23, -50],
    [24, 300],
  ].map(([hour, amount]) => ({
    amount,
    created: new Date(2026, 11, 20, hour).getTime(),
  }));
  assert.deepEqual(daily(rows, now), { bayad: 550, utang: 1250 });
});
import { activityQuery } from "../src/infrastructure/schema.ts";
test("void links require a reason, matching customer, exact opposite and unique original", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  db.exec(
    "INSERT INTO customers VALUES(1,'Ana',''),(2,'Ben',''); INSERT INTO entries VALUES(1,1,100,'',1),(2,1,-50,'',2),(3,2,50,'wrong person',3),(4,1,51,'incorrect',4),(5,1,50,'duplicate',5),(6,1,-50,'test',6)",
  );
  const link = db.prepare("INSERT INTO reversals VALUES(?,?)");
  for (const n of [3, 4]) assert.throws(() => link.run(2, n));
  link.run(2, 5);
  assert.throws(() => link.run(2, 5));
  assert.throws(() => link.run(5, 6));
  const rows = db.prepare(activityQuery).all();
  assert.equal(rows.find((r) => r.id === 2).reversal, 5);
  assert.equal(rows.find((r) => r.id === 5).original, 2);
  assert.deepEqual(daily(rows, new Date(1)), { bayad: 50, utang: 201 });
  db.close();
});
test("upgrade preserves old balances, profile edits and void rollback", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  db.exec(
    "DROP TABLE reversals; INSERT INTO customers VALUES(1,'Test',''); INSERT INTO entries VALUES(1,1,500,'',1),(2,1,-200,'',2)",
  );
  db.exec(schema);
  db.exec("UPDATE customers SET name='Renamed' WHERE id=1");
  const post = (id, amount, reason) => {
    db.exec("BEGIN");
    try {
      const row = db
        .prepare(
          "INSERT INTO entries(customer,amount,note,created) VALUES(1,?,?,3)",
        )
        .run(amount, reason);
      db.prepare("INSERT INTO reversals VALUES (?,?)").run(
        id,
        row.lastInsertRowid,
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  assert.throws(() => post(1, -500, "would overdraw"));
  assert.throws(() => post(2, 200, " "));
  post(2, 200, "duplicate");
  assert.throws(() => post(2, 200, "duplicate again"));
  const rows = db.prepare(activityQuery).all();
  assert.equal(rows.length, 3);
  assert.equal(rows[0].name, "Renamed");
  assert.equal(db.prepare("SELECT balance FROM balances").get().balance, 500);
  assert.deepEqual(daily(rows, new Date(1)), { bayad: 0, utang: 500 });
  db.close();
});
import { needsTutorial, finishTutorial } from "../src/infrastructure/schema.ts";
test("tutorial appears only for an empty ledger until skipped or finished", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  const show = () => !!db.prepare(needsTutorial).get();
  assert.equal(show(), true);
  db.exec("INSERT INTO customers VALUES(1,'Existing','')");
  assert.equal(show(), false);
  db.exec("DELETE FROM customers");
  db.exec(finishTutorial);
  db.exec(schema);
  db.exec(finishTutorial);
  assert.equal(show(), false);
  assert.equal(db.prepare("SELECT count(*) AS n FROM entries").get().n, 0);
  db.close();
});
import { byDay } from "../src/domain/activity.ts";
test("history groups neighbouring entries by local day without reordering them", () => {
  const at = (day, hour) => new Date(2026, 11, day, hour).getTime();
  const rows = [at(20, 23), at(20, 0), at(19, 23), at(20, 1)].map((created, id) => ({ id, created }));
  assert.deepEqual(
    byDay(rows).map((d) => [new Date(d.day).getDate(), d.data.map((e) => e.id)]),
    [[20, [0, 1]], [19, [2]], [20, [3]]],
  );
  assert.deepEqual(byDay([]), []);
});
import { backupDue } from "../src/domain/backup.ts";
test("backup reminders start at five entries, then weekly only with new entries", () => {
  const day = 86400000, now = 100 * day;
  assert.equal(backupDue(4, undefined, now), false);
  assert.equal(backupDue(5, undefined, now), true);
  const last = { saved: now - 7 * day, entries: 5 };
  assert.equal(backupDue(5, last, now), false);
  assert.equal(backupDue(6, last, now), true);
  assert.equal(backupDue(6, last, now - 1), false);
  // A backup dated far ahead by a wrong clock must not silence reminders.
  assert.equal(backupDue(6, { saved: now + 30 * day, entries: 5 }, now), true);
});
