import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { compatible } from "./install-cli.mjs";

const site = new URL("../_site/", import.meta.url);

for (const path of ["feed", "skills/feed.md", "skills/feed/creating-a-post.md"]) {
  const text = readFileSync(new URL(path, site), "utf8");

  test(`TC-4107: ${path} explains nonblocking publish warnings and replacement`, () => {
    assert.match(text, /warnings starting with "published, but " on stderr and in the JSON `warnings` list/);
    assert.match(text, /Some problems don't block publishing: the card goes out/);
    for (const field of ["payload.page.image", "payload.page.questions", "payload.priority", "payload.render", "payload.brief"]) {
      assert.ok(text.includes(`\`${field}\``), field);
    }
    assert.match(text, /Read and fix the warnings[\s\S]*new `cardId`[\s\S]*`--supersedes <old cardId>`/);
    assert.match(text, /withdraws the old card/);
  });

  test(`TC-4107: ${path} withdraws without discarding earlier answers`, () => {
    assert.match(text, /`tinycloud --profile 'feed-<TOKEN>' feed withdraw --agent '<TOKEN>' --card '<cardId>'`/);
    assert.match(text, /closed, expired revision[\s\S]*under Expired and stops asking/);
    assert.match(text, /If the owner answers an older copy of the card, that answer is accepted/);
    assert.match(text, /Withdrawing it again changes nothing/);
    assert.match(text, /Apart from a withdrawal, the only new revision/);
  });

  test(`${path} uses feed answered only on a CLI that has it`, (t) => {
    const [, check] = text.match(/```sh\n(if tinycloud feed answered --help[^\n]*)\n```/) ?? [];
    assert.ok(check, "the check for feed answered");
    const work = mkdtempSync(join(tmpdir(), "feed-answered-"));
    t.after(() => rmSync(work, { recursive: true, force: true }));
    const cli = join(work, "tinycloud");
    const run = (command) => spawnSync("sh", ["-c", command], { encoding: "utf8", env: { ...process.env, HOME: work, TC_HOME: work, PATH: `${work}:${process.env.PATH}` } });
    // The CLI this repository installs, whichever release that is.
    symlinkSync(fileURLToPath(new URL("../node_modules/.bin/tinycloud", import.meta.url)), cli);
    const has = /^ +answered /m.test(run("tinycloud feed --help").stdout);
    assert.equal(run(check).stdout, has ? "has feed answered\n" : "no feed answered: use feed withdraw\n");
    rmSync(cli);
    // CLI 1.29.7 has no such command: it prints the help of `feed` and exits 0. A CLI that has it names it.
    for (const [usage, line] of [["feed [options] [command]", "no feed answered: use feed withdraw\n"], ["feed answered [options]", "has feed answered\n"]]) {
      writeFileSync(cli, `#!/bin/sh\necho 'Usage: tinycloud ${usage}'\n`, { mode: 0o700 });
      assert.equal(run(check).stdout, line);
    }
  });

  test(`TC-2205: ${path} preserves editable choices and their answer text`, () => {
    const choice = text.split("\n").find((line) => line.startsWith("| `choices` |"));
    assert.ok(choice, "decision choices row");
    assert.match(choice, /`id`, `label` and optional `edit`/);
    assert.match(choice, /`prefill`, `maxLength`, `placeholder`/);
    assert.match(text, /`choiceId`, plus `text` for an edited choice/);
    assert.doesNotMatch(text, /A choice has only `id` and `label`/);
  });
}

test("CLI 1.14 floor: all formerly pinned 1.11–1.13 releases are older in the installer and every served gate", () => {
  const gates = [
    "onboarding.md",
    "courier",
    "skills/apps.md",
    "skills/secrets.md",
    "skills/publish.md",
    "skills/feed.md",
    "feed",
  ].flatMap((path) => [...readFileSync(new URL(path, site), "utf8").matchAll(/awk -F\. -v p=\S+ '[^']*'/g)].map(([command]) => ({ path, command })));
  assert.ok(gates.length >= 8, "all CLI selection gates, including both Courier gates");
  for (const version of ["1.11.0", "1.11.1", "1.12.0", "1.12.1", "1.13.0", "1.13.1"]) {
    assert.equal(compatible(version), false, version);
    for (const { path, command } of gates) {
      const result = spawnSync("sh", ["-c", `printf '%s\\n' "$1" | ${command}`, "sh", version], { encoding: "utf8" });
      assert.equal(result.status, 0, `${path}: ${version} must take the older-CLI branch`);
    }
  }
});
