import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

// The Feed ask box sends a direct message that `feed watch` prints as kind `direct_message` (CLI 1.16.0). The guide must teach agents to look up the message's copy on a
// card in the responses database, answer on that card (plain card: next revision and `payload.replies`; typed card:
// a new update carrying `payload.sitrepThread`), publish one new update card when no copy exists, never post a card
// because a read failed, and leave the rule for every other `message` (a comment) as it was.
const site = new URL("../_site/", import.meta.url);
const NEEDS = "needs CLI 1.16.0";

for (const path of ["feed", "skills/feed.md", "skills/feed/creating-a-post.md"]) {
  const text = readFileSync(new URL(path, site), "utf8");
  const section = text.split("### Direct messages")[1]?.split(/\n## /)[0];

  test(`${path}: names the CLI that prints a direct message, and the webhook type`, () => {
    assert.ok(section, "missing ### Direct messages");
    assert.match(text, new RegExp(`### Direct messages \\(${NEEDS}\\)`));
    assert.match(text, new RegExp(`- \`direct_message\`:[^\\n]*${NEEDS}`));
    assert.match(text, /reaches a runner as its raw JSON line, with `kind` `direct_message`; in a signed webhook envelope its `type` is `tinycloud\.feed\.direct_message` and `data` is that line\./);
    assert.match(section, /Only `feed watch` prints it: the unified `tinycloud watch` does not, so keep the `feed watch` command above for your feed\./);
    assert.doesNotMatch(section, /subject to the CLI release/);
  });

  test(`${path}: the event line is valid JSON with no sequence, and the echo fields come together`, () => {
    const line = section.match(/```json\n([^\n]+)\n```/)?.[1];
    assert.ok(line, "no event line");
    const event = JSON.parse(line);
    assert.equal(event.kind, "direct_message");
    for (const key of ["messageId", "text", "sender", "createdAt", "responseId", "cardId", "revision", "issuanceId"]) assert.ok(key in event, key);
    assert.ok(!("sequence" in event));
    assert.match(section, /`sender` is the owner's DID/);
    assert.doesNotMatch(section, /verified|signed/i);
    assert.match(section, /`responseId` \(the same as `messageId`\), `cardId`, `revision` and `issuanceId` come together, and only when the copy on a card was seen/);
    assert.match(section, /The line has no `sequence`; find a direct message by `messageId`\./);
  });

  test(`${path}: no acknowledgement, replies only through feed publish, a read error is not "no match", and the space matches the watch`, () => {
    assert.match(section, /It is not a comment, and it takes no acknowledgement or outcome record; your reply is the outcome\. Reply only with `feed publish`/);
    assert.match(section, /not in `responses\.jsonl` \(the CLI doesn't write that file\)/);
    assert.match(section, /`--space applications` is the space the connect step \(§3\) and `feed watch` use here\. If `feed watch` runs under another profile or with another `--space` \(a delegated profile, say\), use that same `--profile` and `--space` in these commands, `feed list` and `feed publish`\./);
    assert.match(section, /A command that fails is a read error, not "no match": stop, wait, run it again, and don't post a new card for it\./);
    assert.doesNotMatch(section, /feed message/);
  });

  test(`${path}: the owner's question is answered, after the messageId is checked for safe characters`, () => {
    assert.match(section, /1\. Answer it: do what it asks, or answer its question\./);
    assert.match(section, /Before you put the `messageId` into any command, check that it has only letters, digits, `_` and `-`; if it has anything else, stop and tell the owner\. Replace `<messageId>`:\n\n```sh/);
  });

  test(`${path}: plain and typed replies, the unclear publish, the no-copy card and answer-once are worded as ruled`, () => {
    assert.match(section, /A plain card: the current revision of that same `cardId`, with the next `revision`, a new `issuanceId`, everything else and every earlier reply kept, and your reply appended to `payload\.replies` with `replyTo` the `messageId`\. A `post` card becomes a `thread` with its first reply\./);
    assert.match(section, /A typed card \(its `payload\.sitrep` is present\): a new `update` card, `dm-reply-<messageId>`, that carries `payload\.sitrepThread`\. TinyCloud One attaches it to the card the message was on, by that card's `cardId`, `revision` and `issuanceId`, and doesn't show it on its own\. Your reply is an `officer` message with `kind` and `id` from that card's `payload\.sitrep\.record`, and no `replyTo`/);
    assert.match(section, /If `feed publish` ends with no clear success or failure \(a timeout, a dropped connection\), run this block again: it publishes the saved `reply-<messageId>\.json` unchanged, and publishing the same card again changes nothing\. Don't rebuild the reply or post a new card for it\. If `feed publish` refuses the card \(a clear error\), read the error, delete `reply-<messageId>\.json`, fix the cause and run the block again\./);
    assert.match(section, /4\. If the block stops with `NO_ECHO` \(zero rows\), no card holds the message: save one new standalone `update` card \(§5, `needsResponse` `false`\) as `reply-<messageId>\.json` with `cardId` `dm-reply-<messageId>`, publish it as in §6 with that file, and only when it publishes add the `messageId` to `answered\.txt`\. Do this whether or not you have other cards\./);
    assert.match(section, /5\. Answer each `messageId` once\. `answered\.txt` in your working folder holds one full `messageId` per line, added only after `feed publish` succeeded; skip a line whose `messageId` is there\./);
  });

  test(`${path}: every other message is still a comment, and the handling steps defer to the new section`, () => {
    assert.match(text, /Treat any other `message` as a comment\./);
    assert.match(text, /- `message`: a comment on a card, which answers nothing\./);
    assert.match(text, /A `direct_message` is the exception: handle it as under Direct messages below, with no acknowledgement\./);
    assert.match(text, /3\. \*\*A comment:\*\* reply to it \(below\)\./);
  });

  // Runs the guide's lookup block, then its reply block once per entry of `publishes` ("ok" or "fail"), in one folder,
  // against a stand-in `tinycloud` that answers each command from fixtures. lookup: what the responses-database query
  // prints ("fail" makes it exit 1); parent: the card_json the output-database query returns for the card holding the copy.
  const run = ({ lookup, parent, list = [], reply = "the answer", label = "Weight tracker", publishes = ["ok"], answered, replies, afterRound }) => {
    const dir = mkdtempSync(join(tmpdir(), "tc-dm-reply-"));
    try {
      const bin = join(dir, "bin");
      mkdirSync(bin);
      const fixture = (name, value) => writeFileSync(join(dir, name), typeof value === "string" ? value : JSON.stringify(value));
      fixture("lookup.json", lookup === "fail" ? "" : { columns: ["card_id", "revision", "issuance_id"], rows: lookup, rowCount: lookup.length });
      fixture("parent.out", { columns: ["card_json"], rows: parent ? [[JSON.stringify(parent)]] : [], rowCount: parent ? 1 : 0 });
      fixture("list.json", list);
      fixture("calls", "");
      fixture("published.log", "");
      if (answered !== undefined) fixture("answered.txt", answered);
      writeFileSync(join(bin, "tinycloud"), `#!/bin/sh
echo "$*" >> ${JSON.stringify(join(dir, "calls"))}
case "$*" in
  *"sql query"*feed_responses_*) ${lookup === "fail" ? 'echo "boom" >&2; exit 1' : `cat ${JSON.stringify(join(dir, "lookup.json"))}`} ;;
  *"sql query"*feed_output_*) cat ${JSON.stringify(join(dir, "parent.out"))} ;;
  *"feed list"*) cat ${JSON.stringify(join(dir, "list.json"))} ;;
  *"feed publish"*)
    [ "$(cat ${JSON.stringify(join(dir, "mode"))})" = fail ] && { echo "publish error" >&2; exit 1; }
    while [ $# -gt 0 ]; do [ "$1" = --file ] && f=$2; shift; done
    cat "$f" >> ${JSON.stringify(join(dir, "published.log"))}; echo >> ${JSON.stringify(join(dir, "published.log"))} ;;
esac
`, { mode: 0o755 });
      const blocks = [...section.matchAll(/```sh\n([\s\S]*?)\n```/g)].map((m) => m[1].replaceAll("<TOKEN>", "t").replaceAll("<messageId>", "m1").replaceAll("<LABEL>", label));
      assert.equal(blocks.length, 2, "the lookup block and the reply block");
      const sh = (block) => spawnSync("/bin/sh", ["-c", block], { cwd: dir, env: { PATH: `${bin}:${process.env.PATH}` }, encoding: "utf8" });
      const lookupResult = sh(blocks[0]);
      const results = publishes.map((mode, i) => {
        fixture("mode", mode);
        writeFileSync(join(dir, "reply.txt"), `${i === 0 ? reply : (replies?.[i] ?? reply)}\n`);
        const result = sh(blocks[1]);
        afterRound?.(dir, i);
        return result;
      });
      const optional = (name) => { try { return readFileSync(join(dir, name), "utf8"); } catch { return null; } };
      const published = optional("published.log").split("\n").filter(Boolean).map((line) => JSON.parse(line));
      const saved = optional("reply-m1.json");
      return { lookup: lookupResult, replies: results, reply: results[0], published: published.at(-1) ?? null, publishedAll: published, saved: saved && JSON.parse(saved), answered: optional("answered.txt"), calls: optional("calls") };
    } finally { rmSync(dir, { recursive: true, force: true }); }
  };
  const plain = (cardId, revision, extra = {}) => ({ cardId, revision, issuanceId: `${cardId}-r${revision}`, kind: "update", needsResponse: false, title: "T", body: "B", urgency: 0, createdAt: "2026-12-07T10:00:00Z", payload: { render: "post", priority: 5, summary: "S", ...extra } });

  test(`${path}: the lookup is the lead's query, parameterised with the messageId and the payload type`, () => {
    const out = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1), list: [plain("a", 1)] });
    assert.equal(out.lookup.status, 0, out.lookup.stderr);
    const call = out.calls.split("\n").find((line) => line.includes("feed_response_payloads"));
    assert.ok(call.includes("SELECT r.card_id, r.revision, r.issuance_id FROM feed_responses r JOIN feed_response_payloads p ON p.response_id = r.response_id WHERE r.response_id = ? AND p.payload_type = ?"));
    assert.ok(call.includes(`--db xyz.tinycloud.tinychat/feed/feed_responses_t --space applications --params ["m1","feed.direct_message"] --json`), call);
  });

  test(`${path}: a plain card gets its reply as the next revision of the matched card's current revision, and answered.txt is written after the publish`, () => {
    const out = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1), list: [plain("b", 9), plain("a", 2, { replies: [{ text: "earlier", at: "2026-12-07T10:05:00Z", replyTo: "c9" }] })] });
    assert.equal(out.reply.status, 0, out.reply.stderr);
    assert.equal(out.published.cardId, "a");
    assert.equal(out.published.revision, 3);
    assert.equal(out.published.issuanceId, "a-r3");
    assert.equal(out.published.payload.render, "thread");
    assert.equal(out.published.payload.summary, "S");
    assert.deepEqual(out.published.payload.replies.map((r) => [r.text, r.replyTo]), [["earlier", "c9"], ["the answer", "m1"]]);
    assert.match(out.published.payload.replies[1].at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    assert.deepEqual(out.saved, out.published);
    assert.equal(out.answered, "m1\n");
  });

  test(`${path}: a card that is already a thread stays a thread, and any other render is left as it is`, () => {
    const thread = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1), list: [{ ...plain("a", 2), payload: { render: "thread", replies: [{ text: "x", at: "2026-12-07T10:05:00Z" }] } }] });
    assert.equal(thread.published.payload.render, "thread");
    assert.equal(thread.published.payload.replies.length, 2);
    const other = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1), list: [plain("a", 1, { render: "page" })] });
    assert.equal(other.published.payload.render, "page");
  });

  test(`${path}: a typed card gets a new non-actionable update with the required fields, dm-reply-<messageId>, and sitrepThread from the echoed row`, () => {
    const parent = plain("ask-1", 2, { sitrep: { record: { kind: "ask", id: "q-17" } }, agent: { kind: "claude" } });
    const newer = plain("ask-1", 3, { sitrep: { record: { kind: "task", id: "other" } } });
    const out = run({ lookup: [["ask-1", 2, "ask-1-r2"]], parent, list: [newer], label: "A".repeat(50) });
    assert.equal(out.reply.status, 0, out.reply.stderr);
    const card = out.published;
    assert.equal(card.cardId, "dm-reply-m1");
    assert.equal(card.revision, 1);
    assert.equal(card.issuanceId, "dm-reply-m1-r1");
    assert.equal(card.kind, "update");
    assert.equal(card.needsResponse, false);
    assert.ok(Number.isFinite(card.urgency));
    assert.match(card.createdAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    assert.ok(!("sitrep" in card.payload));
    assert.deepEqual(card.payload.agent, { kind: "claude" });
    const thread = card.payload.sitrepThread;
    assert.equal(thread.version, 1);
    assert.deepEqual(thread.parent, { cardId: "ask-1", revision: 2, issuanceId: "ask-1-r2" });
    assert.equal(thread.message.side, "officer");
    assert.equal(thread.message.kind, "ask");
    assert.equal(thread.message.id, "q-17");
    assert.equal(thread.message.from, "A".repeat(40));
    assert.equal(thread.message.text, "the answer");
    assert.ok(!("replyTo" in thread.message));
    assert.match(thread.message.messageId, /^\d{8}T\d{9}Z-[0-9a-f]{32}$/);
    assert.equal(thread.message.messageId.split("-")[0], thread.message.at.replace(/[-:.]/g, ""));
    assert.equal(thread.message.at, new Date(thread.message.at).toISOString());
    assert.equal(out.answered, "m1\n");
  });

  test(`${path}: answered.txt is written only after feed publish succeeds, and a retry publishes the saved JSON, not a new card`, () => {
    const out = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1), list: [plain("a", 1)], publishes: ["fail", "ok"], replies: [null, "a different reply"] });
    assert.notEqual(out.replies[0].status, 0);
    assert.equal(out.replies[1].status, 0, out.replies[1].stderr);
    assert.equal(out.publishedAll.length, 1);
    assert.equal(out.published.payload.replies.at(-1).text, "the answer");
    assert.deepEqual(out.published, out.saved);
    assert.equal(out.answered, "m1\n");
    assert.equal(out.calls.split("\n").filter((line) => line.includes("feed_output")).length, 1);
    assert.equal(out.calls.split("\n").filter((line) => line.includes("feed list")).length, 1);
    const failedOnly = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1), list: [plain("a", 1)], publishes: ["fail"] });
    assert.equal(failedOnly.answered, null);
    assert.ok(failedOnly.saved);
    assert.equal(failedOnly.published, null);
  });

  test(`${path}: after a refused publish, deleting the saved file gets a fresh build that is published and recorded`, () => {
    const out = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1), list: [plain("a", 1)], publishes: ["fail", "ok"], replies: [null, "a fixed reply"], afterRound: (dir, i) => { if (i === 0) rmSync(join(dir, "reply-m1.json")); } });
    assert.notEqual(out.replies[0].status, 0);
    assert.equal(out.replies[1].status, 0, out.replies[1].stderr);
    assert.equal(out.publishedAll.length, 1);
    assert.deepEqual(out.published.payload.replies.map((r) => r.text), ["a fixed reply"]);
    assert.deepEqual(out.saved, out.published);
    assert.equal(out.answered, "m1\n");
    assert.equal(out.calls.split("\n").filter((line) => line.includes("feed list")).length, 2);
  });

  test(`${path}: a message already in answered.txt is not answered again, matched by the whole line`, () => {
    const out = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1), list: [plain("a", 1)], answered: "x\nm1\n" });
    assert.equal(out.reply.status, 3);
    assert.match(out.reply.stderr, /ALREADY_ANSWERED/);
    assert.equal(out.published, null);
    const prefix = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1), list: [plain("a", 1)], answered: "m10\nm11\n" });
    assert.equal(prefix.reply.status, 0, prefix.reply.stderr);
    assert.equal(prefix.answered, "m10\nm11\nm1\n");
  });

  test(`${path}: zero rows stops with NO_ECHO and publishes nothing, even when the agent has other cards`, () => {
    const out = run({ lookup: [], parent: null, list: [plain("a", 1), plain("b", 1)] });
    assert.equal(out.lookup.status, 0);
    assert.equal(out.reply.status, 4);
    assert.match(out.reply.stderr, /NO_ECHO: publish one new update card/);
    assert.equal(out.published, null);
    assert.equal(out.answered, null);
    assert.doesNotMatch(out.calls, /feed publish/);
  });

  test(`${path}: a failed lookup is a read error: the block stops, publishes nothing and doesn't read the card`, () => {
    const out = run({ lookup: "fail", parent: plain("a", 1), list: [plain("a", 1)] });
    assert.notEqual(out.lookup.status, 0);
    assert.notEqual(out.reply.status, 0);
    assert.equal(out.published, null);
    assert.equal(out.answered, null);
    assert.doesNotMatch(out.calls, /feed_output|feed publish/);
  });

  test(`${path}: a reply over 1000 characters, or on a link card, publishes nothing and records nothing`, () => {
    const long = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1), list: [plain("a", 1)], reply: "x".repeat(1001) });
    assert.notEqual(long.reply.status, 0);
    assert.equal(long.published, null);
    assert.equal(long.answered, null);
    const link = run({ lookup: [["a", 1, "a-r1"]], parent: plain("a", 1, { render: "link", url: "https://example.com" }), list: [plain("a", 1, { render: "link", url: "https://example.com" })] });
    assert.notEqual(link.reply.status, 0);
    assert.equal(link.published, null);
    assert.equal(link.answered, null);
  });
}
