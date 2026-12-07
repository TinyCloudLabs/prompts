import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const site = new URL("../_site/", import.meta.url);
const served = (path) => readFileSync(new URL(path, site), "utf8");
const rows = (text) => text.split("\n").filter((line) => /^\| \d+ \|/.test(line)).map((line) => line.split(" | "));

const CONNECT_PAGES = ["claude-code", "cli", "codex", "gemini-cli", "opencode", "grok-bot"];

test("CLI 1.15: a declined approval is exit 5 APPROVAL_REQUEST_DECLINED in the shared exit table, and exit 3 stays for Courier and expiry", () => {
  for (const path of ["onboarding.md", "skills/secrets/SKILL.md", "skills/publish/SKILL.md", "skills/apps/SKILL.md"]) {
    const table = rows(served(path));
    const declined = table.find((row) => row[0] === "| 5");
    assert.ok(declined, `${path}: exit 5 row`);
    assert.match(declined[1], /^`APPROVAL_REQUEST_DECLINED`: the owner declined, and nothing was shared\./);
    assert.match(declined[2], /From `onboard`, `auth login` and `auth request --grant`, the CLI reports a decline as this exit 5 rather than exit 3: don't create a new link for it\./);
    assert.match(declined[2], /never send a CID/);
    const expired = table.find((row) => row[0] === "| 3");
    assert.ok(expired, `${path}: exit 3 row`);
    assert.match(expired[2], /Did you decline/);
  }
});

for (const [path, row] of [["skills/publish/SKILL.md", "APPROVAL_REQUEST_DECLINED` | 5"], ["skills/secrets/SKILL.md", "APPROVAL_REQUEST_DECLINED` (exit 5)"]]) {
  test(`CLI 1.15: ${path} names the declined sign-in and sends no new link`, () => {
    const text = served(path);
    assert.ok(text.includes(row), `${path}: error table row`);
    assert.match(text, /`LOGIN_FAILED APPROVAL_REQUEST_DECLINED` \(exit 5\) → the owner declined and nothing was shared\. Don't send a new link\./);
  });
}

test("CLI 1.15: onboarding renews for up to 90 days, not 30, on every owner-facing line", () => {
  const pages = ["onboarding.md", ...CONNECT_PAGES.map((name) => `connect/${name}.md`)];
  for (const path of pages) {
    const text = served(path);
    assert.match(text, /7 days, renewing up to 90 if ticked/, path);
    assert.doesNotMatch(text, /renewing up to 30/, path);
  }
  const onboarding = served("onboarding.md");
  assert.match(onboarding, /The onboarding approval lasts 7 days, renewing up to 90 if ticked\./);
  assert.match(served("skills/cli/SKILL.md"), /The grant lasts 7 days, renewing for up to 90 days unless the owner approves without renewal\./);
  assert.match(served("skills/cli/SKILL.md"), /every lifetime renews for up to 90 days unless the owner approves without renewal/);
  assert.doesNotMatch(served("skills/cli/SKILL.md"), /no renewal at 30 days/);
  assert.match(served("apps"), /Onboarding lasts 7 days and renews for up to 90 days unless the owner turned renewal off\. New app grants last up to 30 days; the first sign-in of an app's profile also asks to renew for up to 90 days from approval\./);
});

test("CLI 1.15: the capped client pages stay under 2500 bytes", () => {
  for (const name of CONNECT_PAGES) assert.ok(Buffer.byteLength(served(`connect/${name}.md`)) <= 2500, name);
});

test("CLI 1.15: tc-secrets long-running sign-ins renew for 30 days, because 1.15 refuses a longer --renew beside secrets", () => {
  const skill = served("skills/secrets/SKILL.md");
  assert.ok(skill.includes("LIFE='--expiry 7d --renew 30d'"));
  assert.doesNotMatch(skill, /--renew 90d/);
  assert.doesNotMatch(skill, /renew(?:s)? (?:7 days at a time )?for up to 90 days/);
  assert.match(skill, /renew for up to 30 days, the most OpenKey allows beside secrets \(the CLI refuses a longer `--renew` with `INVALID_RENEW`, exit 2\)/);
  assert.match(skill, /renews 7 days at a time for up to 30 days/);
  assert.match(skill, /\| `INVALID_RENEW` \(exit 2\) \|/);
  assert.match(served("skills/secrets/QUICKSTART.md"), /asks for 7 days that renew for up to 30 days/);
});

test("CLI 1.15: the share-publishing sign-in says it also asks to renew for up to 90 days, with the box ticked", () => {
  for (const path of ["share", "publish"]) {
    const text = served(path);
    assert.match(text, /up to 30 days\. It also asks OpenKey to renew it for up to 90 days from approval; the renewal box starts ticked, and you can untick it\./, path);
  }
  assert.match(served("skills/publish/SKILL.md"), /up to 30 days; the sign-in also asks OpenKey to renew it for up to 90 days from approval \(the renewal box starts ticked\)/);
  assert.match(served("skills/publish/QUICKSTART.md"), /asks OpenKey to renew it for up to 90 days from approval \(the renewal box starts ticked\)/);
});

test("CLI 1.15: the guides name no lease on `auth request --grant`, which asks none unless --renew is named", () => {
  for (const path of readdirSync(new URL("skills/feed/", site)).filter((name) => name.endsWith(".md")).map((name) => `skills/feed/${name}`)) {
    assert.doesNotMatch(served(path), /--renew|share renew/, path);
  }
});
