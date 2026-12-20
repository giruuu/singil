import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { cents, peso } from "../src/domain/money.ts";
import { schema } from "../src/infrastructure/schema.ts";

test("customer, history and remaining balance survive closing and reopening SQLite", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "singil-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "ledger.db");
  const db = new DatabaseSync(path);
  try {
    db.exec(schema);
    db.exec(`
      INSERT INTO customers VALUES (1, 'Ana', '09123456789');
      INSERT INTO entries VALUES (1, 1, 1205, 'Rice', 100), (2, 1, -500, 'Payment', 200);
    `);
  } finally {
    db.close();
  }

  const reopened = new DatabaseSync(path);
  try {
    reopened.exec(schema);
    assert.deepEqual(
      reopened
        .prepare("SELECT name, phone, balance FROM balances WHERE id=1")
        .get(),
      { __proto__: null, name: "Ana", phone: "09123456789", balance: 705 },
    );
    const history = reopened.prepare(
      "SELECT amount, note, created FROM entries WHERE customer=1 ORDER BY id",
    );
    assert.deepEqual(
      history.all().map((row) => ({ ...row })),
      [
        { amount: 1205, note: "Rice", created: 100 },
        { amount: -500, note: "Payment", created: 200 },
      ],
    );
  } finally {
    reopened.close();
  }
});

test("centavo precision and inclusive balance limits", (t) => {
  const max = 99_999_999_999;
  assert.equal(cents("0.01"), 1);
  assert.equal(cents("0.001"), 0);
  assert.equal(cents("999999999.99"), max);
  assert.equal(peso(max), "₱999,999,999.99");
  assert.equal(cents("1000000000.00"), 0);

  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(schema);
  db.exec("INSERT INTO customers VALUES (1, 'Ana', '')");
  const add = db.prepare(
    "INSERT INTO entries(customer, amount, note, created) VALUES (1, ?, '', 1)",
  );
  const balance = () =>
    db.prepare("SELECT balance FROM balances WHERE id=1").get().balance;
  add.run(max - 1);
  add.run(1);
  assert.equal(balance(), max);
  assert.throws(() => add.run(1), /Invalid balance/);
  assert.equal(balance(), max);
  add.run(-max);
  assert.equal(balance(), 0);
  assert.throws(() => add.run(-1), /Invalid balance/);
  assert.equal(balance(), 0);
  assert.equal(
    db.prepare("SELECT count(*) AS total FROM entries").get().total,
    3,
  );
});
