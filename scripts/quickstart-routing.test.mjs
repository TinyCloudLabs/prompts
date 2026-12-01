import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("onboarding routes apps, publish and secrets to their QUICKSTART before full-skill details", () => {
  const text = readFileSync(join(root, "_site/onboarding.md"), "utf8");
  const rows = text.split("\n").filter((line) => line.startsWith("|"));
  for (const [goal, skill] of [["Keep records or build a small app", "apps"], ["Publish a page with a link", "publish"], ["Use an API key or other secret", "secrets"]]) {
    const row = rows.find((line) => line.includes(goal));
    assert.ok(row, `missing goal: ${goal}`);
    const links = [...row.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)];
    assert.equal(links[0]?.[2], `https://agents.tinycloud.xyz/skills/${skill}/QUICKSTART.md`, `${skill}: first handoff`);
    assert.ok(links.some(([, label, url]) => /for details/i.test(label) && url === `https://agents.tinycloud.xyz/skills/${skill}.md`), `${skill}: full skill remains available for details`);
    assert.match(readFileSync(join(root, `_site/skills/${skill}/QUICKSTART.md`), "utf8"), /^# .+quickstart/im, `${skill}: served target`);
  }
});
