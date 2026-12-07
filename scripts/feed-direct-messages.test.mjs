import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// The Feed ask box sends a direct message that `feed watch` prints as kind `direct_message` (CLI 1.16.0, provisional).
// The guide must teach agents to answer it once, found by messageId, on the card its copy
// is on, or on a new card when no copy is found, and must leave the rule for every
// other `message` (a comment) as it was.
const site = new URL("../_site/", import.meta.url);
const NEEDS = "needs CLI 1.16.0";

for (const path of ["feed", "skills/feed.md", "skills/feed/creating-a-post.md"]) {
  const text = readFileSync(new URL(path, site), "utf8");
  const section = text.split("### Direct messages")[1]?.split(/\n## /)[0];

  test(`${path}: names the CLI that prints a direct message`, () => {
    assert.ok(section, "missing ### Direct messages");
    assert.match(text, new RegExp(`### Direct messages \\(${NEEDS}\\)`));
    assert.match(text, new RegExp(`- \`direct_message\`:[^\\n]*${NEEDS}`));
    assert.match(section, /Older CLIs don't print this kind: update the CLI \(§1\)/);
  });

  test(`${path}: the event line is valid JSON with no sequence, marked as subject to the CLI release`, () => {
    const line = section.match(/```json\n([^\n]+)\n```/)?.[1];
    assert.ok(line, "no event line");
    const event = JSON.parse(line);
    assert.equal(event.kind, "direct_message");
    for (const key of ["messageId", "text", "sender", "createdAt", "cardId", "revision", "issuanceId", "responseId"]) assert.ok(key in event, key);
    assert.ok(!("sequence" in event));
    assert.match(section, /The fields below are subject to the CLI release/);
    assert.match(section, /`sender` is the owner's DID/);
    assert.doesNotMatch(section, /verified|signed/i);
  });

  test(`${path}: a direct message is found by messageId, and a line without cardId doesn't mean the copy won't arrive`, () => {
    assert.match(section, /`cardId`, `revision`, `issuanceId` and `responseId` appear only when the copy on a card was found/);
    assert.match(section, /a line without them doesn't mean the copy won't arrive/);
    assert.match(section, /Find a direct message by `messageId`; it has no `sequence`\./);
    assert.match(section, /It is not a comment, and it takes no acknowledgement or outcome record; your reply is the outcome\./);
  });

  test(`${path}: reply on the message's card when its copy is there, else one new update card; answer once`, () => {
    assert.match(section, /2\. When you reply, look again in `responses\.jsonl` for a line whose `responseId` is the `messageId`\. If there is one, reply on its card; the `replyTo` is that `responseId`\./);
    assert.match(section, /3\. If there is none, publish one new `update` card \(§5\) that answers it, with a new `cardId`, whether or not you have other cards\. Don't reply on another card\./);
    assert.match(section, /4\. Answer each `messageId` once\./);
    assert.doesNotMatch(section, /latest card|first card exists|only while/);
  });

  test(`${path}: every other message is still a comment, and the handling steps defer to the new section`, () => {
    assert.match(text, /Treat any other `message` as a comment\./);
    assert.match(text, /- `message`: a comment on a card, which answers nothing\./);
    assert.match(text, /A `direct_message` is the exception: handle it as under Direct messages below, with no acknowledgement\./);
    assert.match(text, /3\. \*\*A comment:\*\* reply to it \(below\)\./);
  });

  // Runs the guide's own reply block against a stand-in `tinycloud` and recorded files.
  const runBlock = (responses, cards) => {
    const dir = mkdtempSync(join(tmpdir(), "tc-dm-reply-"));
    try {
      const block = section.match(/```sh\n(tinycloud[\s\S]*?)\n```/)[1];
      writeFileSync(join(dir, "tinycloud"), `#!/bin/sh\ncase "$*" in *"feed list"*) cat ${JSON.stringify(join(dir, "list.json"))} ;; *"feed publish"*) cp "$6" ${JSON.stringify(join(dir, "published.json"))} ;; esac\n`, { mode: 0o755 });
      writeFileSync(join(dir, "list.json"), JSON.stringify(cards));
      writeFileSync(join(dir, "responses.jsonl"), responses.map((r) => JSON.stringify(r)).join("\n"));
      writeFileSync(join(dir, "reply.txt"), "the answer\n");
      const script = block.replaceAll("<TOKEN>", "t").replaceAll("<messageId>", "m1").replace(/^tinycloud --profile 'feed-t' feed publish --agent 't' --file card.json$/m, "tinycloud publish --agent t --file card.json");
      const out = spawnSync("/bin/sh", ["-c", script], { cwd: dir, env: { PATH: `${dir}:${process.env.PATH}` }, encoding: "utf8" });
      let published = null;
      try { published = JSON.parse(readFileSync(join(dir, "card.json"), "utf8")); } catch {}
      return { status: out.status, stderr: out.stderr, published };
    } finally { rmSync(dir, { recursive: true, force: true }); }
  };
  const card = (cardId) => ({ cardId, revision: 1, issuanceId: `${cardId}-r1`, payload: {} });

  test(`${path}: the reply block replies on the card its echo is on, matched by responseId`, () => {
    const out = runBlock([{ responseId: "x", cardId: "a", sequence: 1 }, { responseId: "m1", cardId: "b", sequence: 1 }], [card("a"), card("b"), card("c")]);
    assert.equal(out.status, 0, out.stderr);
    assert.equal(out.published.cardId, "b");
    assert.equal(out.published.revision, 2);
    assert.equal(out.published.payload.replies[0].replyTo, "m1");
  });

  test(`${path}: the reply block stops with no card change when no line holds the message, even if cards exist`, () => {
    const none = runBlock([{ responseId: "x", cardId: "a", sequence: 1 }, { sequence: 1, kind: "direct_message", messageId: "m1" }], [card("c"), card("a")]);
    assert.notEqual(none.status, 0);
    assert.match(none.stderr, /No card holds this message: publish one new update card/);
    assert.equal(none.published, null);
  });
}
