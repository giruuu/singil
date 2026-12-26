import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { maskedPhone, plural, signed } from "../src/presentation/format.ts";
import { dateTime } from "../src/presentation/dates.ts";
import { place } from "../src/presentation/showcasePlace.ts";

test("screens take sizes, corners and colors from the shared styles", () => {
  const root = new URL("../src/presentation/", import.meta.url);
  const rules = [/fontSize: \d/, /borderRadius: \d/, /["']#[0-9a-f]{3,8}["']/i, /fontWeight: "[89]00"/, /shadow(Color|Offset)/];
  for (const file of readdirSync(root)) {
    if (["palette.ts", "styles.ts"].includes(file)) continue;
    const lines = readFileSync(new URL(file, root), "utf8").split("\n");
    lines.forEach((line, i) => {
      for (const rule of rules) assert.doesNotMatch(line, rule, `${file}:${i + 1}`);
    });
  }
});

test("the app and its icon files share one logo", () => {
  const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const shapes = read("src/presentation/Logo.tsx").match(/"M[^"]+Z"/g).map((s) => s.slice(1, -1));
  assert.equal(shapes.length, 4);
  const icon = read("design/logo.svg");
  for (const shape of shapes) assert.ok(icon.includes(shape), shape);
});

test("amounts, counts, phones and dates read the same everywhere", () => {
  assert.equal(signed(10050), "+₱100.50");
  assert.equal(signed(-4000), "−₱40.00");
  assert.equal(signed(-4000, true), "−••••");
  assert.equal(plural(1, "entry", "entries"), "1 entry");
  assert.equal(plural(0, "customer"), "0 customers");
  assert.equal(maskedPhone("0917 123 4567"), "•••• 4567");
  assert.equal(maskedPhone("123"), "");
  const time = new Date(2026, 11, 23, 9, 15).getTime();
  assert.match(dateTime(time), /^Dec 23, 2026, 9:15\sAM$/);
  assert.match(dateTime(time, new Date(2026, 11, 24)), /^Dec 23, 9:15\sAM$/);
  assert.match(dateTime(time, new Date(2027, 0, 1)), /^Dec 23, 2026, /);
});

test("the tour tooltip goes where there is room and never leaves the screen", () => {
  const screen = { width: 360, height: 640 };
  const none = { top: 0, bottom: 0, left: 0, right: 0 };
  const tip = { width: 0, height: 160 };
  const spot = (x, y, width, height) => ({ x, y, width, height });

  const below = place(spot(20, 80, 320, 120), tip, screen, none);
  assert.deepEqual([below.y, below.arrow.up], [220, true]);
  const above = place(spot(280, 580, 60, 50), tip, screen, none);
  assert.deepEqual([above.y, above.arrow.up], [400, false]);
  assert.ok(above.arrow.x <= above.width - 28);
  const beside = place(spot(20, 60, 300, 260), tip, { width: 844, height: 390 }, none);
  assert.ok(beside.x >= 340 && !beside.arrow);
  const nowhere = place(spot(0, 0, 360, 640), tip, screen, { ...none, bottom: 34 });
  assert.equal(nowhere.y, 640 - 34 - 16 - 160);

  assert.deepEqual([below.fits, above.fits, beside.fits, nowhere.fits], [true, true, true, false]);
});
