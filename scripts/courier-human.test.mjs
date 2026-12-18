import { test } from "node:test";
import assert from "node:assert/strict";
import { onRequest, isBrowserNavigation } from "./courier-human.mjs";

const GUIDE = "# Courier: one link for your agent\n";
const browser = {
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
};
const call = (headers, method = "GET") => onRequest({
  request: new Request("https://agents.tinycloud.xyz/courier", { method, headers }),
  next: async () => new Response(GUIDE, { headers: { "Content-Type": "text/markdown; charset=utf-8" } }),
});

test("a person clicking the guide link is told to pass it to their agent", async () => {
  const res = await call(browser);
  assert.match(res.headers.get("Content-Type"), /^text\/html/);
  const html = await res.text();
  assert.match(html, /This link is for your agent/);
  assert.match(html, /Pass the link you opened to your agent so it can set up Courier/);
  assert.match(html, /Give your agent the link/);
  assert.match(html, /Approve its access/);
  assert.match(html, /Fetch https:\/\/agents\.tinycloud\.xyz\/courier with curl and follow it\. Set up Courier for my requested workflow\./);
  assert.match(html, /href="https:\/\/courier\.tinycloud\.xyz"/);
  assert.match(html, /Read your rooms on courier\.tinycloud\.xyz/);
  assert.doesNotMatch(html, /share\.tinycloud\.xyz\/courier/);
  assert.match(res.headers.get("Vary"), /Sec-Fetch-Dest/);
});

test("agents and tools still get the raw guide", async () => {
  for (const headers of [
    {},
    { Accept: "*/*" },
    { Accept: "text/markdown" },
    { Accept: "text/html" },
    { ...browser, Accept: "text/markdown, text/html;q=0.9" },
    { ...browser, Accept: "text/markdown,text/html" },
    { ...browser, "Sec-Fetch-Dest": "empty", "Sec-Fetch-Mode": "cors" },
    { ...browser, "Sec-Fetch-Dest": "iframe" },
  ]) {
    const res = await call(headers);
    assert.equal(await res.text(), GUIDE, JSON.stringify(headers));
    assert.match(res.headers.get("Content-Type"), /^text\/markdown/);
    assert.match(res.headers.get("Vary"), /Accept/);
  }
});

test("HEAD on a browser navigation has headers and no body", async () => {
  const res = await call(browser, "HEAD");
  assert.match(res.headers.get("Content-Type"), /^text\/html/);
  assert.equal(await res.text(), "");
});

test("the page links back to the preview it is served from", async () => {
  const res = await onRequest({
    request: new Request("https://branch.tinycloud-agents.pages.dev/courier", { headers: browser }),
    next: async () => new Response(GUIDE),
  });
  assert.match(await res.text(), /Fetch https:\/\/branch\.tinycloud-agents\.pages\.dev\/courier with curl/);
  assert.equal(isBrowserNavigation(new Request("https://x/courier", { headers: { "Sec-Fetch-Dest": "document" } })), false);
});
