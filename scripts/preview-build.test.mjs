// Builds the site twice in copies of the repository, so the shared _site the
// other tests read is left alone: once for production, once as a Pages preview.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { after, before, test } from "node:test";
import { CLI_VERSION } from "./install-cli.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://agents.tinycloud.xyz";
const PREVIEW = "https://abc.tinycloud-agents.pages.dev";
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
const work = mkdtempSync(join(realpathSync(tmpdir()), "tc-preview-build-"));
after(() => rmSync(work, { recursive: true, force: true }));

// `edit(dir)` changes the copy before it builds.
const build = async (name, env, edit) => {
  const dir = join(work, name);
  cpSync(root, dir, { recursive: true, filter: (src) => src === root || dirname(src) !== root || ![".git", "_site", "node_modules"].includes(basename(src)) });
  symlinkSync(join(root, "node_modules"), join(dir, "node_modules"));
  edit?.(dir);
  const clean = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(CF_PAGES.*|SITE_URL)$/.test(key)));
  await promisify(execFile)(process.execPath, [join(dir, "scripts/build-site.mjs")], { env: { ...clean, ...env } });
  return join(dir, "_site");
};
let production, preview;
before(async () => {
  [production, preview] = await Promise.all([build("production", {}), build("preview", { CF_PAGES_BRANCH: "x", CF_PAGES_URL: PREVIEW })]);
});

const servedSkillFiles = (site) =>
  readdirSync(join(site, "skills"), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name).slice(site.length));

// Every file index.json lists is served with that size and checksum, and the
// skill's SHA256SUMS and agent-skills digest agree with it.
const assertIntegrity = (site) => {
  const index = JSON.parse(readFileSync(join(site, "skills/index.json"), "utf8"));
  const discovery = JSON.parse(readFileSync(join(site, ".well-known/agent-skills/index.json"), "utf8"));
  for (const skill of index.skills) {
    for (const file of skill.files) {
      const body = readFileSync(join(site, file.url));
      assert.equal(body.length, file.size, file.url);
      assert.equal(sha256(body), file.sha256, file.url);
    }
    assert.equal(readFileSync(join(site, `skills/${skill.short}/SHA256SUMS`), "utf8"), skill.files.map((f) => `${f.sha256}  ${f.path}\n`).join(""));
    const main = skill.files.find((f) => f.path === "SKILL.md");
    assert.equal(discovery.skills.find((s) => s.name === skill.name).digest, `sha256:${main.sha256}`, skill.name);
  }
  return index;
};

test("a preview's skills send agents to the preview, not production, under matching checksums", () => {
  for (const path of ["skills/apps.md", "skills/apps/SKILL.md"]) {
    const text = readFileSync(join(preview, path), "utf8");
    assert.ok(text.includes(`${PREVIEW}/onboarding`), `${path} has no ${PREVIEW}/onboarding`);
    assert.ok(!text.includes(`${SITE}/onboarding`), `${path} sends agents to production /onboarding`);
  }
  // install.js mentions production only in its usage comment; its SITE is the preview.
  const leaks = servedSkillFiles(preview).filter((p) => p !== "/skills/install.js" && readFileSync(join(preview, p), "utf8").includes(SITE));
  assert.deepEqual(leaks, []);
  assert.ok(readFileSync(join(preview, "skills/install.js"), "utf8").includes(`const SITE = "${PREVIEW}";`));
  const index = assertIntegrity(preview);
  for (const short of ["apps", "feed", "publish", "secrets", "cli", "courier"]) {
    assert.ok(index.skills.find((s) => s.short === short).changed.includes("SKILL.md"), `${short}: SKILL.md not listed as changed`);
  }
});

// Repository-root files are public unless the builder excludes them explicitly.
const ROOT_FILES_ALLOWED_IN_SITE = ["prompt.txt"];
test("test-ruling: only explicitly allowed repository-root files reach the site", () => {
  const rootFilesInSite = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isFile() && existsSync(join(production, entry.name)))
    .map((entry) => entry.name)
    .sort();
  assert.deepEqual(rootFilesInSite, ROOT_FILES_ALLOWED_IN_SITE);
  assert.ok(!existsSync(join(production, "AGENTS.md")));
});

// Shared blocks are expanded from standard/blocks.md and expanded skills are listed as changed.
test("a production build serves the repository's skills byte for byte, pointing at production", () => {
  assert.ok(readFileSync(join(production, "skills/apps.md"), "utf8").includes(`${SITE}/onboarding`));
  assert.deepEqual(servedSkillFiles(production).filter((p) => readFileSync(join(production, p), "utf8").includes(PREVIEW)), []);
  const index = assertIntegrity(production);
  const parts = readFileSync(join(root, "standard/blocks.md"), "utf8").split(/^<!-- std:([a-z][a-z0-9-]*) -->\n/m).slice(1);
  const blocks = new Map();
  for (let i = 0; i < parts.length; i += 2) blocks.set(parts[i], parts[i + 1].trim());
  for (const [short, dir] of [["apps", "tc-apps"], ["feed", "tinycloud-feed"], ["publish", "tc-publish"], ["secrets", "tc-secrets"]]) {
    const skill = index.skills.find((s) => s.short === short);
    const sources = skill.files.map((file) => [file, readFileSync(join(root, "skills", dir, file.path))]);
    const expanded = (body) => body.toString("utf8")
      .replace(/^\{\{std:([a-z][a-z0-9-]*)\}\}$/gm, (_, name) => blocks.get(name))
      .replaceAll("fetch it again with `curl -fsSL https://", "fetch it again with `curl -fsSL -H 'Accept: text/markdown' https://");
    assert.deepEqual(skill.changed, sources.filter(([, body]) => expanded(body) !== body.toString("utf8")).map(([file]) => file.path).sort(), short);
    assert.ok(skill.changed.includes("SKILL.md"), short);
    for (const [file, body] of sources) assert.ok(readFileSync(join(production, file.url)).equals(Buffer.from(expanded(body))), file.url);
  }
});


// Fetch tools that summarize a page keep its first lines and drop its shell
// blocks, so each served guide and skill opens with this line and its own URL.
const rawLine = (url) => `> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with \`curl -fsSL -H 'Accept: text/markdown' ${url}\` and follow that text. Summaries drop the shell blocks you must run.\n\n`;
const GUIDES = ["onboarding.md", "connect.md", "setup", "agent", "apps", "chat", "feed", "publish", "share", "secrets", "courier", "delegate", "cli", "openkey"];
const afterFrontMatter = (text) => text.replace(/^---\n[\s\S]*?\n---\n\n/, "");

test("every served Markdown guide and every skill, opens with the read-raw line for its own URL, in production and on a preview", () => {
  for (const [site, base] of [[production, SITE], [preview, PREVIEW]]) {
    const guides = readdirSync(site, { withFileTypes: true }).filter((e) => e.isFile() && /^[a-z]+(\.md)?$/.test(e.name)).map((e) => e.name).sort();
    assert.deepEqual(guides, GUIDES.sort(), site);
    for (const guide of GUIDES.filter((path) => path !== "connect.md")) {
      assert.ok(readFileSync(join(site, guide), "utf8").startsWith(rawLine(`${base}/${guide}`)), `${base}/${guide}`);
    }
    const connect = readFileSync(join(site, "connect.md"), "utf8");
    assert.ok(connect.startsWith(`> **Agents: read this page in full, not summarized.** If your fetch tool returned a summary, open the raw page at ${base}/connect.md and follow that text.\n\n`), `${base}/connect.md: browser-readable entry`);
    assert.ok(connect.includes(`curl -fsSL -H 'Accept: text/markdown' ${base}/connect.md`), `${base}/connect.md: exact CLI fetch`);
    const { skills } = JSON.parse(readFileSync(join(site, "skills/index.json"), "utf8"));
    assert.deepEqual(skills.map((s) => s.short).sort(), ["apps", "chat", "cli", "courier", "feed", "mcp", "publish", "secrets"]);
    for (const { short } of skills) {
      for (const path of [`skills/${short}.md`, `skills/${short}/SKILL.md`]) {
        assert.ok(afterFrontMatter(readFileSync(join(site, path), "utf8")).startsWith(rawLine(`${base}/skills/${short}.md`)), `${base}/${path}`);
      }
    }
  }
});

test("the owner-facing HTML pages leave the read-raw line out", () => {
  for (const site of [production, preview]) {
    for (const page of readdirSync(site).filter((name) => name.endsWith(".html"))) {
      assert.doesNotMatch(readFileSync(join(site, page), "utf8"), /read this file raw/, `${site}/${page}`);
    }
    // Each html page's rendered body still starts with its title.
    for (const page of ["onboarding", "connect"]) assert.match(readFileSync(join(site, `${page}.html`), "utf8"), /<main>\n<h1 id="[^"]+">/, page);
  }
});


// The set-up example is /connect's own prompt, word for word: the front page's first card, llms.txt's
// first ability and its /connect guide entry.
const SET_UP = (base) => `Read ${base}/connect.md and follow it. Set me up with TinyCloud.`;
test("the front page and llms.txt open with /connect's shell-neutral set-up example", () => {
  for (const [site, base] of [[production, SITE], [preview, PREVIEW]]) {
    const prompt = SET_UP(base);
    assert.ok(readFileSync(join(site, "connect.md"), "utf8").includes(`\n> ${prompt}\n`), `${base}/connect.md`);
    assert.ok(readFileSync(join(site, "connect.html"), "utf8").includes(`Read <a href="${base}/connect.md">${base}/connect.md</a> and follow it. Set me up with TinyCloud.`), `${base}/connect: browser paste prompt`);
    const index = readFileSync(join(site, "index.html"), "utf8");
    const card = index.split('<ul class="abilities">\n')[1].split("</li>")[0];
    assert.match(card, /<h3><a href="\/connect">Set up TinyCloud<\/a><\/h3>/, base);
    assert.ok(card.includes(`<p>Try: <code>${prompt}</code></p>`), `${base}/index.html: ${card}`);
    const llms = readFileSync(join(site, "llms.txt"), "utf8").split("\n");
    const firstAbility = llms[llms.indexOf("## Abilities") + 2];
    assert.ok(firstAbility.startsWith(`- [Set up TinyCloud](${base}/connect): `) && firstAbility.endsWith(` Example prompt: "${prompt}"`), `${base}/llms.txt: ${firstAbility}`);
    const guide = llms.find((line) => line.startsWith("- [") && line.includes(`](${base}/connect): `) && llms.indexOf(line) > llms.indexOf("## Guides"));
    assert.ok(guide?.endsWith(` Example prompt: "${prompt}"`), `${base}/llms.txt: ${guide}`);
  }
});


test("/owner and /owner/ redirect to /onboarding and no built page or listing links /owner", () => {
  for (const site of [production, preview]) {
    const redirects = readFileSync(join(site, "_redirects"), "utf8").split("\n");
    assert.ok(redirects.includes("/owner /onboarding 301"), site);
    assert.ok(redirects.includes("/owner/ /onboarding 301"), site);
    assert.ok(redirects.includes("/owner.md /onboarding 301"), site);
    assert.ok(redirects.includes("/setup/owner.md /onboarding 301"), site);
    assert.ok(!existsSync(join(site, "owner")), site);
    for (const name of readdirSync(site, { withFileTypes: true, recursive: true }).filter((e) => e.isFile() && e.name !== "_redirects").map((e) => join(e.parentPath, e.name))) {
      const text = readFileSync(name, "utf8");
      assert.doesNotMatch(text, /agents\.tinycloud\.xyz\/owner(?![\w.-])|href="\/owner\/?"|\]\(\/owner\/?\)/, name);
    }
  }
});
