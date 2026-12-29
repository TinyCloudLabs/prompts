// Courier's CLI check accepts a directly read skill; onboarding can run without tinycloud-cli.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const work = mkdtempSync(join(realpathSync(tmpdir()), "tc-required-skills-"));
const sh = (text, heading) => text.split(heading)[1]?.match(/```sh\n([\s\S]*?)\n```/)?.[1];
const onboardingGuide = readFileSync(join(root, "setup/onboarding.md"), "utf8");
const courierGuide = readFileSync(join(root, "setup/courier.md"), "utf8");
let runs = 0;

const exec = (file, args, options) =>
  new Promise((done) => execFile(file, args, options, (error, stdout, stderr) => done({ code: error ? error.code : 0, stdout, stderr })));

function fresh() {
  const dir = join(work, `run-${++runs}`);
  const home = join(dir, "home");
  const cwd = join(dir, "cwd");
  mkdirSync(home, { recursive: true });
  mkdirSync(cwd);
  const tc = join(dir, "tinycloud");
  writeFileSync(tc, `#!/bin/sh
echo "$*" >> ${JSON.stringify(join(dir, "calls"))}
case "$*" in
  --version) echo 1.34.0 ;;
  "courier --help") printf '%s\\n' '  connect [--owner]' '  invite [channel-id]' '  join link --consent' ;;
  "onboard --timeout 1s") echo '{"onboarded": true}' ;;
esac
`, { mode: 0o700 });
  return { dir, home, cwd, tc, calls: join(dir, "calls") };
}

const callsOf = (run) => (existsSync(run.calls) ? readFileSync(run.calls, "utf8") : "");
const envFor = (run) => ({ PATH: process.env.PATH, HOME: run.home });
const onboardingBlock = sh(onboardingGuide, "**2. Run onboarding.**");
const courierBlock = sh(courierGuide, "## Check the CLI");

after(() => rmSync(work, { recursive: true, force: true }));

test("/onboarding runs with the selected CLI when the optional core skill is absent", async () => {
  const run = fresh();
  const result = await exec("sh", ["-c", onboardingBlock], { cwd: run.cwd, env: { ...envFor(run), TC_BIN: run.tc } });
  assert.equal(result.code, 0, result.stderr);
  assert.equal(callsOf(run), "onboard --timeout 1s\n");
  assert.equal(result.stdout, '{"onboarded": true}\nNEXT: onboarding is done; resume the access check or task guide that sent you here. Use the goal list only if no task guide was chosen. Afterward, if onboard printed a Next: line for future-session setup, follow https://agents.tinycloud.xyz/connect.md#when-setup-is-done.\n');
  assert.equal(result.stderr, "");
});

test("/courier's guarded block runs after the agent says it read the skill directly", async () => {
  const run = fresh();
  const result = await exec("sh", ["-c", `COURIER_SKILL=read\n${courierBlock}`], { cwd: run.cwd, env: { ...envFor(run), TC_BIN: run.tc } });
  assert.equal(result.code, 0, result.stderr);
  assert.equal(callsOf(run), "--version\ncourier --help\n");
});

