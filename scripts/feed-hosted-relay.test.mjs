import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { test } from "node:test";

const root = new URL("../", import.meta.url);
for (const path of ["feed", "skills/feed.md", "skills/feed/creating-a-post.md"]) {
  test(`TC-4522: ${path} relays response JSON to a hosted routine and rejects failed HTTP delivery`, async () => {
    const text = readFileSync(new URL(`_site/${path}`, root), "utf8");
    const section = text.split("### Hosted agents")[1]?.split("### ")[0];
    assert.ok(section, "hosted-agent path");
    const match = section.match(/--runner '([^']+)'/);
    assert.ok(match, "runnable argv runner");
    const argv = JSON.parse(match[1]);
    let received;
    let status = 202;
    const server = createServer(async (req, res) => {
      let body = "";
      for await (const chunk of req) body += chunk;
      received = { method: req.method, type: req.headers["content-type"], body };
      res.writeHead(status).end();
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    try {
      const args = argv.slice(1).map((arg) => arg.replace("<ROUTINE_URL>", `http://127.0.0.1:${server.address().port}/routine`));
      const response = '{"responseId":"reply-1","sequence":1,"text":"yes"}\n';
      const send = () => {
        const child = execFile(argv[0], args);
        const done = new Promise((resolve, reject) => child.once("error", reject).once("close", resolve));
        child.stdin.end(response);
        return done;
      };
      assert.equal(await send(), 0);
      assert.deepEqual(received, { method: "POST", type: "application/json", body: response });
      status = 503;
      assert.notEqual(await send(), 0, "HTTP failure must not count as durable acceptance");
    } finally { await new Promise((resolve) => server.close(resolve)); }
    assert.match(section, /unconfirmed/);
    assert.match(section, /responseId/);
    assert.match(section, /--handoff/);
    assert.match(section, /feed responses/);
    assert.doesNotMatch(section, /--webhook/);
  });
}
