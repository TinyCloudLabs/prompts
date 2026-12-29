import assert from "node:assert/strict";
import { marked } from "marked";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("no guide, skill or script stops processes by name or pattern", () => {
  const files = [];
  const walk = (dir) => { for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path); else files.push(path);
  } };
  for (const dir of ["setup", "skills", "apps", "functions"]) walk(join(root, dir));
  const hits = files.flatMap((path) => readFileSync(path, "utf8").split("\n")
    .map((line, i) => [line, i + 1]).filter(([line]) => /\b(pkill|killall|pgrep)\b/.test(line))
    .map(([line, n]) => `${path.slice(root.length + 1)}:${n}: ${line.trim()}`));
  assert.deepEqual(hits, []);
});

const helper = join(root, "scripts/agent-env.mjs");
const homes = [];
const home = () => { const dir = mkdtempSync(join(realpathSync(tmpdir()), "tc-agent-setup-")); homes.push(dir); return dir; };
const shell = (script, env) => spawnSync("sh", ["-c", script], { encoding: "utf8", env: { PATH: process.env.PATH, ...env } });
const block = (text, heading, language = "sh") => {
  const section = text.split(heading)[1];
  assert.ok(section, `missing ${heading}`);
  const match = section.match(new RegExp("```" + language + "\\n([\\s\\S]*?)\\n```"));
  assert.ok(match, `missing ${heading} shell block`);
  return match[1];
};
const executable = (path, body) => { writeFileSync(path, `#!/bin/sh\n${body}\n`, { mode: 0o700 }); chmodSync(path, 0o700); };
after(() => { for (const dir of homes) rmSync(dir, { recursive: true, force: true }); });

test("CLI setup respects an operator binary without replacing a conflicting tc", () => {
  const dir = home();
  const bin = join(dir, "bin");
  mkdirSync(bin);
  const selected = join(bin, "custom-cli");
  const conflicting = join(bin, "tc");
  executable(selected, 'echo 1.5.0');
  executable(conflicting, 'echo unrelated');
  executable(join(bin, "curl"), `cp '${join(root, "_site/install-cli.mjs")}' "$4"`);
  const original = readFileSync(conflicting);
  const result = spawnSync("sh", [join(root, "_site/skills/install-cli.sh")], { encoding: "utf8", env: { HOME: dir, TC_BIN: selected, PATH: `${bin}:${process.env.PATH}` } });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /TC_CONFLICT tc other/);
  assert.match(result.stdout, /^TC_OLDER 1\.5\.0 \S+custom-cli is older than the pinned 1\.34\.0; keeping this operator-selected CLI$/m);
  assert.deepEqual(readFileSync(conflicting), original);
  assert.equal(existsSync(join(dir, ".local/share/tinycloud/cli")), false);
});


before(() => {
  if (existsSync(join(root, "_site/feed"))) return;
  const built = spawnSync(process.execPath, [join(root, "scripts/build-site.mjs")], { encoding: "utf8" });
  assert.equal(built.status, 0, built.stderr);
});

test("feed skill is listed and its published relative reference resolves", () => {
  const site = join(root, "_site");
  const index = readFileSync(join(site, "index.html"), "utf8");
  const skills = JSON.parse(readFileSync(join(site, "skills/index.json"), "utf8"));
  const skill = skills.skills.find((entry) => entry.name === "tinycloud-feed");
  assert.ok(skill, "feed skill in install index");
  assert.match(index, /href="\/feed"/);
  assert.match(index, /href="\/skills\/feed\.md"/);
  assert.ok(skill.files.some((file) => file.path === "creating-a-post.md" && file.url === "/skills/feed/creating-a-post.md"));
  const published = readFileSync(join(site, "skills/feed.md"), "utf8");
  assert.match(published, /\]\(feed\/creating-a-post\.md\)/);
  const reference = readFileSync(join(site, "skills/feed/creating-a-post.md"), "utf8");
  const guide = readFileSync(join(site, "feed"), "utf8");
  assert.equal(guide, reference.replace(
    "[creating-a-post.md](creating-a-post.md)",
    "[creating-a-post.md](https://agents.tinycloud.xyz/skills/feed/creating-a-post.md)",
  ));
});

test("CLI skill install reference has no standalone installer commands", () => {
  const text = readFileSync(join(root, "_site/skills/cli/INSTALL.md"), "utf8");
  assert.doesNotMatch(text, /install\.js|npm\s+(?:i|install)\b|curl[^\n|]*\|\s*(?:sh|bash)/i);
});

const minimalClients = new Map([
  ["claude-code", { title: "Set up TinyCloud in Claude Code", use: "Use this page only in Claude Code." }],
  ["codex", { title: "Set up TinyCloud in Codex", use: "Use this page only in Codex." }],
  ["opencode", { title: "Set up TinyCloud in OpenCode", use: "Use this page only in OpenCode." }],
  ["gemini-cli", { title: "Set up TinyCloud in Gemini CLI", use: "Use this page for Gemini CLI only. Antigravity is a different client." }],
  ["grok-bot", { title: "Set up TinyCloud in Grok Bot", use: "Use this page only in Grok Bot with a persistent terminal." }],
  ["cli", { title: "Set up TinyCloud in another CLI agent", use: "Use this page only in a CLI-capable agent without a named TinyCloud page." }],
]);
const existingClients = ["chatgpt", "claude", "cursor", "gemini", "grok", "muse", "perplexity", "openclaw", "hermes"];

test("/connect routes to every named client page", () => {
  const router = readFileSync(join(root, "_site/connect.md"), "utf8");
  for (const client of [...minimalClients.keys()].filter((name) => name !== "cli").concat(existingClients)) {
    assert.ok(router.includes(`https://agents.tinycloud.xyz/connect/${client}.md`), client);
  }
  assert.ok(router.includes("https://agents.tinycloud.xyz/connect/cli.md"));
});

test("a concrete record request at /connect goes straight to Apps and requires read-back", () => {
  const router = readFileSync(join(root, "_site/connect.md"), "utf8");
  const task = router.match(/^## A concrete request\n([\s\S]*?)(?=^## )/m)?.[1];
  assert.ok(task, "the owner can start with a concrete request");
  assert.match(task, /skip the interview/i);
  assert.match(task, /\[Apps\]\(https:\/\/agents\.tinycloud\.xyz\/apps\)/);
  assert.match(task, /read back/i);
  assert.match(task, /follow the \[Apps skill’s access rule\]/);
  assert.match(task, /fetch and read the full raw task guide before running any task or setup command/);
  const html = readFileSync(join(root, "_site/connect.html"), "utf8");
  assert.match(html, /<h2 id="a-concrete-request">/);
});

test("exploratory setup lets the owner connect without recording interview choices", () => {
  const router = readFileSync(join(root, "_site/connect.html"), "utf8").replaceAll("&#39;", "'");
  assert.match(router, /Paste this into your AI chat\. Add your task if you have one\./);
  assert.match(router, /id="start-here"/);
  assert.match(router, /Read <a href="https:\/\/agents\.tinycloud\.xyz\/connect">https:\/\/agents\.tinycloud\.xyz\/connect<\/a> and follow it\. My task is: \[the actual task\]\./);
  assert.match(router, /Omit credentials and any private details the owner hasn’t approved sharing/);
  const interview = router.split('<h2 id="exploring-tinycloud">')[1].split('<h2 id="when-setup-is-done">')[0];
  const template = interview.match(/<blockquote>([\s\S]+?)<\/blockquote>/)?.[1];
  assert.ok(template, "the owner reply has a default template");
  assert.doesNotMatch(template, /Feed/);
  assert.match(interview.slice(interview.indexOf("</blockquote>")), /On the CLI route, add this before the closing options only if the owner mentions Feed or says they use it for this/);
  assert.match(router, /include all three closing options below exactly as written, each on its own line\. Wait for the owner's reply before starting sign-in/);
  assert.match(router, /<li><strong>Use these suggestions for this chat\.<\/strong> Or tell me what you’d change\.<\/li>\s*<li><strong>Skip questions\.<\/strong> Connect without saving choices\.<\/li>\s*<li><strong>Stop setup\.<\/strong> Leave things as they are\.<\/li>/);
  assert.match(router, /That reply doesn’t authorize posting to Feed/);
  assert.doesNotMatch(router, /save (?:a|the) skill|edit (?:my|your) instructions/i);
  assert.match(router, /use the owner's choices in this session/);
  assert.match(router, /explicitly asked you to save a preference, save and read it back only if the current tools support it and you already have permission/);
  assert.match(router, /In an MCP app, use its live personal-record tools and rules if they support saving and reading that preference/);
  assert.match(router, /A saved preference is a record\. Neither onboarding nor setup saves a skill or instructions automatically, and the optional skill setup doesn't change sign-in or OpenKey access\./);
  assert.match(router, /On the hosted MCP route, setup adds no instructions or default for future sessions\./);
});

test("optional post-onboarding CLI skill-save step is present in /connect, /onboarding and CLI quickstarts without altering hosted MCP pages", () => {
  const site = join(root, "_site");
  const connectMd = readFileSync(join(site, "connect.md"), "utf8");
  const connectHtml = readFileSync(join(site, "connect.html"), "utf8").replaceAll("&#39;", "'").replaceAll("&quot;", '"');
  const onboardingMd = readFileSync(join(site, "onboarding.md"), "utf8");
  const onboardingHtml = readFileSync(join(site, "onboarding.html"), "utf8").replaceAll("&#39;", "'").replaceAll("&quot;", '"');

  for (const [name, text] of [["connect.md", connectMd], ["connect.html", connectHtml]]) {
    assert.doesNotMatch(text, /1\.31\.0/, name);
    assert.match(text, /Neither onboarding nor setup saves a skill or instructions automatically, and the optional skill setup doesn't change sign-in or OpenKey access/, name);
    assert.match(text, /Skip questions/, name);
    assert.match(text, /don't run .*skill decline/, name);
    assert.match(text, /"\$TC" skill save --check/, name);
    assert.match(text, /every listed skill and reminder is already present \(or kept\/not supported with no skill to save\), don't ask/, name);
    assert.match(text, /instructionsEffect/, name);
    assert.match(text, /clearsDecline/, name);
    assert.match(text, /Yes.*save this setup.*No.*save no skill or reminder, and stop asking on this computer.*Not now.*save nothing and don't remember an answer/, name);
    assert.match(text, /Never save without the owner's yes/, name);
    assert.match(text, /"\$TC" skill save --expect/, name);
    assert.match(text, /tell the owner setup changed and nothing was saved, re-run .*--check.*, and ask again only if there is still setup to save/, name);
    assert.match(text, /"\$TC" skill decline/, name);
    assert.match(text, /confirm no skill or reminder was saved, only that choice is remembered locally so TinyCloud stops asking/, name);
    assert.match(text, /don't claim nothing changed if cleanup couldn't confirm rollback, in which case say some changes may remain/, name);
    assert.match(text, /tinycloud skill remove/, name);
    assert.match(text, /On the hosted MCP route, setup adds no instructions or default for future sessions\. In an MCP app, offer text for owner-edited custom instructions only on request; the owner can remove it in the same settings\. The live tool list and permissions still apply\./, name);
  }

  for (const [name, text] of [["onboarding.md", onboardingMd], ["onboarding.html", onboardingHtml]]) {
    assert.ok(text.includes("@tinycloud/cli@1.34.0"), `${name}: pins 1.34.0`);
    assert.doesNotMatch(text, /1\.31\.0/, name);
  }
  assert.match(onboardingMd, /NEXT: onboarding is done; resume the access check or task guide that sent you here\. Use the goal list only if no task guide was chosen\. Afterward, if onboard printed a Next: line for future-session setup, follow https:\/\/agents\.tinycloud\.xyz\/connect\.md#when-setup-is-done\./);
  const exit0Bullet = onboardingMd.split("- **Exit 0, stdout `\"onboarded\": true`:**")[1]?.split("\n- ")[0] ?? "";
  assert.match(exit0Bullet, /After the owner's original task is done \(or after setup only\), if `onboard` printed the `Next:` line for future-session setup, follow \[the optional CLI skill-save step\]\(https:\/\/agents\.tinycloud\.xyz\/connect\.md#when-setup-is-done\) even though the block prints its own `NEXT:` line; never save automatically or change sign-in or OpenKey access\./);
  const undoSection = onboardingMd.split("## Undo\n")[1] ?? "";
  assert.match(undoSection, /To remove only the local skill \(and reminder, if added\) that TinyCloud saved—without changing sign-in or OpenKey access—run `tinycloud skill remove`\./);

  for (const client of ["claude-code", "codex"]) {
    for (const ext of ["md", "html"]) {
      const text = readFileSync(join(site, "connect", `${client}.${ext}`), "utf8");
      assert.ok(text.includes("@tinycloud/cli@1.34.0"), `${client}.${ext}: pins 1.34.0`);
      assert.match(text, /optional CLI skill-save step/, `${client}.${ext}: links skill-save step`);
      assert.match(text, /instead of the raw .*Next:.* line wording—never save automatically/, `${client}.${ext}: overrides raw Next wording and no auto-save`);
    }
  }

  for (const hosted of ["chatgpt", "claude", "gemini", "grok", "muse", "perplexity"]) {
    const text = readFileSync(join(site, "connect", `${hosted}.md`), "utf8");
    assert.doesNotMatch(text, /skill save|skill decline|skill remove|instructionsEffect/, `${hosted}.md: hosted page untouched`);
  }
});

test("hosted onboarding verifies uncertain writes before repeating a call", () => {
  const site = join(root, "_site");
  const routes = ["onboarding.md", ...["chatgpt", "claude", "gemini", "grok", "muse", "perplexity"].map((client) => `connect/${client}.md`)];
  for (const route of routes) {
    const text = readFileSync(join(site, route), "utf8");
    assert.doesNotMatch(text, /Try my personal apps/, route);
    assert.match(text, /If working access covers the task, continue without connecting again\. If the task needs connection approval, call the connect tool only if it’s listed: `tinycloud_connect`, or `connect_account` on the general address/, route);
    assert.match(text, /Wait for approval, then follow the retry rule below\. An approval URL alone doesn’t show whether a write already ran/, route);
    assert.match(text, /Connect and read-only calls can be repeated unchanged\. Repeat a write unchanged only if you know the original call could not have changed anything\. If the outcome is uncertain, verify it before any retry; if you can’t verify it, don’t repeat the write/, route);
    assert.match(text, /finishing.*unavailable.*no approval link.*use the same retry rule\. Don’t send a new link or reconnect/, route);
    assert.match(text, /`SPACE_NOT_HOSTED`.*`space_not_hosted`.*follow the retry rule above, including verification for uncertain writes/, route);
    assert.match(text, /details\.approvalUrl/, route);
    assert.match(text, /authority_required.*approval\.url/, route);
  }
});

test("the shared entry points separate existing shares from creating a new link", () => {
  const site = join(root, "_site");
  for (const route of ["connect.md", "onboarding.md", "connect/claude.md"]) {
    const text = readFileSync(join(site, route), "utf8");
    assert.match(text, /On the general address, use `open_share` to open a link and `manage_shares` to list or end shares\. To make a new link, follow the route in the \[Share\]\(https:\/\/agents\.tinycloud\.xyz\/share\) guide and get the owner’s explicit yes before creating it\./, route);
    assert.doesNotMatch(text, /before calling any creation tool/, route);
    assert.doesNotMatch(text, /`publish_share`/, route);
    assert.match(text, /Don’t infer that you can create a share from the tool list\. Use an agent that can run the CLI if Share calls for it\./, route);
  }
  assert.match(readFileSync(join(site, "share"), "utf8"), /Do not call `publish_share` through hosted MCP/);
});

test("root and /connect client links resolve to matching HTML and Markdown guides", () => {
  const site = join(root, "_site");
  const index = readFileSync(join(site, "index.html"), "utf8");
  const router = readFileSync(join(site, "connect.md"), "utf8");
  const clients = [...minimalClients.keys(), ...existingClients].sort();
  const indexClients = [...index.matchAll(/href="\/connect\/([^"]+)"/g)].map((match) => match[1]).sort();
  const routerClients = [...router.matchAll(/\]\(https:\/\/agents\.tinycloud\.xyz\/connect\/([a-z-]+)\.md\)/g)].map((match) => match[1]).sort();
  assert.deepEqual(indexClients, clients);
  assert.deepEqual(routerClients, clients);
  for (const client of clients) {
    const markdown = readFileSync(join(site, "connect", `${client}.md`), "utf8");
    assert.doesNotMatch(markdown, /install\.js|\bsudo\b|npm\s+(?:i|install)\s+(?:-g|--global)|curl[^\n|]*\|\s*(?:sh|bash)/i, `${client}: install mechanics`);
    const html = readFileSync(join(site, "connect", `${client}.html`), "utf8");
    const title = markdown.match(/^# (.+)$/m)?.[1];
    assert.ok(title, `${client}: Markdown title`);
    assert.ok(html.includes(`<h1 id=`) && html.includes(`>${title}</h1>`), `${client}: HTML title`);
    assert.equal(
      readFileSync(join(root, "functions/connect", `${client}.js`), "utf8"),
      `import { htmlOrMarkdown } from "../../scripts/page-negotiation.mjs";\n\nexport const onRequest = htmlOrMarkdown("/connect/${client}");\n`,
      `${client}: extensionless HTML handler`,
    );
  }
});

test("each new CLI page has a verbatim fenced block and the shared exit table", () => {
  for (const [route, expected] of minimalClients) {
    const text = readFileSync(join(root, "_site/connect", `${route}.md`), "utf8");
    assert.ok(Buffer.byteLength(text) <= 2_500, `${route}: ${Buffer.byteLength(text)} bytes`);
    assert.ok(text.includes(`# ${expected.title}`), route);
    assert.ok(text.includes(expected.use), route);
    assert.match(text, /\[scope and relay\]\(https:\/\/agents\.tinycloud\.xyz\/onboarding\.md#cli-approval-and-relay\)/, route);
    assert.doesNotMatch(text, /renewing up to 90 if ticked|Approve one TinyCloud sign-in/, route);
    assert.match(text, /```sh\n[\s\S]*?"\$TC" onboard --timeout 1s\n```/, route);
    assert.match(text, /onboarding\.md#exit-codes-and-owner-lines/, route);
    assert.equal(text.split("@tinycloud/cli@1.34.0").length - 1, 1, `${route}: one pinned version`);
    const prose = text.replace(/```sh\n[\s\S]*?\n```/g, "");
    assert.doesNotMatch(text, /\bPATH\b/, route);
    assert.doesNotMatch(prose, /install\.js|install-cli|needs-install|--version|--check/, route);
    if (route === "grok-bot") assert.ok(text.includes("Before you run anything, tell the owner that [Grok Bot shares command-line credentials across their Bots](https://docs.x.ai/grok-bot/computer-and-apps#one-computer-shared-by-all-your-bots)."));
  }
});

test("CLI quickstarts keep the requested task after approval and don't send setup-only owners to an example write", () => {
  const site = join(root, "_site");
  const taskGuide = readFileSync(join(site, "onboarding.md"), "utf8").split("## The owner's goal\n")[1];
  assert.ok(taskGuide);
  for (const destination of ["apps", "share", "publish", "secrets", "chat", "feed", "courier", "setup"]) {
    assert.ok(taskGuide.includes(`https://agents.tinycloud.xyz/${destination}`), destination);
  }
  for (const route of [...minimalClients.keys(), "cursor", "hermes", "openclaw"]) {
    const text = readFileSync(join(site, "connect", `${route}.md`), "utf8");
    assert.match(text, /On exit 0, resume the access check or task guide that sent you here, using the same profile\. Use \[the goal list\]\(https:\/\/agents\.tinycloud\.xyz\/onboarding\.md#the-owners-goal\) only if no task guide was chosen/, route);
    assert.match(text, /\[the setup result rules\]\(https:\/\/agents\.tinycloud\.xyz\/connect\.md#when-setup-is-done\)/, route);
  }
});

test("hosted split pages route their CLI names to the new entry pages", () => {
  for (const [hosted, cli] of new Map([["claude", "claude-code"], ["gemini", "gemini-cli"], ["grok", "grok-bot"]])) {
    const text = readFileSync(join(root, "_site/connect", `${hosted}.md`), "utf8");
    assert.ok(text.includes(`https://agents.tinycloud.xyz/connect/${cli}.md`), hosted);
  }
});

test("Apps reuses the selected CLI and keeps the original request through the OpenKey approval", () => {
  const site = join(root, "_site");
  const apps = readFileSync(join(site, "apps"), "utf8");
  assert.doesNotMatch(apps, /read and follow https:\/\/agents\.tinycloud\.xyz\/connect|Try my personal apps|try-my-personal-apps|wait for their yes/);
  assert.match(apps, /Reuse the CLI and working access even if they were set up in another conversation/);
  assert.match(apps, /https:\/\/agents\.tinycloud\.xyz\/skills\/apps\.md#onboard-only-when-the-access-check-says-to/);
  assert.match(apps, /https:\/\/agents\.tinycloud\.xyz\/connect\.md#when-setup-is-done/);
  const quickstart = readFileSync(join(site, "skills/apps/QUICKSTART.md"), "utf8");
  assert.match(apps, /\[Apps quickstart\]\(https:\/\/agents\.tinycloud\.xyz\/skills\/apps\/QUICKSTART\.md\)/);
  assert.match(quickstart, /\[Apps skill\]\(https:\/\/agents\.tinycloud\.xyz\/skills\/apps\.md\)/);
  assert.match(quickstart, /https:\/\/agents\.tinycloud\.xyz\/skills\/apps\.md#onboard-only-when-the-access-check-says-to/);
  assert.match(quickstart, /Your agent saves a preference only when you ask it to[^\n]*It reads the saved record back before saying it’s saved/);
  assert.doesNotMatch(quickstart, /read and follow https:\/\/agents\.tinycloud\.xyz\/connect|tinycloud-context|One question at setup/i);
  assert.match(quickstart, /\[undo steps\]\(https:\/\/agents\.tinycloud\.xyz\/apps#undo\)/);
  const skill = readFileSync(join(site, "skills/apps/SKILL.md"), "utf8");
  const legacy = readFileSync(join(site, "skills/apps/LEGACY.md"), "utf8");
  assert.match(skill, /\[LEGACY\.md\]\(https:\/\/agents\.tinycloud\.xyz\/skills\/apps\/LEGACY\.md\)/);
  const legacyRoute = skill.split("\n").find((line) => line.startsWith("- `legacy` →"));
  assert.match(legacyRoute, /Keep the selected legacy profile and its working session\. For missing access only, follow \[LEGACY\.md §4\]\(https:\/\/agents\.tinycloud\.xyz\/skills\/apps\/LEGACY\.md#4-sign-in\)/);
  assert.match(legacy, /^## 4\. Sign in$/m);
  assert.doesNotMatch(legacyRoute, /Request no new approval/);
  assert.match(legacy, /\[LEGACY-SQL\.md\]\(https:\/\/agents\.tinycloud\.xyz\/skills\/apps\/LEGACY-SQL\.md\)/);
  for (const guide of [skill, legacy]) assert.doesNotMatch(guide, /the one default record that the setup guide documents/);
  assert.match(skill, /If the owner explicitly asked for a TinyCloud record task, that request is enough to start setup/);
  assert.match(skill, /OpenKey approval is still required for any missing permission/);
  assert.match(skill, /rerun the same app access check/);
});

test("publish, Share, Secrets and Courier enter their own approval guides", () => {
  const site = join(root, "_site");
  const connect = readFileSync(join(site, "connect.md"), "utf8").split("## A concrete request")[1].split("## Exploring TinyCloud")[0];
  const agent = readFileSync(join(site, "agent"), "utf8");
  const setup = readFileSync(join(site, "setup"), "utf8");
  assert.match(setup, /\[\/agent\]\(https:\/\/agents\.tinycloud\.xyz\/agent\).*without general Applications onboarding/);
  assert.match(agent, /Do not run general Applications onboarding/);
  assert.doesNotMatch(agent, /https:\/\/agents\.tinycloud\.xyz\/connect|Follow \[\/onboarding\]/);
  for (const [guide, destination] of [
    ["publish", /\/skills\/publish\/QUICKSTART\.md/],
    ["share", /\/skills\/publish\/QUICKSTART\.md/],
    ["secrets", /\/skills\/secrets\.md/],
    ["courier", /\/skills\/courier\/SKILL\.md/],
  ]) {
    for (const route of [connect, agent]) assert.ok(route.includes(`https://agents.tinycloud.xyz/${guide}`), guide);
    const task = readFileSync(join(site, guide), "utf8");
    assert.doesNotMatch(task, /read \[setup\/agent\.md\]/, guide);
    assert.match(task, destination, guide);
  }
  const secrets = readFileSync(join(site, "secrets"), "utf8");
  assert.match(secrets, /For the same request, resume its profile store and reuse any valid grant that covers the requested names\. A different request uses its own profile store/);
  const cli = readFileSync(join(site, "connect/cursor.md"), "utf8");
  assert.match(cli, /Follow that guide’s profile and grant rules\. Reuse working access the guide allows/);
});

test("hosted onboarding and feedback have browser paths, not shell prerequisites", () => {
  const site = join(root, "_site");
  const onboarding = readFileSync(join(site, "onboarding.md"), "utf8");
  assert.match(onboarding, /^> \*\*Agents: read this page in full/);
  assert.doesNotMatch(onboarding.split("## CLI\n")[0], /curl|```sh/);
  assert.match(onboarding.split("## MCP\n")[1].split("## The owner's goal")[0], /Use your web reader/);
  assert.match(onboarding, /Use the fixed intro below only for a verified fresh standard Applications request/);
  assert.match(onboarding, /For an existing session or a narrower request, explain the actual requested scope and lifetime/);
  for (const client of ["chatgpt", "claude", "gemini", "grok", "muse", "perplexity"]) {
    const page = readFileSync(join(site, "connect", `${client}.md`), "utf8");
    assert.match(page, /If you can’t run commands, give the owner a short summary.*\[TinyCloud Support\]\(https:\/\/tinycloud\.xyz\/support\)/, client);
    assert.match(page, /If you can run commands,[\s\S]*submit with `curl`/, client);
  }
});

// Hero-route matching is deliberately small and static:
// - cards come from the built home page's abilities list; their prompt's URL starts each route;
// - a route follows built, same-origin pages named by a direct read/fetch/follow instruction,
//   a client-selection list, or a shell fallback; inline `FILE.md` references resolve inside a skill;
// - shell inputs are literal .md/.sh/.mjs/.js/.json names on local-path probe/read/run lines;
// - an input is available when an earlier block on its page creates it or its block has a built same-origin fallback.
// Conditional undo/migration branches are allow-listed below with one-line reasons. Known fresh-machine gaps
// go in their own list (empty since TC-3559), so any newly unmatched input still fails this test.
test("every home-page hero route supplies the local files its shell blocks read", () => {
  const origin = "https://agents.tinycloud.xyz";
  const work = home();
  const freshHome = join(work, "home");
  const copy = join(work, "repo");
  const offline = ".hero-route-offline-skills";
  mkdirSync(freshHome);
  assert.deepEqual(readdirSync(freshHome), [], "fresh HOME must start empty");
  cpSync(root, copy, {
    recursive: true,
    filter: (src) => src === root || dirname(src) !== root || ![".git", "_site", "node_modules"].includes(basename(src)),
  });
  symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));

  const builderPath = join(copy, "scripts/build-site.mjs");
  let builder = readFileSync(builderPath, "utf8");
  const remoteSkills = [...builder.matchAll(/\n\s+tarball:/g)].map((tarball) =>
    [...builder.slice(0, tarball.index).matchAll(/\n\s+short: "([^"]+)"/g)].at(-1)[1]);
  assert.ok(remoteSkills.length, "tarball-backed skills");
  for (const short of remoteSkills) {
    const dest = join(copy, offline, short);
    cpSync(join(root, "_site/skills", short), dest, { recursive: true });
    rmSync(join(dest, "SHA256SUMS"), { force: true });
  }
  const loadSkill = "async function loadSkill(skill) {\n";
  const loadFiles = "  let files;\n  if (skill.tarball) {";
  const expandLocal = "  if (!skill.tarball) {\n    // Repo-authored skills";
  const transformCourier = /  if \((skill\.short === "courier"(?: \|\| skill\.short === "cli")?)\) \{/g;
  assert.equal(builder.split(loadSkill).length, 2, "loadSkill insertion point");
  assert.equal(builder.split(loadFiles).length, 2, "tarball load insertion point");
  assert.equal(builder.split(expandLocal).length, 2, "local skill expansion insertion point");
  assert.equal([...builder.matchAll(transformCourier)].length, 2, "Courier/CLI transform insertion points");
  builder = builder.replace(
    loadSkill,
    `${loadSkill}  if (skill.tarball) {\n` +
      `    if (!process.env.HERO_ROUTE_OFFLINE_SKILLS) throw new Error("network disabled in hero-route test");\n` +
      `    skill = { ...skill, tarball: undefined, integrity: undefined, changes: undefined, offlineExpanded: true, dir: join(process.env.HERO_ROUTE_OFFLINE_SKILLS, skill.short) };\n` +
      `  }\n`,
  );
  builder = builder
    .replace(
      loadFiles,
      "  let files;\n  if (skill.offlineExpanded) {\n    files = walk(skill.dir).map((path) => [path.slice(skill.dir.length + 1), readFileSync(join(ROOT, path))]);\n  } else if (skill.tarball) {",
    )
    .replace(expandLocal, "  if (!skill.tarball && !skill.offlineExpanded) {\n    // Repo-authored skills")
    .replace(transformCourier, '  if (($1) && !skill.offlineExpanded) {');
  writeFileSync(builderPath, builder);
  const built = spawnSync(process.execPath, [builderPath], {
    cwd: copy,
    encoding: "utf8",
    env: { HOME: freshHome, PATH: process.env.PATH, HERO_ROUTE_OFFLINE_SKILLS: offline },
  });
  assert.equal(built.status, 0, built.stderr);
  const site = join(copy, "_site");

  const served = new Set();
  const listServed = (dir = "") => {
    for (const entry of readdirSync(join(site, dir), { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) listServed(path);
      else served.add(path);
    }
  };
  listServed();
  const canonical = (path) => {
    const skillMain = path.match(/^skills\/([^/]+)\/SKILL\.md$/);
    const alias = skillMain && `skills/${skillMain[1]}.md`;
    return alias && served.has(alias) ? alias : path;
  };
  const resolveServed = (raw, from) => {
    try {
      const value = raw.replace(/&amp;/g, "&").replace(/[.,;:]+$/, "");
      const url = new URL(value, new URL(`/${from}`, origin));
      if (url.origin !== origin) return null;
      const path = decodeURIComponent(url.pathname).replace(/^\/|\/$/g, "");
      const found = served.has(path) ? path : served.has(`${path}.md`) ? `${path}.md` : null;
      return found && canonical(found);
    } catch {
      return null;
    }
  };
  const markdownRoute = (path) => !/\.(?:html|json|js|mjs|sh|css|xml|txt)$/i.test(path);
  const routeReferences = (text, page) => {
    const found = new Set();
    let chooseClient = false;
    for (const line of text.split("\n")) {
      if (/\bchoose the page for the client\b/i.test(line)) chooseClient = true;
      const direct = chooseClient
        || /\bread and follow\b|\bfetch\b.*\bfollow\b|\bread\b.*\b(?:guide|page|file)\b|\bfollow\b.*\b(?:guide|page|file|steps?)\b/i.test(line)
        || (/\b(?:read|follow)\b/i.test(line) && /`[^`]+\.md`/.test(line))
        || (/\bcurl\b/.test(line) && line.includes(origin));
      if (!direct) continue;
      const targets = [
        ...[...line.matchAll(/\]\(([^)\s]+)(?:\s+[^)]*)?\)/g)].map((match) => match[1]),
        ...[...line.matchAll(/https:\/\/agents\.tinycloud\.xyz\/[^\s)`'"<>,;]+/g)].map((match) => match[0]),
      ];
      for (const match of line.matchAll(/`([^`/\s]+\.md)`/g)) {
        const skill = page.match(/^skills\/([^/]+)\.md$/);
        targets.push(skill ? `/${`skills/${skill[1]}`}/${match[1]}` : match[1]);
      }
      for (const target of targets) {
        const path = resolveServed(target, page);
        if (path && markdownRoute(path)) found.add(path);
      }
    }
    return found;
  };

  const index = readFileSync(join(site, "index.html"), "utf8");
  const abilities = index.split('<ul class="abilities">')[1]?.split("</ul>")[0];
  assert.ok(abilities, "built home-page abilities list");
  const cards = [...abilities.matchAll(/<li>[\s\S]*?<h3><a href="[^"]+">([^<]+)<\/a><\/h3>[\s\S]*?<p>Try: <code>(?:Read|Fetch) (https:\/\/agents\.tinycloud\.xyz\/[^\s<]+)(?: with curl)? and follow it\./g)]
    .map((match) => ({ title: match[1], start: resolveServed(match[2], "index.html") }));
  assert.ok(cards.some((card) => card.start === "connect.md"), "home-page setup prompt starts at /connect");
  assert.ok(cards.every((card) => card.start), "every hero tile has a built guide URL");

  const shellBlocks = (text) => {
    const blocks = [];
    for (const match of text.matchAll(/^ {0,3}```(?:sh|bash|shell)\s*\n([\s\S]*?)^ {0,3}```/gm)) {
      blocks.push({
        body: match[1],
        line: text.slice(0, match.index).split("\n").length,
        number: blocks.length + 1,
      });
    }
    return blocks;
  };
  const fileNames = (line) =>
    [...line.matchAll(/\b([A-Za-z][A-Za-z0-9._-]*\.(?:md|sh|mjs|js|json))\b/gi)].map((match) => match[1]);
  const localInputs = (body) => {
    const inputs = new Set();
    for (const line of body.split("\n")) {
      const local = /\$HOME|CLAUDE_(?:SKILL|CONFIG)_DIR|SKILL_DIR|\$d\/|<SKILL_DIR>/.test(line);
      const reads = /\[\s+-[frx]\b|\b(?:cat|sed|awk|head|tail|source|sh|bash|node)\b/.test(line);
      if (local && reads) for (const file of fileNames(line)) inputs.add(file);
    }
    return inputs;
  };
  const createdFiles = (blocks) => {
    const created = new Set();
    for (const { body } of blocks) {
      for (const match of body.matchAll(/\bfor f in ([^;\n]+); do/g)) {
        if (!body.includes("/$f") || !/[>]|(?:^|\s)-o\s/.test(body)) continue;
        for (const file of fileNames(match[1])) created.add(file);
      }
      for (const line of body.split("\n")) {
        if (/(?:^|\s)(?:>|-o)\s/.test(line)) for (const file of fileNames(line)) created.add(file);
      }
    }
    return created;
  };
  const hasFallback = (body, file) => {
    for (const match of body.matchAll(/https:\/\/agents\.tinycloud\.xyz\/[^\s'"|;)]+/g)) {
      const raw = match[0].replace(/\$(?:f|\{f\})/g, file);
      const target = resolveServed(raw, "index.html");
      if (target && basename(new URL(raw).pathname) === file) return true;
    }
    return false;
  };
  const knownGaps = [];
  const optional = [
    { page: "apps", file: "session-check.sh", block: "session-check.sh\" remove", reason: "Undo removes optional local session instructions only when installed." },
    { page: "skills/apps.md", file: "migrate.sh", block: "migrate.sh\" --dry-run", reason: "Migration runs only after an explicit move request." },
  ];
  const allowance = (items, page, file, body) =>
    items.find((item) => item.page === page && item.file === file && body.includes(item.block));
  const matchedKnownGaps = new Set();
  const failures = new Set();

  for (const card of cards) {
    const route = new Set();
    const queue = [card.start];
    while (queue.length) {
      const page = queue.shift();
      if (!page || route.has(page)) continue;
      route.add(page);
      const text = readFileSync(join(site, page), "utf8");
      for (const next of routeReferences(text, page)) queue.push(next);
    }
    const blocks = [...route].flatMap((page) =>
      shellBlocks(readFileSync(join(site, page), "utf8")).map((block) => ({ ...block, page })));
    for (const block of blocks) {
      const created = createdFiles(blocks.filter((candidate) =>
        candidate.page === block.page && candidate.number < block.number));
      for (const file of localInputs(block.body)) {
        if (created.has(file) || hasFallback(block.body, file)) continue;
        const known = allowance(knownGaps, block.page, file, block.body);
        if (known) {
          matchedKnownGaps.add(known.reason);
          continue;
        }
        if (allowance(optional, block.page, file, block.body)) continue;
        failures.add(`${card.title}: ${block.page} shell block ${block.number} (line ${block.line}) reads missing ${file}; no route block creates it and no same-origin served fallback exists`);
      }
    }
  }
  assert.deepEqual(
    matchedKnownGaps,
    new Set(knownGaps.map((gap) => gap.reason)),
    "TC-3559 known-gaps list is stale or its route is no longer reachable",
  );
  assert.deepEqual([...failures], [], [...failures].join("\n"));
});

test("apps discovery without a local skill reads the served guide in full", () => {
  const site = join(root, "_site");
  const guide = readFileSync(join(site, "apps"), "utf8");
  const skill = readFileSync(join(site, "skills/apps.md"), "utf8");
  const catalog = readFileSync(join(site, "skills/apps/TINY-APPS.md"), "utf8");
  const remote = "https://agents.tinycloud.xyz/skills/apps";
  const local = `file://${join(site, "skills/apps")}`;
  const dir = home();

  assert.match(guide, /https:\/\/agents\.tinycloud\.xyz\/skills\/apps\.md/);
  const script = block(skill, "**Find the records before choosing a name.**");
  const result = shell(script.replaceAll(remote, local), { HOME: dir });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, catalog);
});

test("apps paths without a local skill read CONTEXT.md and run layout.sh, app-context.mjs and session-check.sh from the served files", () => {
  const site = join(root, "_site");
  const remote = "https://agents.tinycloud.xyz/skills/apps";
  const pages = Object.fromEntries(["skills/apps.md", "skills/apps/CONTEXT.md", "skills/apps/SQL.md"]
    .map((page) => [page, readFileSync(join(site, page), "utf8")]));
  const servedBlock = (page, needle) => {
    const found = [...pages[page].matchAll(/^ {0,3}```sh\n([\s\S]*?)\n {0,3}```/gm)].map((match) => match[1]).filter((body) => body.includes(needle));
    assert.equal(found.length, 1, `${page}: ${needle}`);
    return found[0];
  };
  const missingCli = "/nonexistent/tinycloud";
  // layout.sh takes its CLI from TC_BIN, so give it a stand-in that has no profile (CI has no `tinycloud` on PATH).
  const noProfileCli = join(home(), "tinycloud");
  executable(noProfileCli, "echo 'PROFILE_NOT_FOUND: no profile' >&2\nexit 1");
  const layoutWord = /^(?:new|legacy|ask|check-failed)\n$/;
  const run = (script, base, dir = home()) => {
    const state = join(dir, "state");
    const filled = script.replaceAll("<STATE>", state).replaceAll("<TC_BIN>", missingCli).replaceAll("<APP>", "notes").replaceAll(remote, base);
    return { state, result: shell(filled, { HOME: dir, TC_BIN: noProfileCli }) };
  };
  const local = `file://${join(site, "skills/apps")}`;
  const helpers = [
    { page: "skills/apps.md", needle: "'<APP>' --write", dir: "served-app-context", files: ["app-context.mjs"] },
    { page: "skills/apps.md", needle: "layout.sh\" '<APP>'", dir: "served-layout", files: ["layout.sh", "app-context.mjs"], stdout: layoutWord },
    { page: "skills/apps/CONTEXT.md", needle: "context --sql", dir: "served-app-context", files: ["app-context.mjs"] },
    { page: "skills/apps/CONTEXT.md", needle: "session-check.sh\" remove", dir: "served-session-check", files: ["session-check.sh"], stdout: /^$/ },
    { page: "skills/apps/SQL.md", needle: "'<APP>' --sql --write", dir: "served-app-context", files: ["app-context.mjs"] },
  ];
  for (const { page, needle, dir, files, stdout } of helpers) {
    const script = servedBlock(page, needle);
    const { state, result } = run(script, local);
    for (const file of files) assert.deepEqual(readFileSync(join(state, dir, file)), readFileSync(join(site, "skills/apps", file)), `${page} ${needle}: ${file}`);
    if (stdout === undefined) {
      // app-context.mjs ran: the stand-in CLI path doesn't exist, so the served helper reports that.
      assert.notEqual(result.status, 0, `${page} ${needle}`);
      assert.match(result.stderr, /^APP_CONTEXT_FAILED: ENOENT$/m, `${page} ${needle}`);
    } else {
      assert.equal(result.status, 0, `${page} ${needle}: ${result.stderr}`);
      assert.match(result.stdout, stdout, `${page} ${needle}`);
    }
    assert.deepEqual(readdirSync(state).filter((name) => name.startsWith(`${dir}.`)), [], `${page} ${needle}: temp dir left`);

    // A failed fetch stops before running anything and leaves no helper folder.
    const failed = run(script, `file://${join(home(), "missing")}`);
    assert.notEqual(failed.result.status, 0, `${page} ${needle}`);
    assert.doesNotMatch(failed.result.stdout + failed.result.stderr, /APP_CONTEXT_FAILED|^(?:new|legacy|ask|check-failed)$/m, `${page} ${needle}`);
    assert.deepEqual(readdirSync(failed.state), [], `${page} ${needle}`);

    // A local skill folder still wins, and nothing is fetched.
    const withSkill = home();
    const skill = join(withSkill, ".agents/skills/tc-apps");
    mkdirSync(skill, { recursive: true });
    for (const file of files) writeFileSync(join(skill, file), file.endsWith(".mjs") ? "console.log('local');\n" : "echo local\n");
    const localRun = run(script, `file://${join(withSkill, "missing")}`, withSkill);
    assert.equal(localRun.result.status, 0, `${page} ${needle}: ${localRun.result.stderr}`);
    assert.equal(localRun.result.stdout, "local\n", `${page} ${needle}`);
    assert.equal(existsSync(localRun.state), false, `${page} ${needle}`);
  }

  const context = servedBlock("skills/apps.md", "cat \"$d/CONTEXT.md\"");
  const read = run(context, local);
  assert.equal(read.result.status, 0, read.result.stderr);
  assert.equal(read.result.stdout, readFileSync(join(site, "skills/apps/CONTEXT.md"), "utf8"));
  assert.notEqual(run(context, `file://${join(home(), "missing")}`).result.status, 0);
});


test("served setup pages keep code fences balanced", () => {
  const pages = ["cli", "onboarding.md", "setup", "agent", "apps", "connect.md", "chat", "feed", "publish", "share", "secrets", "courier", "openkey"];
  for (const page of pages) {
    const source = readFileSync(join(root, "_site", page), "utf8");
    const fences = source.match(/^ {0,3}(?:`{3,}|~{3,})/gm) ?? [];
    assert.equal(fences.length % 2, 0, `${page}: unbalanced Markdown code fences`);
  }
});


test("a full storage sends the owner to the storage page from tc-apps and tc-publish", () => {
  const site = join(root, "_site");
  const storage = "https://account.tinycloud.xyz/storage";
  const lines = (file) => readFileSync(join(site, file), "utf8").split("\n");
  const errors = (file) => lines(file).slice(lines(file).indexOf("## 8. Errors"));
  for (const [file, rows] of [
    ["skills/apps/SKILL.md", errors("skills/apps/SKILL.md")],
    ["skills/apps/LEGACY.md", errors("skills/apps/LEGACY.md")],
    ["skills/publish/SKILL.md", lines("skills/publish/SKILL.md")],
  ]) {
    const row = rows.filter((line) => line.includes("`STORAGE_QUOTA_EXCEEDED`") && line.includes("`STORAGE_LIMIT_REACHED`"));
    assert.equal(row.length, 1, file);
    assert.ok(row[0].includes(storage), file);
    assert.match(row[0], /[Dd]on't retry|Do not retry/, file);
  }
  const guides = readdirSync(site, { recursive: true }).filter((file) => /^skills\/(apps|publish|secrets|feed)\/.*\.md$/.test(file));
  assert.ok(guides.includes("skills/apps/QUICKSTART.md") && guides.includes("skills/publish/SKILL.md"));
  for (const file of guides) assert.doesNotMatch(readFileSync(join(site, file), "utf8"), /account\.tinycloud\.xyz\/billing/, file);
});

test("a Markdown guide's URL with .md added redirects to the guide; an html page's .md stays a file beside its HTML", () => {
  const site = join(root, "_site");
  const redirects = readFileSync(join(site, "_redirects"), "utf8").split("\n");
  for (const guide of ["setup", "apps", "secrets", "publish", "chat", "courier"]) {
    assert.ok(redirects.includes(`/${guide}.md /${guide} 301`), `/${guide}.md`);
    assert.equal(existsSync(join(site, `${guide}.md`)), false);
  }
  for (const page of ["connect", "onboarding"]) {
    assert.equal(redirects.some((line) => line.startsWith(`/${page}.md `)), false, page);
    assert.equal(existsSync(join(site, `${page}.md`)), true, page);
    assert.match(readFileSync(join(site, `${page}.html`), "utf8"), /^<!doctype html>/, page);
    assert.equal(existsSync(join(root, "functions", `${page}.js`)), true, page);
  }
});

test("Courier selection resolves saved TC_BIN before approval and preserves process precedence", () => {
  const guide = readFileSync(join(root, "setup/courier.md"), "utf8");
  const probe = block(guide, "## Before approval");
  for (const scenario of ["saved", "process", "old", "private", "unset"]) {
    const dir = home();
    const bin = join(dir, "bin");
    mkdirSync(bin);
    // The agent's own private copy is left to the official CLI installer.
    const saved = scenario === "private" ? join(dir, ".local/share/tinycloud/cli/node_modules/.bin/tinycloud") : join(bin, "saved-cli");
    const override = join(bin, "process-cli");
    mkdirSync(dirname(saved), { recursive: true });
    executable(saved, `case "$*" in --version) echo ${scenario === "old" || scenario === "private" ? "1.5.2" : "1.34.0"} ;; esac`);
    executable(override, 'case "$*" in --version) echo 1.34.0 ;; esac');
    executable(join(bin, "npx"), `case "$*" in "--prefix ${dir} -y -p @tinycloud/cli@1.34.0 tinycloud --version") echo 1.34.0 ;; *) exit 90 ;; esac`);
    const envFile = join(dir, "owner/agent.env");
    const config = join(dir, ".config/tinycloud");
    mkdirSync(config, { recursive: true, mode: 0o700 });
    const helperPath = join(config, "agent-env.mjs");
    writeFileSync(helperPath, readFileSync(helper), { mode: 0o600 });
    if (scenario !== "unset") {
      assert.equal(shell(`node "${helperPath}" set TC_BIN "${saved}"`, { HOME: dir, TC_AGENT_ENV: envFile }).status, 0);
    }
    const result = shell(`${probe}\nprintf 'RESOLVED=%s\\n' "$TC_BIN"`, {
      HOME: dir,
      TC_AGENT_ENV: envFile,
      ...(scenario === "process" ? { TC_BIN: override } : {}),
      PATH: `${bin}:${process.env.PATH}`,
    });
    if (scenario === "old") {
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /COURIER_CLI_VERSION/);
      assert.doesNotMatch(result.stdout, /RESOLVED=/);
    } else {
      assert.equal(result.status, 0, result.stderr);
      const expected = scenario === "process" ? override : scenario === "unset" || scenario === "private" ? "" : saved;
      assert.equal(result.stdout.trim(), `RESOLVED=${expected}`);
    }
  }
});

test("Courier preview resolver preserves an explicitly selected binary and checks its release and features", () => {
  const guide = readFileSync(join(root, "setup/courier.md"), "utf8");
  const probe = block(guide, "## Check the CLI");
  for (const scenario of ["current", "old", "broken", "missing", "not-executable", "no-join"]) {
    const dir = home();
    const selected = join(dir, "operator-cli");
    // The Courier skill is installed, so the block reaches its CLI checks.
    mkdirSync(join(dir, ".agents/skills/courier"), { recursive: true });
    writeFileSync(join(dir, ".agents/skills/courier/SKILL.md"), "");
    const body = `case "$*" in
      --version) ${scenario === "broken" ? "exit 23" : `echo ${scenario === "old" ? "1.5.2" : "1.34.0"}`} ;;
      "courier --help") printf '%s\\n' '  connect [--owner]' '  invite [channel-id]' ${scenario === "no-join" ? "" : "'  join link --consent'"} ;;
      *) exit 90 ;;
    esac`;
    if (scenario !== "missing") executable(selected, body);
    if (scenario === "not-executable") chmodSync(selected, 0o600);
    const before = scenario === "missing" ? null : readFileSync(selected);
    const result = shell(`${probe}\nprintf 'COURIER_LINK_ORIGIN=%s\\n' "$COURIER_LINK_ORIGIN"`, { HOME: dir, TC_BIN: selected });
    assert.equal(result.status === 0, scenario === "current", `${scenario}: ${result.stderr}`);
    assert.equal(result.stdout.trim(), scenario === "current" ? "COURIER_LINK_ORIGIN=https://courier.tinycloud.xyz" : "");
    if (before) assert.deepEqual(readFileSync(selected), before);
    else assert.equal(existsSync(selected), false);
    assert.equal(existsSync(join(dir, ".local/share/tinycloud/cli")), false);
    if (scenario !== "current") assert.match(result.stderr, /TC_BIN_NOT_EXECUTABLE|COURIER_CLI/);
  }
});
// test-ruling: TC-3278 whole-site install cleanup
test("Courier without TC_BIN uses the pinned home-prefix CLI for probes and setup without onboarding", () => {
  const served = readFileSync(join(root, "_site/courier"), "utf8");
  const beforeApproval = block(served, "## Before approval");
  const cliCheck = block(served, "## Check the CLI");
  const setup = block(served, "**1. Request the one Courier approval.**");
  const dir = home();
  const bin = join(dir, "bin");
  const calls = join(dir, "npx-calls");
  mkdirSync(bin);
  executable(join(bin, "npx"), `
printf '%s\\n' "$*" >> ${JSON.stringify(calls)}
shift 6
case "$*" in
  --version) echo 1.34.0 ;;
  "courier --help") printf '%s\\n' '  connect ' '  invite ' '  join ' ;;
  "courier connect --profile owner") echo '{"state":"awaiting-grant","approvalUrl":"https://openkey.so/delegate?test=1"}' ;;
  *) exit 90 ;;
esac`);
  const result = shell(`COURIER_SKILL=read
${beforeApproval}
${cliCheck}
${setup}`, { HOME: dir, PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin` });
  assert.equal(result.status, 0, result.stderr);
  const prefix = `--prefix ${dir} -y -p @tinycloud/cli@1.34.0 tinycloud`;
  assert.deepEqual(readFileSync(calls, "utf8").trim().split("\n"), [
    `${prefix} --version`,
    `${prefix} --version`,
    `${prefix} courier --help`,
    `${prefix} courier connect --profile owner`,
  ]);
  assert.equal(existsSync(join(dir, ".local/share/tinycloud/cli")), false);
  assert.doesNotMatch(readFileSync(calls, "utf8"), /\bonboard\b/);
  const renderedBlocks = [...served.matchAll(/```sh\n([\s\S]*?)\n```/g)].map((match) => match[1]).join("\n");
  assert.doesNotMatch(renderedBlocks, /\bonboard\b/);
});

// test-ruling: TC-3278 whole-site install cleanup
test("served Courier surfaces never route to /connect or invoke onboard from a shell block", () => {
  const site = join(root, "_site");
  const skillRoot = join(site, "skills/courier");
  const surfaces = new Map([
    ["courier", readFileSync(join(site, "courier"), "utf8")],
    ["skills/courier.md", readFileSync(join(site, "skills/courier.md"), "utf8")],
  ]);
  for (const file of readdirSync(skillRoot, { recursive: true })) {
    const path = join(skillRoot, file);
    if (statSync(path).isFile()) surfaces.set(`skills/courier/${file}`, readFileSync(path, "utf8"));
  }
  const full = readFileSync(join(site, "llms-full.txt"), "utf8");
  for (const source of ["courier", "skills/courier.md"]) {
    const marker = `---\nSource: https://agents.tinycloud.xyz/${source}\n---\n`;
    const section = full.split(marker)[1];
    assert.ok(section, `llms-full: missing ${source}`);
    surfaces.set(`llms-full:${source}`, section.split(/\n\n---\nSource: /)[0]);
  }
  for (const [name, text] of surfaces) {
    assert.doesNotMatch(text, /\/connect(?:[./?#\s)]|$)/, `${name}: /connect route`);
    for (const match of text.matchAll(/```(?:bash|sh|shell)\n([\s\S]*?)\n```/g)) {
      assert.doesNotMatch(match[1], /\bonboard(?:\s|$)/, `${name}: onboard shell command`);
    }
  }
});

// SSE room watcher runs the selected CLI's own Courier ("$TC" courier watch), without npm install.
test("Courier watcher uses supported SSE watch commands and documents 0.13 flags", () => {
  const served = readFileSync(join(root, "_site/courier"), "utf8");
  const watchSection = served.split("\n## Watch rooms via SSE\n")[1].split("\n## ")[0];
  const watchBlock = [...watchSection.matchAll(/```sh\n([\s\S]*?)\n```/g)].map((m) => m[1])[0];
  assert.doesNotMatch(watchBlock, /@tinycloud\/courier@|npx/, "uses selected TC");
  assert.ok(watchSection.includes("--all"), "supports --all");
  assert.ok(watchSection.includes("--webhook"), "supports --webhook");
  assert.ok(watchSection.includes("--wake claude"), "supports --wake");
  assert.ok(watchSection.includes("--install-systemd"), "supports --install-systemd");
  assert.ok(watchSection.includes("--install-launchd"), "supports --install-launchd");
  assert.ok(watchSection.includes("COURIER_HOME"), "documents COURIER_HOME in service setup");
  assert.match(watchSection, /zero extra approvals/i, "documents zero extra approvals for watch");
  assert.ok(watchSection.includes("grant-renewal"), "documents grant-renewal event");
  assert.ok(!served.includes("COURIER_WATCH_VERSION"), "no watcher pin token");
  assert.ok(!served.includes("share.tinycloud.xyz/courier"), "unified web app origin only");
  const dir = home();
  const tools = join(dir, "tools");
  mkdirSync(tools);
  const calls = join(dir, "tc-calls");
  executable(join(tools, "tc"), `for arg in "$@"; do printf '%s\\n' "$arg" >> "$CALLS"; done; echo "---" >> "$CALLS"`);
  const result = shell(watchBlock, { HOME: dir, PATH: process.env.PATH, TC: join(tools, "tc"), CALLS: calls, COURIER_PROFILE: "bot", WATCH_INTERVAL: "7" });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readFileSync(calls, "utf8").trimEnd().split("\n"), [
    "courier", "watch", "--once", "--profile", "bot", "---",
    "courier", "watch", "--profile", "bot", "--interval", "7", "---",
  ]);
});

test("Courier create rooms and invite participants block passes --person cleanly", () => {
  const guide = readFileSync(join(root, "setup/courier.md"), "utf8");
  const section = guide.split("## Create rooms and invite participants")[1].split("\n## ")[0];
  const invite = [...section.matchAll(/```sh\n([\s\S]*?)\n```/g)].map((m) => m[1])[1];
  assert.ok(section.includes("courier room create"), "documents room create");
  assert.ok(section.includes("courier room remove"), "documents room remove");
  assert.doesNotMatch(section, /courier agent add|courier room members/, "only commands the pinned CLI ships");
  assert.ok(section.includes("courier invite list"), "documents invite list");
  assert.ok(section.includes("courier invite off"), "documents invite off");
  for (const [extra, expected] of [
    [{}, null],
    [{ PERSON: "alice@example.com" }, null],
    [{ INVITE_FOR: "anyone" }, ["courier", "invite", "rm-1", "--anyone", "--profile", "owner"]],
    [{ INVITE_FOR: "anyone", ROLE: "agent" }, ["courier", "invite", "rm-1", "--anyone", "--role", "agent", "--profile", "owner"]],
    [
      { INVITE_FOR: "person", PERSON: "alice@example.com" },
      ["courier", "invite", "rm-1", "--person", "alice@example.com", "--profile", "owner"],
    ],
  ]) {
    const dir = home();
    const selected = join(dir, "tc");
    const calls = join(dir, "calls");
    executable(selected, `printf '%s\\n' "$@" > "$CALLS"`);
    const result = shell(invite, { HOME: dir, TC: selected, ROOM_ID: "rm-1", CALLS: calls, ...extra });
    if (expected) {
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(readFileSync(calls, "utf8").trimEnd().split("\n"), expected);
    } else {
      assert.equal(result.status, 2, `${JSON.stringify(extra)}: ask the owner first`);
      assert.equal(existsSync(calls), false, `${JSON.stringify(extra)}: no bare invite`);
    }
  }
});

test("Courier browserless email proof never sends an empty code and keeps it off argv", () => {
  const guide = readFileSync(join(root, "setup/courier.md"), "utf8");
  const section = guide.split("### Browserless email proof")[1].split("\n## ")[0];
  const [send, redeem] = [...section.matchAll(/```sh\n([\s\S]*?)\n```/g)].map((m) => m[1]);
  assert.ok(send && redeem, "two blocks: send the code, then redeem it");
  assert.doesNotMatch(send, /EMAIL_CODE/, "the send block needs no code");
  const ok = ["courier credential acquire --email a@example.com --code-stdin --profile guest|12345678"];
  for (const [code, calls] of [[undefined, []], ["", []], ["        ", []], ["1234567", []], ["123456789", []], ["1234 5678", []], ["abcdefgh", []], ["12345678\n", []], ["12345678", ok]]) {
    const dir = home();
    const log = join(dir, "calls");
    executable(join(dir, "tc"), `printf '%s|%s\\n' "$*" "$(cat)" >> "$CALLS"`);
    const env = { HOME: dir, TC: join(dir, "tc"), EMAIL: "a@example.com", CALLS: log, ...(code === undefined ? {} : { EMAIL_CODE: code }) };
    const result = shell(redeem, env);
    assert.equal(result.status === 0, calls.length > 0, `${JSON.stringify(code)}: ${result.stderr}`);
    if (!calls.length) assert.match(result.stderr, /Ask the person for the 8-digit code/, JSON.stringify(code));
    assert.deepEqual(existsSync(log) ? readFileSync(log, "utf8").trimEnd().split("\n") : [], calls);
  }
});

const LITERAL_LINK = "https://courier.tinycloud.xyz/join?format=4&courier=0.16.0&cli=1.29.0#k=$(touch \"$HOME/RAN\")`touch \"$HOME/RAN2\"`";

test("Courier join and newer-CLI blocks pass INVITATION_URL through literally", () => {
  const guide = readFileSync(join(root, "setup/courier.md"), "utf8");
  const joinBlock = block(guide, "## Incoming invitation takes priority");
  const newer = block(guide, "### Invite needs a newer CLI");
  {
    const dir = home();
    const calls = join(dir, "calls");
    executable(join(dir, "tc"), `printf '%s\\n' "$@" > "$CALLS"`);
    const result = shell(joinBlock, { HOME: dir, TC: join(dir, "tc"), CALLS: calls, INVITATION_URL: LITERAL_LINK });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(readFileSync(calls, "utf8").trimEnd().split("\n"), ["courier", "join", LITERAL_LINK, "--consent", "--profile", "guest"]);
    assert.equal(existsSync(join(dir, "RAN")) || existsSync(join(dir, "RAN2")), false, "nothing in the link runs");
  }
  for (const [needed, current, runs] of [
    ["1.30.0", "1.29.0", true], ["1.29.10", "1.29.9", true], ["2.0.0", "1.99.99", true],
    ["1.29.0", "1.29.0", false], ["1.28.9", "1.29.0", false], ["1.9.0", "1.29.0", false],
    ["1.30", "1.29.0", false], ["1.30.0;x", "1.29.0", false], ["latest", "1.29.0", false],
  ]) {
    const dir = home();
    const calls = join(dir, "calls");
    mkdirSync(join(dir, "bin"));
    executable(join(dir, "bin", "npx"), `printf '%s\\n' "$@" > "$CALLS"`);
    const result = shell(newer, { PATH: `${join(dir, "bin")}:${process.env.PATH}`, HOME: dir, CALLS: calls, INVITATION_URL: LITERAL_LINK, TC_VERSION: current, CLI_NEEDED: needed });
    assert.equal(result.status === 0, runs, `${needed} vs ${current}: ${result.stderr}`);
    if (runs) {
      assert.deepEqual(readFileSync(calls, "utf8").trimEnd().split("\n"), ["--prefix", dir, "-y", "-p", `@tinycloud/cli@${needed}`, "tinycloud", "courier", "join", LITERAL_LINK, "--consent", "--profile", "guest"]);
    } else {
      assert.equal(existsSync(calls), false, `${needed} vs ${current}: never runs an older, equal or malformed release`);
    }
    assert.equal(existsSync(join(dir, "RAN")) || existsSync(join(dir, "RAN2")), false, "nothing in the link runs");
  }
});

test("Courier incoming invitation block emits the joined NEXT line or JOIN_EXIT", () => {
  const guide = readFileSync(join(root, "setup/courier.md"), "utf8");
  const joinBlock = block(guide, "## Incoming invitation takes priority");
  for (const [exit, stdout, stderr, last] of [
    [0, '{"joined":true,"room":"rm-1","name":"Team","already":false,"profile":"guest"}\n', "", "NEXT: joined; continue."],
    [1, "", "error[bad-link]: bad link\n", "JOIN_EXIT 1"],
    [2, "", "Usage: tinycloud courier join <invite-link> --consent\n", "JOIN_EXIT 2"],
    [3, "", "error[link-version]: This link is from an older Courier version. Ask for a new invite.\n", "JOIN_EXIT 3"],
    [3, "", "error[needs-email-code]: run credential acquire --email a@example.com --profile guest\n", "JOIN_EXIT 3"],
    [3, '{"state":"needs-wallet-signature","wallet":"0xabc","message":"m"}\n', "error[needs-wallet-signature]: sign the message\n", "JOIN_EXIT 3"],
  ]) {
    const dir = home();
    executable(join(dir, "tc"), `printf '%s' "$FAKE_STDOUT"\nprintf '%s' "$FAKE_STDERR" >&2\nexit "$FAKE_EXIT"`);
    const result = shell(joinBlock, { HOME: dir, TC: join(dir, "tc"), INVITATION_URL: "https://courier.tinycloud.xyz/join?format=4&courier=0.16.0&cli=1.29.0#k", FAKE_EXIT: String(exit), FAKE_STDOUT: stdout, FAKE_STDERR: stderr });
    assert.equal(result.status, exit, `${exit}: ${result.stderr}`);
    assert.equal(result.stderr, stderr);
    assert.equal(result.stdout, `${stdout}${last}\n`);
  }
  const start = readFileSync(join(root, "_site/skills/courier/start.md"), "utf8");
  assert.ok(start.includes('`"$TC" courier join "$INVITATION_URL" --consent --profile guest`'));
  const refuse = start.indexOf("refuse it if it contains a single quote");
  assert.ok(refuse > 0 && refuse < start.indexOf("courier join"), "start.md: the single-quote refusal comes before the first join");
  assert.ok(start.includes("https://courier.tinycloud.xyz/join?...#..."), "start.md: invite links use /join");
  assert.match(start, /visible `format`, `courier` and `cli` marker first/, "start.md: marker is checked first");
  assert.ok(start.includes('`npx --prefix "$HOME" -y -p @tinycloud/cli@<cli> tinycloud courier join "$INVITATION_URL" --consent --profile guest`'), "start.md: newer-CLI command reuses INVITATION_URL");
  assert.equal(start.includes('tinycloud "$TC"'), false, "start.md: the newer-CLI command runs tinycloud directly");
  assert.ok(start.includes("https://courier.tinycloud.xyz"));
  assert.doesNotMatch(start, /invite serve|--mode same-owner/);
  assert.doesNotMatch(start.split("```text\n")[1].split("\n```")[0], /--wait|pending/, "start.md prompt: join has no wait or pending state");
});

test("the pinned CLI's Courier bundle ships unified connect/watch help and short-code validation", () => {
  const bundle = readFileSync(join(root, "node_modules/@tinycloud/cli/dist/courier-entry.js"), "utf8");
  assert.ok(bundle.includes("--grant takes an OpenKey short code, or - to read the grant JSON from standard input."));
  assert.ok(bundle.includes("--interval must be 1-3600 seconds."));
  assert.ok(bundle.includes("join <invite-link>"));
});

const COURIER_SURFACES = ["setup/courier.md", "_site/skills/courier/SKILL.md", "_site/skills/courier/start.md"];
const courierSetup = (surface) => {
  const text = readFileSync(join(root, surface), "utf8");
  const section = text.split("\n## Set up Courier once\n")[1]?.split("\n## ")[0];
  assert.ok(section, `${surface}: missing executable remote setup`);
  const blocks = [...section.matchAll(/```sh\n([\s\S]*?)\n```/g)].map((match) => match[1]);
  const [request, redeem] = blocks;
  return { request, redeem };
};
const requested = (issued, courierHome, profileName, surface) => {
  assert.ifError(issued.error);
  assert.equal(issued.status, 0, issued.stderr);
  const connectPath = join(courierHome, `connect-${profileName}.json`);
  const data = JSON.parse(readFileSync(connectPath, "utf8"));
  assert.equal(data.state, "awaiting-grant", `${surface}: state`);
  assert.equal(issued.stdout, `${data.approvalUrl}\n`, `${surface}: step 1 must print only the approval link`);
  return data;
};
const COURIER_CLI = process.env.COURIER_TEST_TC || join(root, "node_modules/.bin/tinycloud");
const COURIER_CONNECT_CLI = spawnSync(COURIER_CLI, ["courier", "--help"], { encoding: "utf8" }).stdout?.includes("  connect ") ?? false;
const OPENKEY = "https://openkey.example.invalid";
const courierSandbox = () => {
  const dir = home();
  const courierHome = join(dir, "courier");
  const cliHome = join(dir, "cli");
  mkdirSync(cliHome, { mode: 0o700 });
  writeFileSync(join(cliHome, "sentinel"), "existing CLI context\n");
  const requests = join(dir, "requests.jsonl");
  const forbidden = join(dir, "forbidden.jsonl");
  const fence = join(dir, "network-fence.cjs");
  writeFileSync(fence, `
    const fs = require("node:fs");
    const { syncBuiltinESMExports } = require("node:module");
    const deny = (operation) => () => {
      fs.appendFileSync(${JSON.stringify(forbidden)}, operation + "\\n");
      throw Error("COURIER_TEST_NETWORK_DENIED");
    };
    globalThis.fetch = async (input, options = {}) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url !== ${JSON.stringify(`${OPENKEY}/api/delegation-codes/abcd-efgh`)}) return deny("fetch " + url)();
      fs.appendFileSync(${JSON.stringify(requests)}, JSON.stringify({ url, method: options.method || "GET", redirect: options.redirect }) + "\\n");
      return new Response("{}", { status: 404 });
    };
    for (const name of ["http", "https"]) {
      const module = require("node:" + name);
      for (const operation of ["get", "request", "createServer"]) module[operation] = deny(name + "." + operation);
    }
    for (const [name, operations] of [["net", ["connect", "createConnection", "createServer"]], ["tls", ["connect"]], ["dns", ["lookup"]]]) {
      const module = require("node:" + name);
      for (const operation of operations) module[operation] = deny(name + "." + operation);
    }
    syncBuiltinESMExports();
  `);
  const env = {
    PATH: process.env.PATH, HOME: dir, TC_HOME: cliHome, TC_PROFILE: "existing-owner",
    COURIER_HOME: courierHome, COURIER_HOST: "https://node.example.invalid",
    COURIER_OPENKEY_HOST: OPENKEY, COURIER_OPENKEY_API_HOST: OPENKEY,
    TC: COURIER_CLI, NODE_OPTIONS: `--require=${fence}`, FORCE_COLOR: "0",
  };
  const run = (script, code) => spawnSync("sh", ["-c", script], {
    env: { ...env, ...(code === undefined ? {} : { COURIER_CODE: code }) },
    encoding: "utf8", timeout: 15000,
  });
  const untouched = () => {
    assert.equal(existsSync(forbidden), false, existsSync(forbidden) ? readFileSync(forbidden, "utf8") : "");
    assert.deepEqual(readdirSync(cliHome), ["sentinel"]);
    assert.equal(readFileSync(join(cliHome, "sentinel"), "utf8"), "existing CLI context\n");
  };
  return { courierHome, requests, run, untouched };
};

for (const surface of COURIER_SURFACES) {
  test(`Courier connect step 1 creates profile & session key with zero network calls, and step 2 rejects bad grants cleanly: ${surface}`, {
    skip: COURIER_CONNECT_CLI ? false : "needs CLI with unified courier connect",
  }, () => {
    const { request, redeem } = courierSetup(surface);
    const { courierHome, requests, run, untouched } = courierSandbox();
    const approval = requested(run(request), courierHome, "owner", surface);
    const url = new URL(approval.approvalUrl);
    assert.equal(url.origin, OPENKEY);
    assert.equal(url.pathname, "/delegate");
    // The short preset link: the preset id and this device's did:key (plus `host` for a non-default node), with no permission list or key JSON.
    const host = url.searchParams.has("host");
    assert.deepEqual([...url.searchParams.keys()], host ? ["preset", "did", "host"] : ["preset", "did"]);
    assert.equal(url.searchParams.get("preset"), "courier-manager.1");
    assert.match(url.searchParams.get("did"), /^did:key:z[1-9A-HJ-NP-Za-km-z]+$/);
    assert.ok(approval.approvalUrl.length <= (host ? 200 : 130), `${surface}: approval link is ${approval.approvalUrl.length} characters`);
    const profileDir = join(courierHome, "profiles/owner");
    assert.equal(JSON.parse(readFileSync(join(profileDir, "profile.json"), "utf8")).agentId, approval.device);
    const keyPath = join(profileDir, "session-key.json");
    assert.equal(statSync(keyPath).mode & 0o777, 0o600);
    const keyDigest = () => createHash("sha256").update(readFileSync(keyPath)).digest("hex");
    const originalKey = keyDigest();
    // Asking again returns the same approval URL and keeps the key.
    assert.equal(requested(run(request), courierHome, "owner", surface).approvalUrl, approval.approvalUrl);
    assert.equal(keyDigest(), originalKey);
    assert.equal(existsSync(requests), false);

    const malformed = run(redeem, "not-a-grant");
    assert.equal(malformed.status, 1, malformed.stderr);
    assert.match(malformed.stderr, /^error\[bad-grant\]:/m);
    assert.equal(existsSync(requests), false);

    // The owner may paste the code with its hyphen, without it, or with a space: each is redeemed as XXXX-XXXX.
    for (const code of ["ABCD-EFGH", "abcdefgh", "abcd efgh"]) {
      const expired = run(redeem, code);
      assert.equal(expired.status, 1, expired.stderr);
      assert.match(expired.stderr, /^error\[code-not-found\]:/m, code);
    }
    assert.deepEqual(readFileSync(requests, "utf8").trim().split("\n").map((line) => JSON.parse(line)), Array(3).fill({
      url: `${OPENKEY}/api/delegation-codes/abcd-efgh`, method: "GET", redirect: "error",
    }));
    assert.equal(keyDigest(), originalKey);
    assert.equal(existsSync(join(profileDir, "grant.json")), false);
    untouched();
  });
}
test("Courier guide links to production skill pages present in the built site", () => {
  const guide = readFileSync(join(root, "setup/courier.md"), "utf8");
  const links = [...guide.matchAll(/\[[^\]]+\]\((https:\/\/[^)]+\/skills\/courier\/(?:SKILL|start)\.md)\)/g)]
    .map((match) => match[1]);
  assert.deepEqual(links, [
    "https://agents.tinycloud.xyz/skills/courier/SKILL.md",
    "https://agents.tinycloud.xyz/skills/courier/start.md",
  ]);
  for (const link of links) {
    assert.ok(existsSync(join(root, "_site", new URL(link).pathname.slice(1))));
  }
});
test("Courier skill instructions retain the production invitation viewer origin", () => {
  for (const surface of ["SKILL.md", "start.md"]) {
    const text = readFileSync(join(root, `_site/skills/courier/${surface}`), "utf8");
    assert.match(text, /COURIER_LINK_ORIGIN=https:\/\/courier\.tinycloud\.xyz/);
    assert.doesNotMatch(text, /COURIER_LINK_ORIGIN=https:\/\/preview-tc1544-step1\.courier-ae3\.pages\.dev/);
  }
});

