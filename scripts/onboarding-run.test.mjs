import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(root, "node_modules/.bin/tinycloud");
const guide = readFileSync(join(root, "setup/onboarding.md"), "utf8");
const standards = readFileSync(join(root, "standard/blocks.md"), "utf8");
const quickstart = standards.split("<!-- std:cli-quickstart -->")[1]?.split("<!-- std:connect-feedback -->")[0];
const shell = quickstart?.match(/```sh\n([\s\S]*?)\n```/)?.[1];
const once = (text, needle) => assert.equal(text.split(needle).length - 1, 1, `exactly once: ${needle}`);

test("/onboarding is a reference to the named one-page quickstarts, not another entry flow", () => {
  assert.match(guide, /https:\/\/agents\.tinycloud\.xyz\/connect\.md/);
  assert.match(guide, /https:\/\/agents\.tinycloud\.xyz\/connect\/cli\.md/);
  assert.doesNotMatch(guide, /including running its installer|\bNEXT:/);
  assert.match(guide, /runs `onboard --timeout 1s`/);
  assert.match(guide, /stderr `Next:` line is the authority/);
});

test("the canonical quickstart runs one bounded onboarding call after one selected-path version call", () => {
  assert.ok(shell);
  assert.equal(shell.match(/"\$TC" --version/g)?.length, 1);
  assert.equal(shell.match(/"\$TC" onboard --timeout 1s/g)?.length, 1);
  assert.doesNotMatch(shell, /&\s*$|\bnohup\b|\bwhile\b|\buntil\b|\bNEXT:/m);
  assert.equal(shell.split("\n").at(-1), 'exit "$RC"');
});

test("the released CLI supports the quickstart's version and bounded timeout contract", () => {
  const version = spawnSync(CLI, ["--version"], { encoding: "utf8" });
  assert.equal(version.status, 0, version.stderr);
  assert.equal(version.stdout.trim(), "1.6.6");
  const help = spawnSync(CLI, ["onboard", "--help"], { encoding: "utf8" });
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /--timeout <duration>/);
});

test("the approved owner-facing onboarding lines remain exact", () => {
  for (const line of [
    "There's no code to send back: tell your agent when you've approved.",
    "Open this link and approve, then tell me.",
    "TinyCloud is set up.",
  ]) once(guide, line);
  once(guide, "I'll set up TinyCloud so I can act for you. OpenKey (openkey.so) is TinyCloud's sign-in service, where you approve my access.");
});
