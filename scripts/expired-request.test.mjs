import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

// The 1.6.3 expired-request message and the shared agent-side decline rule are checked against standard/blocks.md.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const guide = readFileSync(join(root, "setup/onboarding.md"), "utf8");
const errors = readFileSync(join(root, "standard/blocks.md"), "utf8").split(/^<!-- std:errors -->\n/m)[1].trim();
const row = (exit) => errors.split("\n").find((line) => line.startsWith(`| ${exit} |`));

test("onboarding caps exit 8 without a pending link at three tries and never logs out", () => {
  assert.ok(guide.includes("\n{{std:errors}}\n"), "the onboarding guide must carry the shared table");
  assert.match(row(8), /Exit 8 without it is not pending/);
  assert.match(row(8), /Without a link \(OpenKey is down or did not return a pending object\)/);
  assert.match(row(8), /at most 3 times in a row; then send the “can't” failed line and stop\./);
  assert.match(row(8), /This is a bounded retry, never pending/);
  assert.doesNotMatch(guide, /"\$TC" auth logout|auth logout`? \(|HTTP 400|approval-pending/, "no logout or private-file way out for an expired link");
});

test("exit 3 uses expiry time and the approved decline question, not an automatic resend", () => {
  assert.match(row(3), /APPROVAL_REQUEST_EXPIRED/);
  assert.match(row(3), /Before doing anything else, use `pending\.expiresAt` from the earlier exit-8 JSON and compare it with now/);
  assert.match(row(3), /Say it expired only if that timestamp has passed\. Otherwise, including when the timestamp is unknown, ask exactly “Did you decline that request\?” and wait\./);
  assert.match(row(3), /Create a new link only if the owner asks for one/);
  assert.match(row(3), /If a write may have run, verify the result before retrying or saying nothing was saved/);
});
