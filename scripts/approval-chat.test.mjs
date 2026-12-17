// TC-4542: approval links must reach the owner in agent chat, never a Feed card.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const walk = (dir) => readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? walk(`${dir}/${entry.name}`) : [`${dir}/${entry.name}`]);
// Catch both the one-tap instruction and the misleading --paste-on-a-card workaround.
const unsafe = /codes on cards|approval[^\n.!?]*wait[^\n.!?]*(?:card|inbox|ticket)|(?:put|send|post|place)[^\n.!?]*\blink\b(?:(?!\bnever\b)[^\n.!?])*(?:their own card|on (?:a|the|your) (?:card|board|ticket|Feed post))|chat or their own card|in the chat or on the card/gi;
const findings = (path, text) => [...text.matchAll(unsafe)].map((match) =>
  `${path}:${text.slice(0, match.index).split("\n").length}: ${match[0]}`);
const routes = ["standard/blocks.md", "setup/courier.md", "skills/tinycloud-feed/SKILL.md", "skills/tinycloud-feed/creating-a-post.md"];
const feedRoutes = new Set(["standard/blocks.md", "skills/tinycloud-feed/SKILL.md", "skills/tinycloud-feed/creating-a-post.md", "feed", "skills/feed.md", "skills/feed/SKILL.md", "skills/feed/creating-a-post.md"]);
const noPlainCard = /never (?:(?:put (?:them|raw approval links|live one-tap links) )?on a (?:plain )?card)\b/i;

test("authored guides do not route approval links to cards, boards, tickets or inboxes", () => {
  const paths = [...walk("setup"), ...walk("skills"), ...walk("apps"), ...walk("standard")].filter((path) => path.endsWith(".md"));
  assert.deepEqual(paths.flatMap((path) => findings(path, read(path))), []);
});

test("bundled-skill overlays do not reintroduce a card approval fallback", () => {
  assert.deepEqual(findings("scripts/build-site.mjs", read("scripts/build-site.mjs")), []);
});

for (const path of routes) {
  test(`${path} routes initial/live approvals to agent chat and forbids raw links on plain cards`, () => {
    const text = read(path);
    assert.match(text, /(?:only|in) (?:the |a |your )?private (?:agent )?chat\b/i);
    assert.match(text, /(?:no|without|don't have)[^\n.]*chat[^\n.]*stop[^\n.]*ask[^\n.]*owner[^\n.]*open (?:a chat|one), without sending the link\b/i);
    assert.match(text, noPlainCard);
    if (feedRoutes.has(path)) {
      assert.match(text, /payload\.sitrep/i);
      assert.match(text, /codeExpected/i);
      assert.match(text, /openkey\.so\/delegate/i);
    }
  });
}

test("built guides and installed-skill downloads preserve chat-only approval routing", () => {
  const work = mkdtempSync("/var/tmp/tc-4542-site-");
  try {
    const repo = join(work, "repo");
    cpSync(root, repo, { recursive: true, filter: (src) => src === root || dirname(src) !== root || ![".git", "_site", "node_modules"].includes(basename(src)) });
    symlinkSync(join(root, "node_modules"), join(repo, "node_modules"));
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(CF_PAGES.*|SITE_URL)$/.test(key)));
    execFileSync(process.execPath, [join(repo, "scripts/build-site.mjs")], { env, stdio: "pipe" });
    for (const path of ["feed", "skills/feed.md", "skills/feed/SKILL.md", "skills/feed/creating-a-post.md", "courier", "skills/courier/SKILL.md", "skills/courier/start.md", "onboarding.md", "skills/cli/AUTH.md"]) {
      const text = readFileSync(join(repo, "_site", path), "utf8");
      assert.deepEqual(findings(path, text), [], path);
      assert.match(text, /(?:only|in) (?:the |a |your )?private (?:agent )?chat\b/i, path);
      assert.match(text, /(?:no|without|don't have)[^\n.]*chat[^\n.]*stop[^\n.]*ask[^\n.]*owner[^\n.]*open (?:a chat|one), without sending the link\b/i, path);
      assert.match(text, noPlainCard, path);
      if (feedRoutes.has(path)) {
        assert.match(text, /payload\.sitrep/i, path);
        assert.match(text, /"codeExpected":\s*true/, path);
        assert.match(text, /https:\/\/openkey\.so\/delegate/, path);
      }
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
