import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const site = new URL("../_site/", import.meta.url);
const section = (text, heading) => {
  const body = text.split(heading)[1]?.split(/\n#{2,3} /)[0];
  assert.ok(body, `missing ${heading}`);
  return body;
};

for (const path of ["feed", "skills/feed.md", "skills/feed/creating-a-post.md"]) {
  const text = readFileSync(new URL(path, site), "utf8");
  const page = section(text, "### Page\n");
  const decision = section(text, "### Decision\n");

  test(`TC-4107: ${path} marks the page image as required`, () => {
    assert.match(page, /\| `image` \| Required:[^\n]*public[^\n]*`https:\/\/`/i);
  });

  test(`TC-4107: ${path} checks the page image and questions before publishing`, () => {
    const checklist = text.match(/^Before you publish[^\n]+/m)?.[0] ?? "";
    assert.match(checklist, /on a `page`[^;]*`payload\.page\.image`[^;]*`questions`/);
  });

  test(`TC-4107: ${path} explains the page shape gate and plain-card fallback`, () => {
    assert.match(page, /`payload\.page\.image` is a string[^\n]*`payload\.page\.questions` is a list[^\n]*plain card[^\n]*without[^\n]*questions/);
  });

  test(`TC-4107: ${path} distinguishes CLI acceptance from payload rendering`, () => {
    const write = section(text, "## 5. Write a card\n");
    assert.match(write, /`tinycloud feed publish`[^\n]*refuses a card that fails the outer schema \(`INVALID_CARD`, exit 2\) and names each failing field and why/);
    assert.match(write, /drops unknown top-level fields/);
    assert.match(write, /CLI prints warnings starting with "published, but " on stderr and in the JSON `warnings` list/);
    assert.match(write, /A published card may not render as a page, so read the warnings/);
  });

  test(`TC-4107: ${path} identifies the question count as advice rather than enforcement`, () => {
    assert.match(page, /\| `questions` \|[^\n]*Keep it to one to five[^\n]*nothing checks/i);
  });

  test(`TC-4107: ${path} identifies the decision choice count as advice rather than enforcement`, () => {
    assert.match(decision, /two to four choices[^\n]*guideline[^\n]*nothing checks/i);
  });

  test(`TC-4107: ${path} distinguishes decision choices from page options`, () => {
    assert.match(decision, /`choices`, not `options`/);
    assert.match(page, /\| `options` \|/);
  });

  test(`TC-4107: ${path} requires a direct image URL, not an encrypted share viewer`, () => {
    assert.match(page, /URL that returns the image itself/);
    assert.match(page, /browser loads it directly/);
    assert.match(page, /TinyCloud share links don't work here[^\n]*JavaScript to open[^\n]*browser loads this URL as a plain image/);
  });
}
