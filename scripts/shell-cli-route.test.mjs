import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(root, file), "utf8");
const pages = ["onboarding.md", "connect.md", "setup", "cli", ...["claude-code", "codex", "opencode", "gemini-cli", "grok-bot", "cursor", "openclaw", "hermes", "cli"].map((client) => `connect/${client}.md`)];

test("shell entrypoints keep the owner's CLI preference when Node is missing", () => {
  for (const page of pages) {
    const text = read(`_site/${page}`);
    if (text.includes("[Shell rules](https://agents.tinycloud.xyz/connect.md)")) {
      assert.match(text, /Ask the owner to install \[Node\.js 20\+\]\(https:\/\/nodejs\.org\/\)/, page);
      assert.match(text, /hosted MCP only if they prefer it/, page);
      continue;
    }
    assert.match(text, /Node\.js 20 or later/, page);
    assert.match(text, /https:\/\/nodejs\.org\//, page);
    assert.match(text, /existing local Node/, page);
    assert.match(text, /ask the owner to install Node/, page);
    assert.match(text, /hosted MCP only if the owner prefers it/, page);
    assert.match(text, /never plain `npx @tinycloud\/cli`/, page);
  }
});

test("guides and runbooks never run a PATH tc as TinyCloud", () => {
  const files = [
    ...readdirSync(join(root, "_site"), { recursive: true })
      .filter((file) => /\.md$|^[^/.]+$/.test(file) && statSync(join(root, "_site", file)).isFile())
      .map((file) => `_site/${file}`),
    "forward-tests-onboarding.md", "forward-tests-tc-apps.md",
  ];
  for (const file of files) {
    for (const line of read(file).split("\n")) {
      // Warnings about the traffic-control utility are not instructions to execute it.
      if (/\bnever\b|\bnot reliable\b|\bdoes not\b/i.test(line)) continue;
      assert.doesNotMatch(line, /(?:^\s*|`|;\s*|\$\()tc\s+(?:--version|--help|auth|onboard)\b/, `${file}: ${line}`);
      assert.doesNotMatch(line, /`(?:command -v|which) tc(?:;[^`]*)?`/, `${file}: ${line}`);
    }
  }
  for (const file of ["forward-tests-onboarding.md", "forward-tests-tc-apps.md"]) {
    assert.match(read(file), /"\$TC_BIN" --version/, file);
    assert.match(read(file), /iproute2/, file);
  }
});
