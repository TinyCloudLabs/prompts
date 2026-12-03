import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

for (const file of ["SKILL.md", "QUICKSTART.md"]) {
  test(`tc-secrets ${file} states the one-hour default session window`, () => {
    const text = readFileSync(new URL(`../skills/tc-secrets/${file}`, import.meta.url), "utf8")
      .replace(/[*`]/g, "");
    assert.ok(
      /\bsession\b[^.!?\n]*\bone hour by default\b/i.test(text),
      "Secret-read guidance must state that the session lasts one hour by default, not the requested 30 days",
    );
  });
}
