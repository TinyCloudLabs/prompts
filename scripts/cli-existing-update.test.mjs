import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
test("TC-4524: existing-agent update changes the executable, preserves profile state and returns to the caller without onboarding", () => {
  const text = readFileSync(new URL("_site/cli", root), "utf8");
  const section = text.split("## Existing agents: update without onboarding")[1]?.split("## ")[0];
  assert.ok(section, "existing-agent route precedes new setup");
  const script = section.match(/```sh\n([\s\S]*?)\n```/)?.[1];
  assert.ok(script, "update command");
  const home = mkdtempSync(join(realpathSync(tmpdir()), "tc-existing-update-"));
  try {
    const bin = join(home, "bin");
    const state = join(home, ".tinycloud/profiles/retained");
    const helper = join(home, ".config/tinycloud/agent-env.mjs");
    mkdirSync(bin); mkdirSync(state, { recursive: true }); mkdirSync(join(home, ".config/tinycloud"), { recursive: true, mode: 0o700 });
    cpSync(new URL("scripts/agent-env.mjs", root), helper);
    const profile = '{"name":"retained","host":"https://example.invalid","did":"did:example:retained"}\n';
    writeFileSync(join(state, "profile.json"), profile);
    const cli = join(bin, "pinned-cli");
    writeFileSync(cli, '#!/bin/sh\n[ "$1 $2" = "profile list" ] || exit 99\nprintf \'[{"name":"retained"}]\\n\'\n', { mode: 0o700 });
    writeFileSync(join(bin, "npx"), `#!/bin/sh\nprintf '%s\\n' '${cli}'\n`, { mode: 0o700 });
    const old = join(home, ".local/share/tinycloud/cli/node_modules/.bin/tinycloud");
    mkdirSync(join(old, ".."), { recursive: true });
    writeFileSync(old, '#!/bin/sh\n[ "$1" = "--version" ] || exit 99\necho 1.6.6\n', { mode: 0o700 });
    for (const route of ["feed", "skills/feed.md"]) {
      const feed = readFileSync(new URL(`_site/${route}`, root), "utf8");
      const rule = feed.split("\n").find((line) => line.startsWith("**CLI rule"));
      assert.match(rule, /CLI_OLDER[^\n]*https:\/\/agents\.tinycloud\.xyz\/cli#existing-agents-update-without-onboarding/);
      const gate = feed.split("## 1. Check the CLI")[1].match(/```sh\n([\s\S]*?)\n```/)[1];
      const stopped = spawnSync("sh", ["-c", gate], { encoding: "utf8", env: { HOME: home, PATH: process.env.PATH, TC_BIN: old } });
      assert.equal(stopped.status, 1);
      assert.match(stopped.stdout, /CLI_OLDER[^\n]*https:\/\/agents\.tinycloud\.xyz\/cli#existing-agents-update-without-onboarding/);
    }
    const saved = spawnSync(process.execPath, [helper, "set", "TC_BIN", old], { encoding: "utf8", env: { HOME: home, PATH: process.env.PATH } });
    assert.equal(saved.status, 0, saved.stderr);
    const onboarding = readFileSync(new URL("_site/onboarding.md", root), "utf8");
    const rule = onboarding.split("\n").find((line) => line.startsWith("**CLI rule"));
    assert.match(rule, /CLI_OLDER[^\n]*https:\/\/agents\.tinycloud\.xyz\/cli#existing-agents-update-without-onboarding/);
    const selection = onboarding.split("**1. The CLI.**")[1].match(/```sh\n([\s\S]*?)\n```/)[1];
    const stopped = spawnSync("sh", ["-c", selection], { encoding: "utf8", env: { HOME: home, PATH: process.env.PATH } });
    assert.equal(stopped.status, 1);
    assert.match(stopped.stderr, /CLI_OLDER[^\n]*https:\/\/agents\.tinycloud\.xyz\/cli#existing-agents-update-without-onboarding/);
    const result = spawnSync("sh", ["-c", script], { encoding: "utf8", env: { HOME: home, PATH: `${bin}:${process.env.PATH}`, TC_BIN: join(home, ".local/share/tinycloud/cli/node_modules/.bin/tinycloud") } });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /retained/);
    assert.equal(readFileSync(join(state, "profile.json"), "utf8"), profile);
    const selected = spawnSync(process.execPath, [helper, "get", "TC_BIN"], { encoding: "utf8", env: { HOME: home, PATH: process.env.PATH } });
    assert.equal(selected.stdout.trim(), cli);
    assert.doesNotMatch(script, /\bonboard\b|\binit\b|\bupgrade\b|--global/);
  } finally { rmSync(home, { recursive: true, force: true }); }
});
