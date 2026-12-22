import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveScheme } from "../src/domain/appearance.ts";
import { outstanding, searchCustomers } from "../src/domain/customers.ts";
import { palettes } from "../src/presentation/palette.ts";

test("an explicit theme wins, otherwise the device decides", () => {
  assert.equal(resolveScheme("light", "dark"), "light");
  assert.equal(resolveScheme("dark", "light"), "dark");
  assert.equal(resolveScheme("system", "dark"), "dark");
  for (const none of ["light", "unspecified", null, undefined])
    assert.equal(resolveScheme("system", none), "light");
});

test("customer search matches names or digits and can require a balance", () => {
  const people = [
    { id: 1, name: "Ana", phone: "0917", balance: 500 },
    { id: 2, name: "Ben", phone: "", balance: 0 },
  ];
  const ids = (...args) => searchCustomers(people, ...args).map((p) => p.id);
  assert.deepEqual(ids(" AN "), [1]);
  assert.deepEqual(ids("917"), [1]);
  assert.deepEqual(ids(""), [1, 2]);
  assert.deepEqual(ids("ben", true), []);
  assert.deepEqual(outstanding(people), { total: 500, count: 1 });
});

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
for (const [scheme, c] of Object.entries(palettes))
  test(`${scheme} palette is readable`, () => {
    const text = [
      ...["ink", "muted", "green", "error", "dangerText"].flatMap((k) => [[k, "surface"], [k, "bg"]]),
      ["ink", "tint"], ["green", "tint"], ["error", "tint"], ["onPrimary", "primary"], ["onPrimary", "danger"],
      ["onLime", "lime"], ["onWarm", "warm"], ["onSelected", "selected"], ["green", "highlight"],
      ["noticeText", "notice"], ["ink", "notice"], ["heroText", "heroFlat"],
    ];
    for (const [a, b] of text)
      assert.ok(contrast(c[a], c[b]) >= 4.5, `${a} on ${b}: ${contrast(c[a], c[b]).toFixed(2)}`);
    for (const stop of c.hero)
      assert.ok(contrast(c.heroText, stop) >= 4.5, `heroText on ${stop}`);
    for (const [a, b] of [["control", "surface"], ["control", "bg"], ["focus", "bg"]])
      assert.ok(contrast(c[a], c[b]) >= 3, `${a} on ${b}: ${contrast(c[a], c[b]).toFixed(2)}`);
  });
