import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// The Feed ask box sends a direct message that `feed watch` prints as kind `direct_message` (CLI 1.16.0).
// The guide must teach agents to answer it once, on the card it came with or on a new card, and must leave
// the rule for every other `message` (a comment) as it was.
const site = new URL("../_site/", import.meta.url);
const NEEDS = "needs CLI 1.16.0";

for (const path of ["feed", "skills/feed.md", "skills/feed/creating-a-post.md"]) {
  const text = readFileSync(new URL(path, site), "utf8");
  const section = text.split("### Direct messages")[1]?.split(/\n#{2,3} /)[0];

  test(`${path}: names the CLI that prints a direct message`, () => {
    assert.ok(section, "missing ### Direct messages");
    assert.match(text, new RegExp(`### Direct messages \\(${NEEDS}\\)`));
    assert.match(text, new RegExp(`- \`direct_message\`:[^\\n]*${NEEDS}`));
    assert.match(section, /Older CLIs don't print this kind: update the CLI \(§1\)/);
  });

  test(`${path}: the event line is valid JSON with the fields the watcher prints`, () => {
    const line = section.match(/```json\n([^\n]+)\n```/)?.[1];
    assert.ok(line, "no event line");
    const event = JSON.parse(line);
    assert.equal(event.kind, "direct_message");
    for (const key of ["messageId", "text", "createdAt", "sequence", "cardId", "revision", "issuanceId", "responseId"]) assert.ok(key in event, key);
    assert.match(section, /`cardId`, `revision`, `issuanceId` and `responseId` \(the same as `messageId`\) are there only when the message was attached to a card/);
  });

  test(`${path}: a direct message is answered, once, on its card or on a new update card`, () => {
    assert.match(section, /not a comment on a card/);
    assert.match(section, /It is not a comment, and it takes no acknowledgement or outcome record\./);
    assert.match(section, /\*\*With `cardId`:\*\* reply on that card with the block under "Reply to a comment"[^\n]*`responseId` is the `replyTo`/);
    assert.match(section, /\*\*Without `cardId`:\*\* publish one new `update` card \(§5\) that answers it, with a new `cardId`/);
    assert.match(section, /Answer each `messageId` once\./);
    assert.match(section, /don't answer a message you already answered/);
  });

  test(`${path}: every other message is still a comment, and the handling steps defer to the new section`, () => {
    assert.match(text, /Treat any other `message` as a comment\./);
    assert.match(text, /- `message`: a comment on a card, which answers nothing\./);
    assert.match(text, /A `direct_message` is the exception: handle it as under Direct messages below, with no acknowledgement\./);
    assert.match(text, /3\. \*\*A comment:\*\* reply to it \(below\)\./);
  });
}
