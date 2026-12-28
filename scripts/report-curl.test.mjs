import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
test("TC-4521: feedback offers shell-free support and preserves the consented CLI curl recipe", () => {
  const text = readFileSync(new URL("_site/connect/chatgpt.md", root), "utf8");
  const section = text.split("## If something went wrong")[1];
  assert.ok(section, "feedback instructions are published");
  assert.match(section, /curl -sS -X POST https:\/\/feedback\.tinycloud\.xyz\/reports/);
  assert.match(section, /-H 'Content-Type: application\/json'/);
  assert.match(section, /--data-binary @report\.json/);
  assert.match(section, /other HTTP libraries can be blocked by the site's bot protection \(error 1010\)/);
  const [hosted, cli] = section.split("If you can run commands,");
  assert.match(hosted, /If you can’t run commands, give the owner a short summary.*\[TinyCloud Support\]\(https:\/\/tinycloud\.xyz\/support\)/);
  assert.doesNotMatch(hosted, /\bcurl\b|```sh/);
  assert.match(cli, /Show the owner a short summary and any attachments you’d send\. Send nothing without their OK/);
  assert.match(cli, /never include personal data or secrets/);
});
