import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, test } from "node:test";
import { CLI_VERSION } from "./install-cli.mjs";

// tc-secrets §3b-§3d, run as written against a stand-in CLI that prints CLI 1.16.0's approval banner (the link on its
// own line, after "Approve this request in OpenKey (open the complete link):"): no code is read, the sign-in runs in the
// background with its output in files, and only a sealed openkey.so/a/ link is accepted.
const base = mkdtempSync(join("/var/tmp", "tc-secrets-signin."));
after(() => rmSync(base, { recursive: true, force: true }));

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const skill = readFileSync(join(root, "skills/tc-secrets/SKILL.md"), "utf8");
const block = (step) => {
  const from = skill.indexOf(`**${step}.`);
  assert.ok(from > 0, step);
  return skill.slice(from).match(/```sh\n([\s\S]*?)\n```/)[1].replace("NAMES='<SECRET_NAME …>'", "NAMES='ELEVENLABS_API_KEY'");
};
const OWNER = "did:pkh:eip155:1:0xd559CCd9EB87c530A9a349262669386dE93cf412";
const LINK = "https://openkey.so/a/ylu6utlcgitpzqibo2frkckghz#v=4&k=Abc-9_x&c=Def-0_y";
const BANNER = "Approve this request in OpenKey (open the complete link):";

let count = 0;
const fresh = () => {
  const home = join(base, `h${++count}`);
  const state = join(home, "state");
  mkdirSync(state, { recursive: true });
  // Prints the banner, waits until the test "approves", then prints the CLI's success JSON.
  const cli = join(home, "tinycloud");
  writeFileSync(cli, `#!/bin/sh
printf '%s\\n' "$*" > "$HOME/args"
[ -t 0 ] && echo tty > "$HOME/stdin" || cat > "$HOME/stdin"
echo "${BANNER}" >&2
echo "${LINK}" >&2
echo >&2
i=0; while [ ! -e "$HOME/approved" ] && [ $i -lt 300 ]; do sleep 0.1; i=$((i + 1)); done
echo '{"authenticated":true,"profile":"api-keys","scoped":true,"declined":[],"expiresAt":"2026-12-01T00:00:00.000Z"}'
`, { mode: 0o755 });
  const env = { PATH: process.env.PATH, HOME: home, TC_BIN: cli, TC_OWNER_DID: OWNER, TC_SECRETS_STATE: state, TC_SECRETS_REQUEST: state };
  return { home, state, env };
};
const runBlock = (text, env, shell = "bash") => spawnSync(shell, ["-c", text], { encoding: "utf8", env, timeout: 20000 });
const sh = (step, env, shell = "bash") => runBlock(block(step), env, shell).stdout.trim();
const section = (heading) => skill.slice(skill.indexOf(heading)).match(/```sh\n([\s\S]*?)\n```/)[1];

test("§1 probes an older operator CLI but does not prepare a request without named approval support", () => {
  const w = fresh();
  writeFileSync(w.env.TC_BIN, `#!/bin/sh
case "$*" in
  --version) echo 1.8.0 ;;
  "secrets get --help") echo --raw ;;
  "auth login --help") echo '--owner --manifest <file>' ;;
  "secrets wait --help") echo --timeout ;;
  "secrets request --help") echo --requester ;;
  *) touch "$HOME/unexpected-call"; exit 1 ;;
esac
`, { mode: 0o755 });
  const result = runBlock(section("## 1. Check"), w.env);
  assert.ok(result.stdout.includes(` is older than the pinned ${CLI_VERSION}; keeping this operator-selected CLI`));
  assert.match(result.stdout, /^CLI_OK$/m);
  assert.match(result.stdout, /^NARROW_APPROVAL_UNAVAILABLE$/m);
  assert.doesNotMatch(result.stdout, /REQUEST_STATE|https:\/\//);
  assert.ok(!existsSync(join(w.home, "unexpected-call")));
});

test("each §1 request has its own profile store; §2 never consults the old profile", () => {
  const w = fresh();
  writeFileSync(w.env.TC_BIN, `#!/bin/sh
if [ "$1" = --version ]; then echo ${CLI_VERSION}
elif [ "$3" = context ]; then printf '%s' "$TC_HOME" > "$HOME/checked-home"; exit 1
else echo --raw --owner '--manifest <file>' --no-renew --timeout --requester --dry-run; fi
`, { mode: 0o755 });
  const both = Array.from({ length: 2 }, () => {
    const result = runBlock(section("## 1. Check"), w.env);
    const request = result.stdout.match(/^REQUEST_STATE (.+)$/m)?.[1];
    assert.ok(request, result.stdout);
    return request;
  });
  assert.notEqual(both[0], both[1]);
  const check = runBlock(section("## 2. Check").replace("'<SECRET_NAME …>'", "API_KEY").replace("'<0 or 90s>'", "0"), {
    ...w.env, TC_HOME: join(w.home, "old-wide-store"), TC_SECRETS_REQUEST: both[0],
  });
  assert.equal(check.stdout.trim(), "NO_ACCESS API_KEY PROFILE_NOT_FOUND");
  assert.equal(readFileSync(join(w.home, "checked-home"), "utf8"), join(both[0], "cli"));
});
test("lifecycle commands use the request store and profile from a fresh shell", () => {
  const w = fresh();
  writeFileSync(w.env.TC_BIN, '#!/bin/sh\nprintf "%s\\n" "$TC_HOME" "$*"\n', { mode: 0o755 });
  const lifecycle = skill.split("## 6. Lifecycle\n")[1].split("\n## Message")[0];
  for (const args of ["context --json", "status --json", "auth logout"]) {
    const [command] = Array.from(lifecycle.matchAll(/`([^`]+)`/g), ([, code]) => code).filter(code => code.endsWith(args));
    assert.ok(command, args);
    for (const [configured, profile] of [[{}, "api-keys"], [{ TC_SECRETS_PROFILE: "agent-keys" }, "agent-keys"]]) {
      const result = runBlock(command, { ...w.env, TC_HOME: join(w.home, "old-wide-store"), ...configured }, "sh");
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stdout.trim(), `${join(w.state, "cli")}\n--profile ${profile} ${args}`);
    }
  }
});

const rc = (w) => (existsSync(join(w.state, "login.rc")) ? readFileSync(join(w.state, "login.rc"), "utf8").trim() : "");
const until = async (check) => {
  for (let i = 0; i < 100; i++) {
    if (check()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail("timed out");
};

test("§3b writes and checks the manifest before any sign-in", () => {
  const w = fresh();
  assert.equal(sh("3b", w.env), "REQUEST_OK ELEVENLABS_API_KEY");
  const manifest = JSON.parse(readFileSync(join(w.state, "manifest.json"), "utf8"));
  assert.equal(manifest.space, "secrets");
  assert.deepEqual(manifest.permissions.map((p) => [p.service, p.path, p.actions]), [
    ["tinycloud.kv", "vault/secrets/ELEVENLABS_API_KEY", ["get"]],
    ["tinycloud.encryption", `urn:tinycloud:encryption:${OWNER}:default/secrets/elevenlabs_api_key`, ["decrypt"]],
    ["tinycloud.capabilities", "", ["read"]],
  ]);
  assert.match(sh("3b", { ...w.env, TC_OWNER_DID: "0xd559" }), /^BAD_INPUT /);
  assert.ok(!existsSync(join(w.home, "args")), "§3b never starts the CLI");
});

test("§3c refuses a checked manifest with a master-key grant added before sign-in", () => {
  const network = `urn:tinycloud:encryption:${OWNER}:default`;
  for (const [path, action] of [[network, "decrypt"], [network, "tinycloud.encryption/decrypt"], [network.replace(OWNER, OWNER.toLowerCase()), "decrypt"]]) {
    const w = fresh();
    assert.equal(sh("3b", w.env), "REQUEST_OK ELEVENLABS_API_KEY");
    const file = join(w.state, "manifest.json");
    const manifest = JSON.parse(readFileSync(file, "utf8"));
    manifest.permissions.push({ service: "tinycloud.encryption", path, actions: [action], skipPrefix: true });
    writeFileSync(file, JSON.stringify(manifest));
    assert.match(sh("3c", w.env), /^REQUEST_MISMATCH /);
    assert.ok(!existsSync(join(w.home, "args")), "the CLI never ran");
  }
});

test("§3d won't relay a link from an older sign-in without a checked manifest", async () => {
  const w = fresh();
  assert.equal(sh("3b", w.env), "REQUEST_OK ELEVENLABS_API_KEY");
  assert.equal(sh("3c", w.env), "LOGIN_STARTED");
  try {
    rmSync(join(w.state, "login.manifest"), { force: true });
    assert.match(sh("3c", w.env), /^REQUEST_MISMATCH /);
    let result;
    await until(() => (result = sh("3d", w.env)) !== "STARTING");
    assert.match(result, /^REQUEST_MISMATCH /);
    assert.ok(!existsSync(join(w.state, "approve.url")));
  } finally {
    writeFileSync(join(w.home, "approved"), "");
    await until(() => rc(w) === "0");
  }
});

for (const shell of ["bash", "sh"]) test(`§3c detaches the sign-in and returns at once, without a code; §3d sends the link once, then reads the result (${shell})`, async () => {
  const w = fresh();
  sh("3b", w.env, shell);
  const started = Date.now();
  assert.equal(sh("3c", w.env, shell), "LOGIN_STARTED");
  assert.ok(Date.now() - started < 1500, `§3c took ${Date.now() - started} ms`);
  let first;
  await until(() => !["STARTING", "LOGIN_STOPPED"].includes(first = sh("3d", w.env, shell)));
  assert.equal(first, "APPROVAL_READY new");
  assert.equal(readFileSync(join(w.state, "approve.url"), "utf8"), LINK, "the link is the whole second line, fragment included");
  assert.equal(sh("3d", w.env, shell), "APPROVAL_READY same");
  assert.equal(rc(w), "", "the CLI is still running: no exit status yet");
  const args = readFileSync(join(w.home, "args"), "utf8");
  assert.match(args, /auth login --method openkey --manifest \S+manifest\.json --owner \S+ --expiry 30d --no-popup/);
  assert.doesNotMatch(args, /--paste/);
  assert.equal(readFileSync(join(w.home, "stdin"), "utf8"), "", "stdin is /dev/null");
  assert.equal(sh("3c", w.env, shell), "LOGIN_ALREADY_RUNNING — run §3d");
  writeFileSync(join(w.home, "approved"), "");
  await until(() => rc(w) === "0");
  assert.equal(sh("3d", w.env, shell), "SIGNED_IN expires 2026-12-01T00:00:00.000Z declined []");
  for (const file of ["login.out", "login.err", "login.rc", "login.pid", "login.manifest", "approve.url"]) assert.ok(!existsSync(join(w.state, file)), file);
});

for (const shell of ["bash", "sh"]) test(`§3c reports a sign-in whose detached process never ran, and §3d doesn't stay at STARTING (${shell})`, () => {
  const w = fresh();
  sh("3b", w.env, shell);
  const bin = join(w.home, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "setsid"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });   // stands in for a shell that drops the detached process
  assert.equal(sh("3c", { ...w.env, PATH: `${bin}:${w.env.PATH}` }, shell), "LOGIN_NOT_STARTED");
  assert.ok(!existsSync(join(w.home, "args")), "the CLI never ran");
  assert.equal(sh("3d", w.env, shell), "STARTING");
  const old = new Date(Date.now() - 11000);
  utimesSync(join(w.state, "login.pid"), old, old);
  assert.equal(sh("3d", w.env, shell), "LOGIN_STOPPED");
});

for (const shell of ["bash", "sh"]) test(`§3c names a missing CLI and starts nothing (${shell})`, () => {
  const w = fresh();
  sh("3b", w.env, shell);
  assert.equal(sh("3c", { ...w.env, TC_BIN: join(w.home, "missing") }, shell), "NO_CLI — run §1 first");
  assert.ok(!existsSync(join(w.state, "login.pid")));
});

for (const shell of ["bash", "sh"]) test(`§3c cancels a start that comes too late, so a retry runs one sign-in (${shell})`, async () => {
  const w = fresh();
  sh("3b", w.env, shell);
  const bin = join(w.home, "bin");
  mkdirSync(bin);
  // Starts the detached process only once the test says so, after §3c has stopped waiting; records that it ran.
  writeFileSync(join(bin, "setsid"), `#!/bin/sh\ni=0; while [ ! -e "$HOME/late" ] && [ $i -lt 300 ]; do sleep 0.1; i=$((i + 1)); done\n"$@"\necho done > "$HOME/late-ended"\n`, { mode: 0o755 });
  const counted = join(w.home, "counted");
  writeFileSync(counted, `#!/bin/sh\necho start >> "$HOME/starts"\nexec "$HOME/tinycloud" "$@"\n`, { mode: 0o755 });
  const env = { ...w.env, TC_BIN: counted };
  assert.equal(sh("3c", { ...env, PATH: `${bin}:${env.PATH}` }, shell), "LOGIN_NOT_STARTED");
  assert.equal(sh("3c", env, shell), "LOGIN_STARTED");
  writeFileSync(join(w.home, "late"), "");
  await until(() => existsSync(join(w.home, "late-ended")));
  await until(() => sh("3d", env, shell).startsWith("APPROVAL_READY"));
  assert.equal(sh("3c", env, shell), "LOGIN_ALREADY_RUNNING — run §3d");
  writeFileSync(join(w.home, "approved"), "");
  await until(() => rc(w) === "0");
  assert.equal(sh("3d", env, shell), "SIGNED_IN expires 2026-12-01T00:00:00.000Z declined []");
  assert.equal(readFileSync(join(w.home, "starts"), "utf8"), "start\n", "one sign-in ran");
});

test("§3d refuses any printed link that is not a sealed openkey.so/a/ link, and stops the sign-in", async () => {
  for (const url of ["https://openkey.so/delegate?did=did:key:z6Mk&permissions=e30", "https://openkey.so/a/abc123", "https://openkey.so.evil.example/a/abc#k"]) {
    const w = fresh();
    const sleeper = spawn("bash", ["-c", "sleep 30; :", "fake", "auth", "login", "--manifest", `${w.state}/manifest.json`], { stdio: "ignore" });
    writeFileSync(join(w.state, "login.pid"), `${sleeper.pid}\n`);
    writeFileSync(join(w.state, "login.err"), `${BANNER}\n${url}\n\n`);
    const exited = new Promise((r) => sleeper.on("exit", r));
    assert.equal(sh("3d", w.env), "REQUEST_MISMATCH not an OpenKey approval link - sign-in stopped", url);
    await exited;
    assert.ok(!existsSync(join(w.state, "approve.url")), url);
  }
});

test("§3d waits for the link's line to be complete, and refuses two different links", async () => {
  const w = fresh();
  const sleeper = spawn("bash", ["-c", "sleep 30; :", "fake", "auth", "login", "--manifest", `${w.state}/manifest.json`], { stdio: "ignore" });
  writeFileSync(join(w.state, "login.pid"), `${sleeper.pid}\n`);
  writeFileSync(join(w.state, "login.err"), `${BANNER}\n${LINK.slice(0, 40)}`);
  assert.equal(sh("3d", w.env), "STARTING", "a half-written link is never accepted");
  assert.ok(!existsSync(join(w.state, "approve.url")));
  const exited = new Promise((r) => sleeper.on("exit", r));
  writeFileSync(join(w.state, "login.err"), `${BANNER}\n${LINK}\n${LINK}x\n`);
  assert.equal(sh("3d", w.env), "REQUEST_MISMATCH more than one link - sign-in stopped");
  await exited;
});

test("§3d and §3c treat a PID that is gone, or is no longer the sign-in, as stopped", async () => {
  const w = fresh();
  writeFileSync(join(w.state, "login.pid"), "999999999\n");
  writeFileSync(join(w.state, "login.err"), `${BANNER}\n${LINK}\n\n`);
  assert.equal(sh("3d", w.env), "LOGIN_STOPPED");
  const other = spawn("sleep", ["30"], { stdio: "ignore" });
  writeFileSync(join(w.state, "login.pid"), `${other.pid}\n`);
  assert.equal(sh("3d", w.env), "LOGIN_STOPPED");
  assert.equal(other.exitCode, null, "an unrelated process is never signalled");
  sh("3b", w.env);
  assert.equal(sh("3c", w.env), "LOGIN_STARTED");
  other.kill();
  writeFileSync(join(w.home, "approved"), "");
  await until(() => rc(w) !== "");
});

test("§3d reports CLI errors by code, with the CLI's message", () => {
  const w = fresh();
  writeFileSync(join(w.state, "login.rc"), "3\n");
  writeFileSync(join(w.state, "login.err"), `${BANNER}\n${LINK}\n\n{"error":{"code":"APPROVAL_REQUEST_EXPIRED","message":"This approval request expired before it was approved. Start a new request."}}\n`);
  writeFileSync(join(w.state, "approve.url"), LINK);
  assert.equal(sh("3d", w.env), "LOGIN_FAILED APPROVAL_REQUEST_EXPIRED This approval request expired before it was approved. Start a new request.");
  assert.ok(!existsSync(join(w.state, "approve.url")), "an expired request's link is dropped");
  const message = "OpenKey could not discover this request (HTTP 503). Retry the command to resume.";
  writeFileSync(join(w.state, "approve.url"), LINK);
  writeFileSync(join(w.state, "login.rc"), "8\n");
  writeFileSync(join(w.state, "login.err"), `${BANNER}\n${LINK}\n\n${JSON.stringify({ error: { code: "APPROVAL_REQUEST_UNAVAILABLE", message } })}\n`);
  assert.equal(sh("3d", w.env), `LOGIN_FAILED APPROVAL_REQUEST_UNAVAILABLE ${message}`);
  assert.equal(readFileSync(join(w.state, "approve.url"), "utf8"), LINK, "a resumable request keeps its link, so it is not sent twice");
});

test("the sign-in survives its tool call's process group being killed; the exit status is written inside the detached session", async (ctx) => {
  if (spawnSync("sh", ["-c", "command -v setsid"]).status !== 0) return ctx.skip("no setsid");
  for (const shell of ["bash", "sh"]) {
    const w = fresh();
    sh("3b", w.env, shell);
    const start = spawn(shell, ["-c", block("3c")], { env: w.env, detached: true, stdio: ["ignore", "pipe", "ignore"] });
    let out = "";
    start.stdout.on("data", (d) => (out += d));
    await new Promise((r) => start.on("close", r));
    assert.equal(out.trim(), "LOGIN_STARTED", shell);
    try { process.kill(-start.pid, "SIGKILL"); } catch {}   // a harness ending the tool call's process group
    let first;
    await until(() => !["STARTING", "LOGIN_STOPPED"].includes(first = sh("3d", w.env, shell)));
    assert.equal(first, "APPROVAL_READY new", shell);
    writeFileSync(join(w.home, "approved"), "");
    await until(() => rc(w) === "0");
    assert.equal(sh("3d", w.env, shell), "SIGNED_IN expires 2026-12-01T00:00:00.000Z declined []", shell);
  }
});

test("§3d reads the result of a sign-in that ended without writing its exit status", () => {
  const w = fresh();
  writeFileSync(join(w.state, "login.pid"), "999999999\n");
  writeFileSync(join(w.state, "login.err"), `${BANNER}\n${LINK}\n\n`);
  writeFileSync(join(w.state, "login.out"), '{"authenticated":true,"declined":[],"expiresAt":"2026-12-01T00:00:00.000Z"}\n');
  assert.equal(sh("3d", w.env), "SIGNED_IN expires 2026-12-01T00:00:00.000Z declined []");
  writeFileSync(join(w.state, "login.pid"), "999999999\n");
  writeFileSync(join(w.state, "login.err"), '{"error":{"code":"APPROVAL_REQUEST_UNAVAILABLE","message":"OpenKey is down."}}\n');
  assert.equal(sh("3d", w.env), "LOGIN_FAILED APPROVAL_REQUEST_UNAVAILABLE OpenKey is down.");
});

// Live run (Claude Code): a command whose `sh -c` script contains rm is denied by the built-in removal check
// ("This shell -c script runs rm and could not be checked"). The §3c start block must contain no rm at all.
test("the §3c start block has no rm, so Claude Code's removal check lets it run", () => {
  assert.doesNotMatch(block("3c"), /\brm\b/);
});

// TC-3821: a long-running service asks for 7-day windows that renew for up to 30 days; the owner still chooses.
test("§3c with LONG_RUNNING=yes asks for --expiry 7d --renew 30d", async () => {
  const w = fresh();
  sh("3b", w.env);
  const start = block("3c").replace("LONG_RUNNING=no", "LONG_RUNNING=yes");
  assert.notEqual(start, block("3c"));
  assert.equal(spawnSync("bash", ["-c", start], { encoding: "utf8", env: w.env, timeout: 20000 }).stdout.trim(), "LOGIN_STARTED");
  await until(() => existsSync(join(w.home, "args")));
  assert.match(readFileSync(join(w.home, "args"), "utf8"), /--owner \S+ --expiry 7d --renew 30d --no-popup\n$/);
  writeFileSync(join(w.home, "approved"), "");
  await until(() => rc(w) === "0");
});

test("renewal guidance does not ask the owner to confirm a removed dialog", () => {
  const quickstart = readFileSync(join(root, "skills/tc-secrets/QUICKSTART.md"), "utf8");
  for (const guidance of [skill, quickstart]) {
    assert.doesNotMatch(guidance, /Renew sensitive access\?|renewal[^\n.]*\bconfirms?\b/i);
  }
});

test("§1 offers one link only at or above the released fix, not on the install pin or a prerelease", () => {
  const w = fresh();
  writeFileSync(w.env.TC_BIN, `#!/bin/sh
if [ "$1" = --version ]; then echo "$VERSION"
else echo --raw --owner '--manifest <file>' --no-renew --timeout --requester --dry-run; fi
`, { mode: 0o755 });
  const check = section("## 1. Check");
  for (const [version, eligible] of [
    ["1.34.0", false],
    ["1.34.4", false],
    ["1.34.5-rc.1", false],
    ["1.34.5", true],
    ["1.34.6", true],
  ]) {
    const { stdout } = runBlock(check, { ...w.env, VERSION: version });
    assert.match(stdout, /^REQUEST_STATE /m);
    assert.equal(/^ONE_LINK_CLI$/m.test(stdout), eligible, version);
  }
});

const startOne = (w, mode, name = "API_KEY", env = {}) =>
  runBlock(block("3c").replace("ONE_LINK=''", `ONE_LINK='${mode}'`).replace("NAME='<SECRET_NAME>'", `NAME='${name}'`), { ...w.env, ...env });
const readOne = (w, path) => runBlock(block("3d").replace("ATTEMPT=''", `ATTEMPT='${path}'`), w.env);
const oneLink = `https://secrets.tinycloud.xyz/request?v=1&name=API_KEY&owner=${encodeURIComponent(OWNER.toLowerCase())}#approval=%2Fa%2Ftest%23v%3D4&agent=did%3Akey%3AzTest`;
const pendingOne = JSON.stringify({ pending: { approvalUrl: oneLink, expiresAt: "2099-01-01T00:00:00.000Z" } });
const original = (w) => join(w.state, "one-link.url");

async function oneAttempt(w, mode, readPath = (path) => path) {
  if (mode === "resume") writeFileSync(original(w), oneLink);
  const start = startOne(w, mode);
  assert.match(start.stdout, /^ONE_LINK_STARTED /);
  const path = start.stdout.trim().split(" ")[1];
  await until(() => existsSync(join(path, "login.rc")) && readFileSync(join(path, "login.rc"), "utf8").trim());
  return { path, result: readOne(w, readPath(path)) };
}

test("single-name route bypasses a leftover manifest and rejects multiple names or scope", async () => {
  const w = fresh();
  sh("3b", w.env);
  for (const [name, env] of [["API_KEY OTHER_KEY", {}], ["API_KEY", { TC_SECRETS_SCOPE: "team" }]]) {
    const refused = startOne(w, "start", name, env);
    assert.equal(refused.status, 1);
    assert.match(refused.stdout, /^REQUEST_FAILED INVALID_TARGET$/m);
  }
  assert.ok(!existsSync(join(w.home, "args")));
  writeFileSync(w.env.TC_BIN, `#!/bin/sh
case "$*" in
  *"secrets request API_KEY --with-access"*) printf '%s\\n' '${pendingOne}'; exit 8 ;;
  *) exit 99 ;;
esac
`, { mode: 0o755 });
  const { path, result } = await oneAttempt(w, "start");
  assert.match(result.stdout, /^ONE_LINK_READY /m);
  assert.deepEqual(readdirSync(path), ["status"], "pending start retains only a redacted status and the original URL in request state");
  assert.ok(readFileSync(original(w), "utf8") === oneLink, "relays the complete combined URL");
});

test("only an unsupported start permits switching to separate links, without a sendable link", async () => {
  for (const [mode, code, error, expected, status] of [
    ["start", 2, "", "COMBINED_UNAVAILABLE", 0],
    ["resume", 2, "", "REQUEST_FAILED COMBINED_UNAVAILABLE", 1],
    ["start", 6, '{"error":{"code":"NETWORK_ERROR"}}', "REQUEST_FAILED NETWORK_ERROR", 1],
  ]) {
    const w = fresh();
    writeFileSync(w.env.TC_BIN, `#!/bin/sh\nprintf '%s' '{"accessRequested":false}'; printf '%s' '${error}' >&2; exit ${code}\n`, { mode: 0o755 });
    const { path, result } = await oneAttempt(w, mode, (p) => `${p}/`);
    assert.equal(result.stdout.trim(), expected);
    assert.equal(result.status, status);
    assert.ok(!existsSync(join(path, "approve.url")));
    assert.ok(!existsSync(join(path, "save.url")));
  }
});

test("approval and save-only links for a different or repeated owner or name cannot be sent", async () => {
  for (const [param, value, duplicate] of [
    ["owner", "did:pkh:eip155:1:0x1111111111111111111111111111111111111111", false],
    ["owner", OWNER, true],
    ["name", "OTHER_KEY", false],
    ["name", "API_KEY", true],
  ]) {
    const link = new URL(oneLink);
    link.searchParams[duplicate ? "append" : "set"](param, value);
    for (const mode of ["start", "resume"]) {
      const w = fresh();
      const pending = mode === "start";
      const output = pending ? JSON.stringify({pending: {...JSON.parse(pendingOne).pending, approvalUrl: link.href}}) :
        JSON.stringify({secretStatus: "missing", accessGranted: true, url: link.href.split("#")[0]});
      writeFileSync(w.env.TC_BIN, `#!/bin/sh\nprintf '%s' '${output}'; exit ${pending ? 8 : 0}\n`, { mode: 0o755 });
      const { path, result } = await oneAttempt(w, mode);
      assert.equal(result.stdout.trim(), "REQUEST_FAILED REQUEST_MISMATCH");
      assert.equal(result.status, 1);
      assert.equal(result.stderr, "");
      assert.ok(!existsSync(join(path, "approve.url")));
      assert.ok(!existsSync(join(path, "save.url")));
    }
  }
});

test("resuming only waits on the original URL, even with a trailing slash", async () => {
  for (const [json, code, error, expected, forget, slash = ""] of [
    [pendingOne.replace("%2Ftest", "%2Fnew"), 8, "", "REQUEST_FAILED REQUEST_MISMATCH"],
    [pendingOne, 8, "", "ONE_LINK_WAITING", false, "/"],
    [pendingOne, 8, "", "REQUEST_FAILED REQUEST_MISMATCH", true],
    ['{"accessRequested":false}', 2, "", "REQUEST_FAILED COMBINED_UNAVAILABLE"],
    ["", 5, '{"error":{"code":"APPROVAL_REQUEST_DECLINED"}}', "REQUEST_FAILED APPROVAL_REQUEST_DECLINED"],
    ["", 3, '{"error":{"code":"APPROVAL_REQUEST_EXPIRED"}}', "REQUEST_FAILED APPROVAL_REQUEST_EXPIRED"],
  ]) {
    const w = fresh();
    writeFileSync(w.env.TC_BIN, `#!/bin/sh\nprintf '%s' '${json}'; printf '%s' '${error}' >&2; exit ${code}\n`, { mode: 0o755 });
    const { path, result } = await oneAttempt(w, "resume", (p) => {
      if (forget) rmSync(original(w));
      return `${p}${slash}`;
    });
    assert.equal(result.stdout.trim(), expected);
    assert.equal(result.status, expected === "ONE_LINK_WAITING" ? 0 : 1);
    assert.equal(result.stderr, "");
    assert.deepEqual(readdirSync(path), ["status"], "resume consumed the raw captures without saving any new URL");
    assert.equal(existsSync(original(w)), expected === "ONE_LINK_WAITING", "only the same pending approval retains the original URL");
    assert.equal(readOne(w, path).stdout, result.stdout, "repeat reads only return the redacted status");
  }
});

test("unknown or absent attempt mode cannot offer a pending link or allow fallback", async () => {
  for (const [name, json, code] of [["attempt", pendingOne, 8], ["later.12345678", '{"accessRequested":false}', 2]]) {
    const w = fresh();
    writeFileSync(w.env.TC_BIN, `#!/bin/sh\nprintf '%s' '${json}'; exit ${code}\n`, { mode: 0o755 });
    const destination = join(w.state, name);
    const { result } = await oneAttempt(w, "start", (p) => { renameSync(p, destination); return `${destination}/`; });
    assert.equal(result.stdout.trim(), "REQUEST_FAILED INVALID_TARGET");
    assert.equal(result.status, 1);
    assert.equal(result.stderr, "");
    assert.ok(!existsSync(original(w)));
    assert.ok(!existsSync(join(destination, "approve.url")));
  }
});

test("a resume with no recorded original does not call the CLI", () => {
  const w = fresh();
  const result = startOne(w, "resume");
  assert.equal(result.stdout.trim(), "REQUEST_FAILED REQUEST_MISMATCH");
  assert.equal(result.status, 1);
  assert.ok(!existsSync(join(w.home, "args")));
});

test("collected approval outcomes never offer another approval; only missing can offer a save-only URL", async () => {
  const saveLink = oneLink.split("#")[0];
  for (const [status, code, granted] of [["readable", 0, true], ["missing", 0, true], ["legacy_format", 5, true], ["unreadable", 1, false]]) {
    const w = fresh();
    const json = JSON.stringify({ secretStatus: status, accessGranted: granted, ...(status === "missing" ? { url: saveLink } : {}) });
    writeFileSync(w.env.TC_BIN, `#!/bin/sh\nprintf '%s\\n' "$*" >> "$HOME/args"\nprintf '%s' '${json}'; exit ${code}\n`, { mode: 0o755 });
    const { path, result } = await oneAttempt(w, "resume");
    assert.equal(result.stdout.trim(), `ONE_LINK_RESULT ${status}`);
    assert.equal(readOne(w, path).stdout, result.stdout, "reading the result again does not call the CLI");
    assert.equal(readFileSync(join(w.home, "args"), "utf8").trim().split("\n").length, 1, "only the single collection call ran");
    assert.ok(!existsSync(original(w)), "a collected result drops the previously sent URL");
    assert.deepEqual(readdirSync(path).sort(), status === "missing" ? ["save.url", "status"] : ["status"], "only the redacted result and any needed save-only link remain");
    if (status === "missing") assert.ok(readFileSync(join(path, "save.url"), "utf8") === saveLink, "only the unmodified save-only URL");
    else assert.ok(!existsSync(join(path, "save.url")), "no save URL for a present secret");
  }
});

test("§3d leaves a fresh one-link startup marker alone and settles absent or stale markers", () => {
  for (const [marker, freshMarker] of [["login.go", true], ["login.pid", true], ["login.go", false], ["login.pid", false], ["", false]]) {
    const w = fresh();
    const attempt = join(w.state, "start.markers");
    mkdirSync(attempt);
    writeFileSync(join(attempt, "target"), `API_KEY\n${OWNER}\n`);
    writeFileSync(join(attempt, "login.rc"), "");
    if (marker) {
      writeFileSync(join(attempt, marker), "");
      if (!freshMarker) {
        const old = new Date(Date.now() - 11000);
        utimesSync(join(attempt, marker), old, old);
      }
    }
    const before = readdirSync(attempt).map(name => [name, readFileSync(join(attempt, name), "utf8")]);
    const result = readOne(w, attempt);
    assert.equal(result.stdout.trim(), freshMarker ? "ONE_LINK_STARTING" : "REQUEST_FAILED WAIT_INTERRUPTED", marker);
    assert.equal(result.status, freshMarker ? 0 : 1);
    assert.equal(result.stderr, "");
    if (freshMarker) {
      assert.deepEqual(readdirSync(attempt).map(name => [name, readFileSync(join(attempt, name), "utf8")]), before);
    } else {
      assert.deepEqual(readdirSync(attempt), ["status"]);
      assert.equal(readOne(w, attempt).stdout, result.stdout);
    }
  }
});

test("§3d early read cannot consume a detached start paused between claim and PID write", async () => {
  const w = fresh();
  const bin = join(w.home, "bin");
  mkdirSync(bin);
  // Pause the real launcher after it claims login.go, across §3c's startup boundary.
  writeFileSync(join(bin, "mv"), `#!/bin/sh
command -p mv "$@" || exit $?
i=0; while [ ! -e "$HOME/release" ] && [ "$i" -lt 100 ]; do sleep 0.1; i=$((i + 1)); done
test -e "$HOME/release"
`, { mode: 0o755 });
  writeFileSync(w.env.TC_BIN, `#!/bin/sh\nprintf '%s\\n' '${pendingOne}'; exit 8\n`, { mode: 0o755 });
  const launched = startOne(w, "start", "API_KEY", { PATH: `${bin}:${w.env.PATH}` });
  const attempt = launched.stdout.match(/^ONE_LINK_STARTED (.+)$/m)?.[1];
  try {
    assert.equal(launched.status, 0);
    assert.ok(attempt);
    assert.equal(readFileSync(join(attempt, "login.pid"), "utf8"), "");
    assert.ok(!existsSync(join(attempt, "login.go")), "the child already claimed the launch");
    const before = readdirSync(attempt).map(name => [name, readFileSync(join(attempt, name), "utf8")]);
    const early = readOne(w, attempt);
    assert.equal(early.stdout.trim(), "ONE_LINK_STARTING");
    assert.equal(early.status, 0);
    assert.equal(early.stderr, "");
    assert.deepEqual(readdirSync(attempt).map(name => [name, readFileSync(join(attempt, name), "utf8")]), before);
  } finally {
    writeFileSync(join(w.home, "release"), "");
    if (attempt) await until(() => existsSync(join(attempt, "login.rc")) && readFileSync(join(attempt, "login.rc"), "utf8").trim());
  }
  const done = readOne(w, attempt);
  assert.match(done.stdout, /^ONE_LINK_READY /m);
  assert.equal(done.status, 0);
  assert.equal(done.stderr, "");
  assert.equal(readOne(w, attempt).stdout, done.stdout);
  assert.deepEqual(readdirSync(attempt), ["status"]);
  assert.ok(readFileSync(original(w), "utf8") === oneLink, "the real launcher produced the expected URL");
});

test("§3d rejects nonexistent start and resume attempts silently without creating paths", () => {
  for (const mode of ["start", "resume"]) {
    const w = fresh();
    const attempt = join(w.state, `${mode}.missing`);
    const result = readOne(w, `${attempt}/`);
    assert.equal(result.stderr, "");
    assert.equal(result.stdout.trim(), "REQUEST_FAILED INVALID_TARGET");
    assert.equal(result.status, 1);
    assert.ok(!existsSync(attempt));
  }
});

test("§3d collects a result written just as the detached one-link process exits", () => {
  const w = fresh();
  const attempt = join(w.state, "start.finishing");
  const bin = join(w.home, "bin");
  mkdirSync(attempt);
  mkdirSync(bin);
  writeFileSync(join(attempt, "target"), `API_KEY\n${OWNER}\n`);
  writeFileSync(join(attempt, "login.pid"), "12345\n");
  writeFileSync(join(bin, "ps"), `#!/bin/sh
printf '%s' '${pendingOne}' > '${attempt}/login.out'
echo 8 > '${attempt}/login.rc'
exit 1
`, { mode: 0o755 });
  w.env.PATH = `${bin}:${w.env.PATH}`;
  assert.match(readOne(w, attempt).stdout, /^ONE_LINK_READY /m);
  assert.ok(readFileSync(original(w), "utf8") === oneLink, "completed link is available");
});

test("empty, partial or wrong-shape combined CLI output fails without a traceback or link", async () => {
  for (const [json, code, error] of [["", 0, ""], ['{"pending":', 8, ""], ["[]", 0, ""], ['{"pending":{"approvalUrl":42}}', 8, '{"error":'], [JSON.stringify({secretStatus: "missing", url: oneLink}), 0, ""]]) {
    const w = fresh();
    writeFileSync(w.env.TC_BIN, `#!/bin/sh\nprintf '%s' '${json}'; printf '%s' '${error}' >&2; exit ${code}\n`, { mode: 0o755 });
    const { path, result } = await oneAttempt(w, "start");
    assert.equal(result.status, 1);
    assert.equal(result.stdout.trim(), "REQUEST_FAILED INVALID_OUTPUT");
    assert.equal(result.stderr, "");
    assert.ok(!existsSync(join(path, "approve.url")));
    assert.ok(!existsSync(join(path, "save.url")));
  }
});
