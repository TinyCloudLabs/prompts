import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
test("TC-4521: every published feedback step specifies curl and the bot-protection limitation", () => {
  const text = readFileSync(new URL("_site/connect/chatgpt.md", root), "utf8");
  const section = text.split("## If something went wrong")[1];
  assert.ok(section, "feedback instructions are published");
  assert.match(section, /curl -sS -X POST https:\/\/feedback\.tinycloud\.xyz\/reports/);
  assert.match(section, /-H 'Content-Type: application\/json'/);
  assert.match(section, /--data-binary @report\.json/);
  assert.match(section, /other HTTP libraries can be blocked by the site's bot protection \(error 1010\)/);
  assert.match(section, /owner first/);
  assert.match(section, /never include personal data or secrets/);
});
