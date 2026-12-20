import { test } from "node:test";
import assert from "node:assert/strict";
import { cooldownFor, samePin, weakPin } from "../src/domain/pin.ts";

test("PIN rules reject simple sequences and cap the retry delay", () => {
  for (const pin of ["1111", "2345", "9876"]) assert.ok(weakPin(pin));
  assert.equal(weakPin("2468"), false);
  assert.ok(samePin("2468", "2468"));
  assert.equal(samePin("2468", "2469"), false);
  assert.deepEqual([4, 5, 6, 20].map(cooldownFor), [0, 30000, 60000, 900000]);
});
