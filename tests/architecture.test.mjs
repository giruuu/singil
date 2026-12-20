import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";

const dependencies = {
  domain: ["domain"],
  application: ["domain", "application"],
  infrastructure: ["domain", "application", "infrastructure"],
  presentation: ["domain", "application", "presentation"],
};

for (const [layer, allowed] of Object.entries(dependencies)) {
  test(`${layer} imports respect architecture boundaries`, () => {
    const root = new URL(`../src/${layer}/`, import.meta.url);
    for (const path of readdirSync(root, { recursive: true })) {
      if (!/\.tsx?$/.test(path)) continue;
      const file = new URL(path, root);
      const source = readFileSync(file, "utf8");
      for (const { fileName } of ts.preProcessFile(source).importedFiles) {
        const message = `${layer}/${path} imports ${fileName}`;
        if (fileName.startsWith(".")) {
          const target = new URL(fileName, file);
          assert.ok(
            allowed.some((name) =>
              target.href.startsWith(new URL(`../${name}/`, root).href),
            ),
            message,
          );
        } else {
          assert.ok(
            ["presentation", "infrastructure"].includes(layer),
            message,
          );
        }
      }
    }
  });
}
