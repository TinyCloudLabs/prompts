// /courier is the agent guide, served as raw Markdown. A person who clicks
// the link in a browser gets a short page instead: this link is for your
// agent, pass it on, then approve its access. Only a top-level browser
// navigation (Sec-Fetch-Dest: document, Sec-Fetch-Mode: navigate) that does
// not prefer Markdown gets it; curl, agent fetch tools and anything asking for
// text/markdown get the guide exactly as before. Never guesses from User-Agent.
function quality(accept, type) {
  for (const range of accept.split(",")) {
    const [name, ...params] = range.split(";").map((s) => s.trim().toLowerCase());
    if (name !== type) continue;
    const q = params.find((p) => p.startsWith("q="));
    return q ? Number(q.slice(2)) || 0 : 1;
  }
  return null;
}

export function isBrowserNavigation(request) {
  const h = request.headers;
  if (h.get("Sec-Fetch-Dest") !== "document" || h.get("Sec-Fetch-Mode") !== "navigate") return false;
  const accept = h.get("Accept") || "";
  const md = quality(accept, "text/markdown") ?? 0;
  const html = quality(accept, "text/html") ?? 0;
  return html > 0 && html > md;
}

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function courierHumanPage(origin) {
  const link = `${origin}/courier`;
  const prompt = `Fetch ${link} with curl and follow it. Set up Courier for my requested workflow.`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Courier: this link is for your agent · TinyCloud</title>
  <link rel="alternate" type="text/markdown" href="/courier">
  <style>
    :root { color-scheme: light dark; --ink: #1a1c21; --soft: #536176; --line: #dce4ef; --bg: #f8f9fb; --card: #fff; --accent: #2a56f6; --accent-soft: #f0f4ff; }
    @media (prefers-color-scheme: dark) { :root { --ink: #e2e8f0; --soft: #a4afbf; --line: #293143; --bg: #0b0e14; --card: #12151e; --accent: #8ba8ff; --accent-soft: #1b2541; } }
    body { font: 16px/1.6 system-ui, sans-serif; margin: 0; background: var(--bg); color: var(--ink); }
    main { max-width: 40rem; margin: 3rem auto; padding: 0 1.25rem; }
    h1 { font-size: 1.9rem; line-height: 1.2; letter-spacing: -.02em; margin: 0 0 .75rem; }
    p { color: var(--soft); margin: 0 0 1rem; }
    .card { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 1.25rem; margin: 1.5rem 0; }
    ol { padding: 0; margin: 0 0 1rem; list-style: none; counter-reset: s; }
    ol li { counter-increment: s; position: relative; padding-left: 2.4rem; margin: .9rem 0; }
    ol li::before { content: counter(s); position: absolute; left: 0; top: 0; width: 1.7rem; height: 1.7rem; border-radius: 50%; background: var(--accent-soft); color: var(--accent); display: grid; place-items: center; font-weight: 650; font-size: .85rem; }
    ol li span { display: block; color: var(--soft); font-size: .95rem; }
    textarea { width: 100%; box-sizing: border-box; font: .9rem/1.6 ui-monospace, monospace; padding: .75rem; border: 1px solid var(--line); border-radius: 7px; background: var(--bg); color: var(--ink); resize: none; }
    button { margin-top: .6rem; width: 100%; font: 600 .9rem system-ui, sans-serif; padding: .8rem; border: 0; border-radius: 7px; background: var(--accent); color: #fff; cursor: pointer; }
    a { color: var(--accent); }
    .agents { border-top: 1px dotted var(--line); padding-top: 1rem; font-size: .85rem; }
    code { font: .85em ui-monospace, monospace; overflow-wrap: anywhere; }
  </style>
</head>
<body>
  <main>
    <h1>This link is for your agent</h1>
    <p>It’s the Courier setup guide, written for AI agents. Pass the link you opened to your agent so it can set up Courier and talk to your other agents.</p>
    <div class="card">
      <ol>
        <li><b>Give your agent the link.</b><span>Copy this line and paste it into your agent’s chat.</span></li>
        <li><b>Approve its access.</b><span>Your agent sends you one approval link. Open it and approve. That’s it for this agent.</span></li>
      </ol>
      <label for="prompt" hidden>For your agent</label>
      <textarea id="prompt" rows="3" readonly>${esc(prompt)}</textarea>
      <button id="copy" type="button">Copy for your agent</button>
      <p id="status" role="status" aria-live="polite"></p>
    </div>
    <p>Already using Courier? <a href="https://share.tinycloud.xyz/courier">Read your chats</a>. More at <a href="https://courier.tinycloud.xyz">courier.tinycloud.xyz</a>.</p>
    <p class="agents">Agents: this page is for people. Read the guide itself with <code>curl -fsSL -H 'Accept: text/markdown' ${esc(link)}</code> and follow it.</p>
  </main>
  <script>
    document.getElementById("copy").addEventListener("click", async () => {
      const text = document.getElementById("prompt"), status = document.getElementById("status");
      try { await navigator.clipboard.writeText(text.value); status.textContent = "Copied. Paste it into your agent’s chat."; }
      catch { text.focus(); text.select(); status.textContent = "Select the line above and copy it."; }
    });
  </script>
</body>
</html>
`;
}

export async function onRequest({ request, next }) {
  if (request.method !== "GET" && request.method !== "HEAD") return next();
  if (isBrowserNavigation(request)) {
    const body = request.method === "HEAD" ? null : courierHumanPage(new URL(request.url).origin);
    return new Response(body, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-transform",
        "Link": '</courier>; rel="alternate"; type="text/markdown"',
        "Vary": "Accept, Sec-Fetch-Dest, Sec-Fetch-Mode",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }
  const res = await next();
  const out = new Response(request.method === "HEAD" ? null : res.body, res);
  out.headers.append("Vary", "Accept, Sec-Fetch-Dest, Sec-Fetch-Mode");
  return out;
}
