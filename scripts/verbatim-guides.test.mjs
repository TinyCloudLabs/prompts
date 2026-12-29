import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";

// TC-3249: exercise the served instructions, not template markers or substituted commands.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// Other suites rebuild the workspace's _site concurrently. Own the build we read.
const work = realpathSync(mkdtempSync("/var/tmp/tc-3249-site-"));
const repo = join(work, "repo");
before(() => {
  cpSync(root, repo, { recursive: true, filter: (src) => src === root || dirname(src) !== root || ![".git", "_site", "node_modules"].includes(basename(src)) });
  symlinkSync(join(root, "node_modules"), join(repo, "node_modules"));
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(CF_PAGES.*|SITE_URL)$/.test(key)));
  const built = spawnSync(process.execPath, [join(repo, "scripts/build-site.mjs")], { env, encoding: "utf8" });
  assert.equal(built.status, 0, built.stderr);
});
after(() => rmSync(work, { recursive: true, force: true }));
const served = (path) => readFileSync(join(repo, "_site", path), "utf8");
const clients = ["claude-code", "codex", "opencode", "gemini-cli", "grok-bot", "cursor", "openclaw", "hermes", "cli"];
const pages = ["connect.md", "cli", "onboarding.md", ...clients.map((client) => `connect/${client}.md`)];
const blocks = (text) => [...text.matchAll(/```sh\n([\s\S]*?)\n```/g)].map((match) => match[1]);
const fixture = (fn) => {
  const home = realpathSync(mkdtempSync("/var/tmp/tc-3249-"));
  try {
    const config = join(home, ".config/tinycloud");
    mkdirSync(config, { recursive: true, mode: 0o700 });
    cpSync(join(root, "scripts/agent-env.mjs"), join(config, "agent-env.mjs"));
    const cli = join(home, "selected CLI");
    const log = join(home, "calls");
    writeFileSync(cli, `#!/bin/sh\nprintf '%s\\n' "$*" >> '${log}'\ncase "$*" in\n--version) echo 1.34.0 ;;\n'onboard --help') echo --timeout ;;\n'onboard --timeout 1s') echo '{"onboarded":true}' ;;\n*) exit 2 ;;\nesac\n`, { mode: 0o700 });
    const run = (script, extra = {}) => spawnSync("sh", ["-c", script], {
      env: { HOME: home, PATH: process.env.PATH, ...extra }, encoding: "utf8", timeout: 10000,
    });
    fn({ home, cli, run, calls: () => readFileSync(log, "utf8").trim().split("\n") });
  } finally { rmSync(home, { recursive: true, force: true }); }
};

test("served onboarding blocks need no executable substitution across shell calls", () => {
  const text = served("onboarding.md");
  assert.doesNotMatch(text, /<TC_BIN>|Copy the path after|Wherever it says/);
  fixture(({ cli, run, calls }) => {
    const [select, onboard] = blocks(text.split("## CLI\n")[1]);
    const selected = run(select, { TC_BIN: cli });
    assert.equal(selected.status, 0, selected.stderr);
    const result = run(onboard);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /onboarded/);
    assert.equal(calls().filter((call) => call === "--version").length, 1, "only selection checks the version");
  });
});

test("every CLI client quickstart runs verbatim and links the shared exit table", () => {
  assert.match(served("onboarding.md"), /^## Exit codes and owner lines$/m);
  assert.match(served("onboarding.html"), /id="exit-codes-and-owner-lines"/);
  for (const client of clients) {
    const text = served(`connect/${client}.md`);
    assert.doesNotMatch(text, /Wherever it says|<TC_BIN>/, client);
    assert.match(text, /https:\/\/agents\.tinycloud\.xyz\/onboarding(?:\.md)?#exit-codes-and-owner-lines/, client);
    assert.ok(blocks(text).some((block) => block.includes('"$TC" onboard --timeout 1s')), client);
    fixture(({ cli, run }) => {
      for (const block of blocks(text).filter((block) => block.includes('"$TC"'))) {
        const result = run(block, { TC_BIN: cli });
        assert.equal(result.status, 0, `${client}: ${result.stderr}`);
      }
    });
  }
});

test("bundled CLI instructions delegate version checks to selection and reuse saved TC_BIN", () => {
  for (const file of ["skills/cli/SKILL.md", "skills/cli/REFERENCE.md"]) {
    const text = served(file);
    assert.doesNotMatch(text, /tinycloud --version|not available on PATH/, file);
    assert.match(text, /selection block/, file);
    assert.match(text, /TC_BIN/, file);
  }
});

test("entry pages use the same raw fetch convention for HTML and Markdown paths", () => {
  for (const file of pages) {
    const text = served(file);
    for (const match of text.matchAll(/curl -fsSL[^`\n]*/g)) {
      if (!/agents\.tinycloud\.xyz\/(?:connect|cli|onboarding)/.test(match[0])) continue;
      assert.ok(match[0].includes("-H 'Accept: text/markdown'"), `${file}: ${match[0]}`);
    }
  }
});

test("a block NEXT line replaces CLI Next lines; without one CLI Next lines apply", () => {
  const rule = "A block's `NEXT:` lines replace the CLI's `Next:` lines; without block `NEXT:` lines, follow the CLI's `Next:` lines in order.";
  for (const file of ["cli", "onboarding.md", "skills/cli/SKILL.md", ...clients.map((client) => `connect/${client}.md`)]) {
    assert.ok(served(file).includes(rule), file);
  }
});

test("bundled onboarding uses the one-second foreground wait and owner-message resume", () => {
  for (const file of ["skills/cli/SKILL.md", "skills/cli/REFERENCE.md"]) {
    const text = served(file);
    assert.doesNotMatch(text, /onboard[^\n`]*--timeout 60s|Use `60s` where a command/);
    assert.match(text, /--timeout 1s/, file);
    assert.match(text, /end your turn/i, file);
    assert.match(text, /owner next writes/, file);
  }
});

test("hosted MCP connection states its read-only duration and that the renewal box starts ticked", () => {
  for (const path of ["onboarding.md", "connect/claude.md", "llms-full.txt"]) {
    const mcp = served(path).split("\n## Approve access, then finish the request\n")[1]?.split("\n## ")[0] ?? "";
    assert.match(mcp, /read-only, for 30 days\. It also asks OpenKey to renew it for up to 90 days from approval; the renewal box starts ticked, and the owner can untick it\./, `${path}: 30-day read-only access, renewing for up to 90 days unless the owner unticks it`);
  }
});
