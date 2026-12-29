import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { CLI_VERSION } from "./install-cli.mjs";

// Every block that selects the CLI and prints its version stops before any other
// TinyCloud call when the selection is older than the pin: CLI_OLDER for a CLI the
// agent installed, TC_OLDER for an operator's TC_BIN (process or agent.env).
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const helper = join(root, "scripts/agent-env.mjs");
const work = mkdtempSync(join(realpathSync(tmpdir()), "tc-cli-pin-"));
after(() => rmSync(work, { recursive: true, force: true }));
let runs = 0;

const section = (file, heading) => {
  const text = readFileSync(join(root, file), "utf8").split(heading)[1];
  assert.ok(text, `${file}: missing ${heading}`);
  const match = text.match(/```sh\n([\s\S]*?)\n```/);
  assert.ok(match, `${file}: missing the shell block after ${heading}`);
  return match[1];
};

const OLDER = "1.5.1";
const PASSING = [CLI_VERSION, "1.34.1", "2.0.0"];
const MINIMUM = "1.29.0";
const tcOlder = (bin, minimum) => `TC_OLDER ${OLDER} ${bin} is older than the ${minimum ? "required" : "pinned"} ${minimum ?? CLI_VERSION}; keeping this operator-selected CLI`;

// `stops`: an operator's older TC_BIN also stops the block (owner notice); otherwise the block continues to its feature probes.
const blocks = [
  { name: "tc-apps SKILL.md §1", file: "skills/tc-apps/SKILL.md", heading: "## 1. Read the paths and the time", minimum: MINIMUM, stops: true },
  { name: "tc-secrets SKILL.md §1", file: "skills/tc-secrets/SKILL.md", heading: "## 1. Check the CLI", stops: false, probes: "secrets get --help\nauth login --help\nsecrets wait --help\nsecrets request --help\n", ok: "CLI_OK" },
  { name: "tc-publish SKILL.md §1", file: "skills/tc-publish/SKILL.md", heading: "## 1. Check the CLI", stops: false, probes: "onboard --help\nauth login --help\n", ok: "CLI_OK" },
  { name: "tinycloud-feed SKILL.md §1", file: "skills/tinycloud-feed/SKILL.md", heading: "## 1. Check the CLI", minimum: MINIMUM, stops: true },
  { name: "/feed §1", file: "skills/tinycloud-feed/creating-a-post.md", heading: "## 1. Check the CLI", minimum: MINIMUM, stops: true },
  { name: "/onboarding selection", file: "setup/onboarding.md", heading: "**1. The CLI.**", stops: true, onboarding: true },
];

// A home with a stand-in CLI that records each call. `where`:
// private: the agent's own install, found by the resolver; saved-private: agent.env names that private install;
// process-private: a process TC_BIN names that private install (as /cli's PowerShell flow exports it);
// process: an operator TC_BIN in the environment; saved: an operator TC_BIN in agent.env.
// `failVersion`: true makes --version exit 1 with no output; a string makes it print that line, then exit 1.
function fresh(block, where, version, failVersion = false) {
  const dir = join(work, `run-${++runs}`);
  const home = join(dir, "home");
  const cwd = join(dir, "cwd");
  mkdirSync(cwd, { recursive: true });
  const operator = where === "process" || where === "saved";
  const bin = operator ? join(home, "opt/tinycloud-cli/bin/tinycloud") : join(home, ".local/share/tinycloud/cli/node_modules/.bin/tinycloud");
  mkdirSync(dirname(bin), { recursive: true });
  const calls = join(dir, "calls");
  writeFileSync(bin, `#!/bin/sh
echo "$*" >> ${JSON.stringify(calls)}
case "$*" in
  --version) ${failVersion === true ? "exit 1" : failVersion ? `echo ${JSON.stringify(failVersion)}; exit 1` : `echo ${version}`} ;;
  "secrets get --help") echo '  --raw' ;;
  "auth login --help") echo '  --owner --expiry' ;;
  "secrets wait --help") echo '  --timeout' ;;
  "secrets request --help") echo '  --requester' ;;
  "enable share --help") echo '  --replace-session' ;;
  "onboard --help") echo --timeout ;;
  onboard) echo '{"onboarded": true}' ;;
esac
`, { mode: 0o700 });
  // Keep the optional core skill present for this CLI-selection matrix; onboarding does not require it.
  mkdirSync(join(home, ".agents/skills/tinycloud-cli"), { recursive: true });
  writeFileSync(join(home, ".agents/skills/tinycloud-cli/SKILL.md"), "skill");
  const env = { PATH: process.env.PATH, HOME: home };
  if (where === "process" || where === "process-private") env.TC_BIN = bin;
  if (where === "saved" || where === "saved-private") {
    const config = join(home, ".config/tinycloud");
    mkdirSync(config, { recursive: true, mode: 0o700 });
    writeFileSync(join(config, "agent-env.mjs"), readFileSync(helper), { mode: 0o600 });
    const saved = spawnSync(process.execPath, [join(config, "agent-env.mjs"), "set", "TC_BIN", bin], { env, encoding: "utf8" });
    assert.equal(saved.status, 0, saved.stderr);
  }
  if (block.onboarding) {
    const config = join(home, ".config/tinycloud");
    mkdirSync(config, { recursive: true, mode: 0o700 });
    writeFileSync(join(config, "agent-env.mjs"), readFileSync(helper), { mode: 0o600 });
  }
  const script = section(block.file, block.heading);
  const result = spawnSync("sh", ["-c", script], { cwd, env, encoding: "utf8" });
  let ran = "";
  try { ran = readFileSync(calls, "utf8"); } catch {}
  return { bin, cwd, result, calls: ran };
}

for (const block of blocks) {
  test(`${block.name}: an agent-installed CLI older than the pin prints CLI_OLDER and makes no further CLI call`, () => {
    for (const where of ["private", "saved-private", "process-private"]) {
      const { result, calls } = fresh(block, where, OLDER);
      assert.notEqual(result.status, 0, `${where}: ${result.stdout}`);
      assert.equal(calls, "--version\n", where);
      assert.doesNotMatch(result.stdout + result.stderr, /TC_OLDER|CLI_OK|STALE/, where);
      const message = block.onboarding ? result.stderr : result.stdout.trimEnd().split("\n").at(-1);
      assert.match(message, new RegExp(`^CLI_OLDER ${OLDER.replaceAll(".", "\\.")} \\S+: `), where);
    }
  });

  test(`${block.name}: its minimum and newer releases pass`, () => {
    for (const version of block.minimum ? [block.minimum, "1.30.0", ...PASSING] : PASSING) {
      for (const where of ["private", "process"]) {
        const { bin, result, calls } = fresh(block, where, version);
        assert.equal(result.status, 0, `${version} ${where}: ${result.stdout}${result.stderr}`);
        assert.doesNotMatch(result.stdout + result.stderr, /CLI_OLDER|TC_OLDER/, `${version} ${where}`);
        assert.ok(calls.startsWith("--version\n"), `${version} ${where}: ${calls}`);
        if (block.onboarding) assert.equal(calls, "--version\nonboard --help\n");
        else if (block.probes) {
          assert.equal(calls, `--version\n${block.probes}`, `${version} ${where}`);
          assert.match(result.stdout, new RegExp(`^${block.ok}\\n${version.replaceAll(".", "\\.")}$`, "m"));
        } else {
          assert.equal(calls, "--version\n", `${version} ${where}`);
          assert.ok(result.stdout.includes(`${bin}\n`), `${version} ${where}`);
          assert.equal(result.stdout.trimEnd().split("\n").at(-1), version, `${version} ${where}`);
        }
      }
    }
  });

  test(`${block.name}: an operator TC_BIN older than the pin prints TC_OLDER and ${block.stops ? "stops" : "continues to the feature probes"}`, () => {
    for (const where of ["process", "saved"]) {
      const { bin, result, calls } = fresh(block, where, OLDER);
      assert.doesNotMatch(result.stdout + result.stderr, /CLI_OLDER/, where);
      if (block.stops) {
        assert.notEqual(result.status, 0, where);
        assert.equal(calls, "--version\n", where);
        if (block.onboarding) assert.equal(result.stderr, `${tcOlder(bin, block.minimum)}\n`, where);
        else assert.equal(result.stdout.trimEnd().split("\n").at(-1), tcOlder(bin, block.minimum), where);
      } else {
        assert.equal(result.status, 0, `${where}: ${result.stderr}`);
        assert.equal(calls, `--version\n${block.probes}`, where);
        assert.match(result.stdout, new RegExp(`^${tcOlder(bin, block.minimum).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n${block.ok}\\n${OLDER.replaceAll(".", "\\.")}$`, "m"), where);
      }
    }
  });
  test(`${block.name}: an operator TC_BIN that doesn't run for --version prints TC_NOT_FOUND`, () => {
    for (const where of ["process", "saved"]) {
      const { bin, result, calls } = fresh(block, where, CLI_VERSION, true);
      assert.notEqual(result.status, 0, where);
      assert.equal(calls, "--version\n", where);
      assert.match(result.stdout + result.stderr, new RegExp(`TC_NOT_FOUND: ${bin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} doesn't run; follow https://agents\\.tinycloud\\.xyz/connect for this client or set TC_BIN`), where);
      assert.doesNotMatch(result.stdout + result.stderr, /TC_OLDER|CLI_OLDER|CLI_OK|STALE/, where);
    }
  });
  test(`${block.name}: a CLI whose --version exits non-zero with output prints TC_NOT_FOUND, not an older CLI`, () => {
    for (const where of ["process", "saved", "private"]) {
      const { bin, result, calls } = fresh(block, where, CLI_VERSION, "Error: Cannot find module 'commander'");
      assert.notEqual(result.status, 0, where);
      assert.equal(calls, "--version\n", where);
      assert.match(result.stdout + result.stderr, new RegExp(`TC_NOT_FOUND: ${bin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} doesn't run; follow https://agents\\.tinycloud\\.xyz/connect for this client or set TC_BIN`), where);
      assert.doesNotMatch(result.stdout + result.stderr, /TC_OLDER|CLI_OLDER|CLI_OK|STALE/, where);
    }
  });
}


test("every gate's comparison: older below the pin, equal or newer passes, a prerelease of the pin is older", () => {
  const cases = { "1.5.1": true, "1.4.99": true, "0.9.0": true, "1.5.2": true, "1.5.9": true, "1.6.0": true, "1.6.0-beta.1": true, "1.6.2-beta.2": true, "1.6.2-rc.0": true, "1.6.2": true, "1.6.3-beta.2": true, "1.6.3-rc.0": true, "1.6.3": true, "1.6.4-beta.2": true, "1.6.5-beta.2": true, "1.6.6-beta.2": true, "": true, "1.6.4": true, "1.6.5": true, "1.6.6": true, "1.6.10": true, "1.7.0": true, "1.7.0-beta.1": true, "1.8.0": true, "1.9.0-beta.21": true, "1.9.0": true, "1.16.0": true, "1.16.1": true, "1.17.0": true, "1.20.0": true, "1.24.0": true, "1.25.2": true, "1.28.0": true, "1.29.0-beta.0": true, "1.29.0": "minimum", "1.30.0": "minimum", "1.31.0": "minimum", "1.32.0": "minimum", "1.33.0": "minimum", "1.34.0-rc.0": "minimum", "1.34.0": false, "1.34.1": false, "2.0.0": false, "1.6.2+build.7": true };
  for (const block of blocks) {
    const compare = section(block.file, block.heading).match(/awk -F\. -v p=\S+ '[^']*'/)?.[0];
    assert.ok(compare, `${block.name}: no comparison`);
    for (const [version, older] of Object.entries(cases)) {
      const result = spawnSync("sh", ["-c", `printf '%s\\n' "$1" | ${compare}`, "sh", version], { encoding: "utf8" });
      assert.equal(result.status === 0, older === "minimum" ? !block.minimum : older, `${block.name}: ${JSON.stringify(version)}`);
    }
  }
});

// A2 (production QA): a private 1.5.1 from the old installer (`.bin/tc` and `.bin/tinycloud`), with
// `~/.local/bin/tinycloud` linked to `.bin/tc` and on PATH, and no agent.env. `linked-process` and
// `linked-saved` select that link as TC_BIN; `path-outside` has only an older CLI on PATH, outside the
// private install, which install-cli.mjs never reuses (it installs the private pin instead).
function shaped(block, shape) {
  const dir = join(work, `run-${++runs}`);
  const home = join(dir, "home");
  const cwd = join(dir, "cwd");
  mkdirSync(cwd, { recursive: true });
  const calls = join(dir, "calls");
  const stub = `#!/bin/sh\necho "$*" >> ${JSON.stringify(calls)}\ncase "$*" in --version) echo ${OLDER} ;; esac\n`;
  const pkg = shape === "path-outside" ? join(home, "global/lib/node_modules/@tinycloud/cli") : join(home, ".local/share/tinycloud/cli/node_modules/@tinycloud/cli");
  mkdirSync(pkg, { recursive: true });
  writeFileSync(join(pkg, "package.json"), JSON.stringify({ name: "@tinycloud/cli", version: OLDER }));
  writeFileSync(join(pkg, "cli.js"), stub, { mode: 0o700 });
  const bins = shape === "path-outside" ? join(home, "global/bin") : join(home, ".local/share/tinycloud/cli/node_modules/.bin");
  mkdirSync(bins, { recursive: true });
  for (const name of ["tc", "tinycloud"]) symlinkSync(join(pkg, "cli.js"), join(bins, name));
  const local = join(home, ".local/bin");
  mkdirSync(local, { recursive: true });
  const link = join(local, "tinycloud");
  if (shape !== "path-outside") symlinkSync(join(bins, "tc"), link);
  mkdirSync(join(home, ".agents/skills/tinycloud-cli"), { recursive: true });
  writeFileSync(join(home, ".agents/skills/tinycloud-cli/SKILL.md"), "skill");
  const onPath = shape === "path-outside" ? join(bins, "tinycloud") : link;
  const env = { PATH: `${shape === "path-outside" ? bins : local}:${process.env.PATH}`, HOME: home };
  if (shape === "linked-process") env.TC_BIN = link;
  if (shape === "linked-saved") {
    const config = join(home, ".config/tinycloud");
    mkdirSync(config, { recursive: true, mode: 0o700 });
    writeFileSync(join(config, "agent-env.mjs"), readFileSync(helper), { mode: 0o600 });
    const saved = spawnSync(process.execPath, [join(config, "agent-env.mjs"), "set", "TC_BIN", link], { env, encoding: "utf8" });
    assert.equal(saved.status, 0, saved.stderr);
  }
  // The skills prefer the private `.bin/tinycloud` over PATH; /onboarding runs the path /cli or the agent found.
  const selected = shape === "clarissa" ? join(bins, "tinycloud")
    : shape === "path-outside" ? onPath : link;
  if (block.onboarding && shape === "path-outside") {
    const launchers = join(home, "launchers");
    mkdirSync(launchers);
    writeFileSync(join(launchers, "npx"), `#!/bin/sh\nprintf '%s\\n' '${onPath}'\n`, { mode: 0o700 });
    env.PATH = `${launchers}:${env.PATH}`;
  }
  const script = section(block.file, block.heading);
  const result = spawnSync("sh", ["-c", script], { cwd, env, encoding: "utf8" });
  let ran = "";
  try { ran = readFileSync(calls, "utf8"); } catch {}
  return { selected, result, calls: ran };
}

for (const block of blocks) {
  test(`${block.name}: in A2's home, a CLI linked from ~/.local/bin or found on PATH is the agent's own: CLI_OLDER`, () => {
    for (const shape of ["clarissa", "linked-process", "linked-saved", "path-outside"]) {
      const { result, calls } = shaped(block, shape);
      assert.notEqual(result.status, 0, `${shape}: ${result.stdout}`);
      assert.equal(calls, "--version\n", shape);
      assert.doesNotMatch(result.stdout + result.stderr, /TC_OLDER/, shape);
      const message = block.onboarding ? result.stderr : result.stdout.trimEnd().split("\n").at(-1);
      assert.match(message, new RegExp(`^CLI_OLDER ${OLDER.replaceAll(".", "\\.")} \\S+: `), shape);
    }
  });
}

// The rule an agent reads first distinguishes operator-selected CLIs and stops on CLI_OLDER without upgrade instructions.
const STOP = "stop and tell the owner what it printed.";
const NO_UPGRADE = "Never run `tinycloud upgrade` or a global npm install of the TinyCloud CLI. A newer CLI is never downgraded.";
const SKILL_STEP = "set `COURIER_SKILL=read`";
const surfaces = [
  { files: ["skills/tc-apps/SKILL.md", "_site/skills/apps/SKILL.md", "_site/skills/apps.md"], blk: "§1", minimum: MINIMUM, stops: true },
  { files: ["skills/tc-secrets/SKILL.md", "_site/skills/secrets/SKILL.md", "_site/skills/secrets.md"], blk: "§1", stops: false },
  { files: ["skills/tc-publish/SKILL.md", "_site/skills/publish/SKILL.md", "_site/skills/publish.md"], blk: "§1", stops: false },
  { files: ["skills/tinycloud-feed/SKILL.md", "_site/skills/feed/SKILL.md", "_site/skills/feed.md"], blk: "the check", minimum: MINIMUM, stops: true },
  { files: ["skills/tinycloud-feed/creating-a-post.md", "_site/skills/feed/creating-a-post.md", "_site/feed"], blk: "the check", minimum: MINIMUM, stops: true },
  { files: ["setup/onboarding.md", "_site/onboarding.md"], blk: "selection", stops: true },
];
const RULE = "**CLI rule (";
test("every CLI rule says to run the block first, that only TC_OLDER means operator-selected, and that CLI_OLDER stops without upgrade instructions", () => {
  for (const { files, blk, stops, minimum } of surfaces) {
    for (const file of files) {
      const text = readFileSync(join(root, file), "utf8");
      const rules = text.split("\n").filter((line) => line.startsWith(RULE));
      assert.equal(rules.length, 1, file);
      const [rule] = rules;
      if (blk === "selection") {
        assert.match(rule, /only the selection block checks/);
        assert.match(rule, /Only `TC_OLDER` means an operator-selected older CLI/);
        assert.ok(rule.includes(`tell the owner in one line that it is older than the required \`${CLI_VERSION}\`, and stop.`));
        assert.ok(rule.includes(NO_UPGRADE), file);
        continue;
      }
      assert.match(rule, /before any other (TinyCloud )?command|run step 2's block as written/, file);
      assert.ok(rule.includes(`Only a \`TC_OLDER\` line from ${blk} means`), file);
      assert.ok(rule.includes(stops ? `tell the owner in one line that it is older than the required \`${minimum ?? CLI_VERSION}\`, and stop.` : `keep it, tell the operator once that \`${CLI_VERSION}\` is required, and continue with what ${blk} reports.`), file);
      assert.ok(rule.includes(NO_UPGRADE), file);
      assert.match(rule, /[Dd]on't judge who installed the CLI yourself/, file);
      assert.doesNotMatch(text, /operator-selected CLI is kept|older CLI the operator selected is kept/, file);
    }
  }
});

// No CLI rule retains install or upgrade directions; no guide or skill names `sudo`.
const REMOVED_INSTALL_SENTENCES = [
  "second beta CLI",
  "Don't install the CLI globally, with `sudo`, or by piping a download into a shell",
  "Any other older CLI is yours",
  "Ask the owner first in one line",
  "the guide's installer (/cli) handles upgrades",
  "/cli installs and upgrades",
  " or /cli means",
];
test("every CLI rule omits install and upgrade directions and sudo, as written and as served", () => {
  for (const { files } of surfaces) {
    for (const file of files) {
      const [rule] = readFileSync(join(root, file), "utf8").split("\n").filter((line) => line.startsWith(RULE));
      assert.doesNotMatch(rule, /sudo/i, file);
      for (const removed of REMOVED_INSTALL_SENTENCES) assert.ok(!rule.includes(removed), file);
    }
  }
  for (const file of served()) {
    const rules = readFileSync(join(root, file), "utf8").split("\n").filter((line) => line.startsWith(RULE));
    for (const rule of rules) {
      for (const removed of REMOVED_INSTALL_SENTENCES) assert.ok(!rule.includes(removed), file);
    }
  }
});

test("every CLI_OLDER note says to stop and tell the owner, as written and as served", () => {
  for (const { files } of surfaces) {
    for (const file of files) {
      // The prose that tells the agent what to do with a CLI_OLDER line (not the rule, not the block).
      const notes = readFileSync(join(root, file), "utf8").split("\n").filter((line) => line.includes("CLI_OLDER <version> <path>") && !line.startsWith("**CLI rule"));
      if (file === "setup/tc-apps.md" || file === "_site/apps") { assert.equal(notes.length, 0, file); continue; }
      assert.equal(notes.length, 1, file);
    }
  }
});

test("the required Courier skill's SKILL_MISSING note points to the directly read skill, as written and as served", () => {
  for (const file of ["setup/courier.md", "_site/courier"]) {
    const notes = readFileSync(join(root, file), "utf8").split("\n").filter((l) => /^(- \*\*)?`SKILL_MISSING/.test(l));
    assert.equal(notes.length, 1, file);
    assert.ok(notes[0].includes(SKILL_STEP), file);
  }
});

// Every Markdown guide and skill, as written and as served (including llms-full.txt).
const served = () => ["setup", "skills", "_site"].flatMap((dir) =>
  readdirSync(join(root, dir), { recursive: true }).map((f) => join(dir, f))
    .filter((f) => /\.(md|txt)$|^_site\/[^/.]+$/.test(f) && statSync(join(root, f)).isFile()));

test("no guide or skill keeps the CLI or skill steps from the owner, or suggests `tinycloud upgrade` or a global TinyCloud CLI install", () => {
  const files = served();
  assert.ok(files.includes("_site/cli") && files.includes("_site/llms-full.txt") && files.includes("skills/tc-apps/SKILL.md"));
  for (const file of files) {
    const text = readFileSync(join(root, file), "utf8");
    assert.doesNotMatch(text, /never ask the owner about the CLI|for you only|don't tell the owner(?! to send it)/i, file);
    for (const before of text.split("tinycloud upgrade").slice(0, -1)) assert.match(before, /Never run `$/, file);
    assert.doesNotMatch(text, /npm (install|i)\b[^\n]*(--global|\s-g\b)[^\n]*@tinycloud\/cli|npm (install|i)\b[^\n]*@tinycloud\/cli[^\n]*(--global|\s-g\b)/, file);
  }
});
