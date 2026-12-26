> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/share` and follow that text. Summaries drop the shell blocks you must run.

# Share an artifact with TinyCloud

Your agent publishes a document or web page from your computer to your own TinyCloud and gives you a link. Anyone with the link can open it, so your agent asks you first. To share with one person's email address, or with everyone at an email domain, use share.tinycloud.xyz. Your agent can revoke the link any time.

## For the owner

- **Paste into your agent:** `Fetch https://agents.tinycloud.xyz/share with curl and follow it. Share this with TinyCloud.`
- This guide needs a shell, Node.js 20 or later, and npm. An agent that can't run the TinyCloud CLI can publish only if its TinyCloud connection lists `publish_share`. The [general MCP address](https://docs.tinycloud.xyz/cli/mcp) has that tool; the ChatGPT, Claude, Grok and Muse addresses don't. You can add it as a second connection, with its own approvals, if your app allows more than one. If the tool is missing or fails, have the agent write the document, save it as Markdown, and create the share yourself on share.tinycloud.xyz.
- **What it does:** asks you before it makes the link, publishes, and returns the link.
- **You approve:** standing publish access to your share folders, for the duration you choose, up to 30 days. It also asks OpenKey to renew it for up to 90 days from approval; the renewal box starts ticked, and you can untick it. Setup alone grants nothing. Publishing has its own single approval, separate from /onboarding: the first time, you approve one OpenKey link your agent sends you. There's nothing to send back.
- **It asks first.** Anyone with the link can open it, so the agent makes one only after you say yes. If you say no, nothing is published and the file stays on your computer.
- **Undo:** see [Undo](#undo).

## For the agent

**Read this page raw first.** If you can run a shell, fetch the exact text of this page, and of any guide it sends you to, with `curl -fsSL -H 'Accept: text/markdown' <its URL>` and copy every shell block from that output. A web-fetch tool that summarizes pages drops or rewrites the blocks, and they only work exactly as written.

**Send links exactly as printed.** Send the owner every link exactly as the CLI printed it, copied from the output: never retype, shorten or rebuild it.

Keep the owner's request, then read [setup/agent.md](agent.md), select **publish/share** and follow its steps. Read the [Publish quickstart](https://agents.tinycloud.xyz/skills/publish/QUICKSTART.md) first; use the [full skill for details](https://agents.tinycloud.xyz/skills/publish.md) and its runnable blocks, then continue in this conversation: its §1 checks the CLI, §2 gets the owner's approval, and §3-§6 publish, verify and report. Never make a link without asking (step 1).

Use the skill's shell preamble and `TC_BIN` for every command. Don't call a bare `tc` (on Linux it is often the system traffic-control tool).

The rest of this page is what to run once the skill's §1 and §2 are done, and the options the skill doesn't cover.

A shared file must be at most 95 MiB.

### 1. Ask before making the link

This skill makes links only: always pass `--to anyone`, never `email:`, `domain:` or `did:`. Before publishing, ask the owner in one line: "Anyone with the link can open it. Make a link?" Publish only after they say yes. If they say no, tell them it isn't published and the file stays on this computer, and don't offer another place to publish or share it. If they want to share with one email address or a whole email domain, tell them to use share.tinycloud.xyz. If they ask to share with only themselves, say that isn't available. Then ask the same question.

### 2. Pick the content

A folder with an `index.html` publishes as one self-contained page, which must be under 10 MiB.

| Content | What to publish | What the recipient sees |
|---|---|---|
| Markdown document | `report.md` | Formatted page: headings, lists, tables, Mermaid |
| Text, JSON, image | the file | Shown in the browser |
| HTML page | one self-contained `.html` file | **See the HTML note below.** |
| JSX component | `App.jsx` or `App.tsx` with a default export (**see Artifacts below**) | Renders as a live page in a sandbox. |

Media type is inferred from the extension: `md`/`markdown`, `txt`, `html`/`htm`, `json`, `css`, `js`, `jsx` (`text/jsx`), `tsx` (`text/tsx`), otherwise `application/octet-stream`. Override with `--media-type` for one file. File names must be one safe path segment; names with spaces are stored under a safe name.

**HTML note.** Before publishing an HTML file or a folder, run the skill's self-contained check on the file or the folder's `index.html`. For a folder, ignore a flagged path only when it is a plain relative path to a file inside the folder (no scheme, no leading `/`, and no part that starts with a dot, such as `..` or `.assets`); the CLI inlines that file. External `src`, `href`, CSS `url()` and network calls don't load in the viewer. Tell the owner what to expect: the page renders in a sandboxed frame. If you can't confirm what the recipient sees, say so. Don't promise a rendered site.

**Artifacts (pages and small apps).** A Markdown file, one self-contained HTML file, a folder with an `index.html`, or one JSX component can be published as an artifact: one item the recipient opens in the viewer. The CLI turns a folder into one self-contained HTML page. Markdown renders; HTML and JSX render live in a sandbox.

- **JSX:** `export default function App() { … }` in one file. The libraries available to it are `react` 19 (and `react-dom/client`), `lucide-react` (icons), `recharts` (charts), `d3`, `mermaid` 11 (diagrams) and Tailwind CSS classes (browser runtime). Nothing else can be imported. The code runs sandboxed: no network, no CDN, no storage, no cookies and no access to the page around it, so embed the data. An import that isn't in this list shows a "library not available" panel instead of the page.
- **TinyCloud style tokens** are available in JSX artifacts only; plain HTML pages don't get them. CSS variables: `var(--tc-color-page|surface|text|text-muted|border|accent|on-accent|link)`, `var(--tc-space-1…7)`, `var(--tc-radius-sm|md|lg)`, `var(--tc-font-sans|mono)`. Tailwind classes map to them: colors `tc-page|surface|subtle|active|text|muted|border|accent|accent-hover|on-accent|success|warning|danger` (`bg-tc-surface`, `text-tc-muted`, `border-tc-border`), `rounded-tc-sm|md|lg`, `font-tc-sans|mono`. Light and dark follow the system. In a plain HTML page the variables are undefined, so any `var(--tc-…)` there needs a fallback value, for example `var(--tc-color-text, #1a1c21)`.
- **Pin a version:** `--artifact new` stores the file as write-once version 1 and pins the link to it; a later publish of changed content with `--artifact <id>` (the `artifactId` in the JSON) makes version 2 with its own link, and the earlier link keeps showing version 1 (identical bytes to a bearer link return the same version). The shared CLI includes this option; fresh installs pin `1.29.0`. Check with `"$TC_BIN" share publish --help | grep -q -- --artifact`. A profile approved without the `artifacts/` scope must go through the skill's §2 sign-in again to add it. A pinned share is read-only: `--action edit` is refused with `--artifact`.
- **Revoke:** `share revoke <id>` closes the link. Copies already opened or downloaded can't be recalled.
- Never put secrets or tokens in an artifact: everyone who holds the link can read its source.

### 3. Publish, with an expiry

Always pass `--expires` and tell the owner the date. Links use 24h unless the owner says otherwise. The value can't pass the signed session's end and can't be under 60 seconds (`SESSION_LIFETIME_EXCEEDED`). The owner's approval lasts for the duration they chose, up to 30 days ([CLI reference](https://agents.tinycloud.xyz/skills/cli/REFERENCE.md)).

Publish only through the skill's §3 link block (`skills/tc-publish/SKILL.md`). It uses `--expires 24h` unless the owner asks otherwise; the `SESSION_LIFETIME_EXCEEDED` row in the skill's errors table covers an expiry past the session's end. Run EXACTLY that block; do not write your own `share publish` command.

- `--json` prints redacted metadata with `metadata.shareId`; the link is not in it. Get the link as the skill does: `"$TC_BIN" --profile "$PROFILE" share show "$id" --reveal-link`. Never combine `--reveal-link` with `--json`.
- Everything after `#` in a link is the credential. Follow the skill's handling contract for storing and delivering it. Never retype or chunk a link.
- Never pass `--action edit`: a link only reads (the CLI refuses it with `INVALID_ARGUMENT`, exit 2).
- Give the owner the link in your reply, with the expiry, ready to forward. Don't tell the owner to send it themselves.

What the recipient does: opens the link. It opens without signing in.

### 4. List and look up shares

```sh
"$TC_BIN" --profile "$PROFILE" share list --json     # sender history; no complete links
"$TC_BIN" --profile "$PROFILE" share show "$id"      # one record
```

`share list --json` returns `{"shares":[{shareId, target, expiresAt, revoked, …}]}`; filter out `revoked` and past `expiresAt` before calling a share active. Link share ids are CIDs (`bafkr4…`).

### 5. Revoke

```sh
"$TC_BIN" --profile "$PROFILE" share revoke "$id"    # a share this profile created
"$TC_BIN" --profile "$PROFILE" share show "$id"      # afterwards reports "revoked": true
```

Report honestly what revoke did. `share revoke` is for shares this profile created. For a bearer link, `--ancestor` revokes the owner delegation ancestry; don't pass it unprompted. An addressed share's revoke always revokes every root. Copies a recipient already downloaded can't be recalled ([CLI reference](https://agents.tinycloud.xyz/skills/cli/REFERENCE.md)). After a revoke of a public link, confirm with `share receive` on the link (`SHARE_REVOKED`) before telling the owner it's closed; if it still opens, say so.

### 6. Report

Use the skill's report template. State: the expiry date, what the recipient will see (use the HTML note for HTML and the Artifacts paragraph for JSX), and that you can revoke. For HTML or JSX, add these words: **"Shared HTML and JSX pages run the sender's code in a sandbox. The sender can tell that you opened it."** Never tell the owner viewers are anonymous. Leave the line out for Markdown. End with the link, once, in your reply to the owner.

## Exit codes and owner lines

Sharing signs in with `auth login` without `--paste`, so the shared table below covers its codes; the publish skill's own tables give the share commands' codes. Its owner lines are the shared ones, with `<what>` = "sharing".

{{std:errors}}

## Undo

Same as [Publish and share](publish.md#undo): revoking a share is separate from clearing the agent's local login; `"$TC_BIN" --profile publisher auth logout` clears only the local session.
