import { test } from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { createRecovery, KEY } from "../src/application/security.ts";
import { cleanCode, CODE_LENGTH, makeCode, showCode } from "../src/domain/recovery.ts";

function setup() {
  const items = new Map();
  let now = 1_000_000;
  const broken = new Set();
  const storage = {
    available: async () => true,
    firstLaunchOfInstall: async () => false,
    read: async (key) => items.get(key) ?? null,
    async write(key, value) {
      if (broken.has(key)) throw new Error("disk full");
      items.set(key, value);
    },
    wipe: async (key) => void items.delete(key),
    randomBytes: async (count) => webcrypto.getRandomValues(new Uint8Array(count)),
  };
  // A second one stands for the app after a restart.
  const open = () => createRecovery(storage, () => now);
  return { items, broken, open, recovery: open(), later: (ms) => (now += ms) };
}

test("recovery codes avoid look-alikes and forgive how they are typed", () => {
  const every = Array.from({ length: 256 }, (_, i) => i);
  const counts = {};
  for (let i = 0; i < 256; i += CODE_LENGTH)
    for (const letter of makeCode(every.slice(i, i + CODE_LENGTH))) counts[letter] = (counts[letter] ?? 0) + 1;
  assert.equal(Object.keys(counts).length, 32);
  assert.ok(Object.values(counts).every((n) => n === 8), "every letter is equally likely");
  assert.doesNotMatch(Object.keys(counts).join(""), /[IO01]/);
  assert.throws(() => makeCode([1, 2, 3]));
  assert.equal(showCode("ABCDEFGH"), "ABCD-EFGH");
  assert.equal(cleanCode(" abcd - efgh "), "ABCDEFGH");
});

test("a code opens a new PIN once, and each PIN brings a new code", async () => {
  const { recovery, items } = setup();
  const first = await recovery.savePin("2580");
  assert.equal(first.resetAt, 0);
  assert.deepEqual(await recovery.checkCode(showCode(first.code).toLowerCase()), { ok: true });
  // Checking alone changes nothing.
  assert.equal(items.get(KEY.pin), "2580");

  const second = await recovery.savePin("1379", { reset: true });
  assert.notEqual(second.code, first.code);
  assert.equal(items.get(KEY.pin), "1379");
  assert.deepEqual(await recovery.state(), { exists: true, written: false, resetAt: 1_000_000, until: 0 });
  await recovery.confirmWritten();
  assert.equal((await recovery.state()).written, true);
  assert.equal((await recovery.checkCode(first.code)).ok, false);
  assert.equal((await recovery.checkCode(second.code)).ok, true);
  await assert.rejects(recovery.savePin("12a4"));
});

test("wrong codes wait longer and longer, also after a restart", async () => {
  const { recovery, open, later } = setup();
  const { code } = await recovery.savePin("2580");
  for (let i = 0; i < 4; i++) assert.deepEqual(await recovery.checkCode("WRONG"), { ok: false, wait: 0 });
  assert.deepEqual(await recovery.checkCode("WRONG"), { ok: false, wait: 30_000 });
  later(10_000);
  const restarted = open();
  assert.deepEqual(await restarted.checkCode(code), { ok: false, wait: 20_000 }, "even the right code waits");
  later(20_000);
  assert.deepEqual(await restarted.checkCode("WRONG"), { ok: false, wait: 60_000 });
  later(60_000);
  assert.deepEqual(await restarted.checkCode(code), { ok: true });
  assert.deepEqual(await restarted.checkCode("WRONG"), { ok: false, wait: 0 }, "a right code starts the count again");
});

test("two checks at once use one try each and never both pass a wrong code", async () => {
  const { recovery, items } = setup();
  await recovery.savePin("2580");
  await Promise.all([recovery.checkCode("WRONG"), recovery.checkCode("WRONG")]);
  assert.equal(items.get(KEY.codeFails), "1");
});

test("without a code nothing gets in, and a failed save keeps the old PIN and code", async () => {
  const { recovery, items, broken } = setup();
  assert.equal((await recovery.checkCode("")).ok, false);
  const { code } = await recovery.savePin("2580");
  for (const key of [KEY.pin, KEY.code]) {
    broken.add(key);
    await assert.rejects(recovery.savePin("1379", { reset: true }));
    broken.delete(key);
    assert.equal(items.get(KEY.pin), "2580");
    assert.deepEqual(await recovery.checkCode(code), { ok: true });
  }
});
