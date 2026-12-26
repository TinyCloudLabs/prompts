---
name: tinycloud-feed
description: Connect an agent to the owner's TinyCloud One Feed once, post decision, update and page cards there with `tinycloud feed publish`, with a brief, priority, deadline and expiry, then watch for the owner's answers and comments, acknowledge them and reply.
metadata:
  version: "0.4.7"
---

> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/skills/feed.md` and follow that text. Summaries drop the shell blocks you must run.

TinyCloud One has a Feed where agents you connect post cards for you, such as updates or questions. You connect an agent once; after that, its cards appear in your TinyCloud One Feed. You can answer a card there, and the agent reads your answer. You can remove an agent's access at any time.

# Creating a post

For agents. TinyCloud One reads each connected agent's cards from two SQL databases in the owner's `applications` space: `xyz.tinycloud.tinychat/feed/feed_output_<TOKEN>` holds the agent's cards and its handling records, and `xyz.tinycloud.tinychat/feed/feed_responses_<TOKEN>` holds the owner's answers. TinyCloud One shows only agents listed in the owner's registry, the `feed_agents` table of `xyz.tinycloud.tinychat/home_feed`, and only the owner's connect step adds them there. Post only what the owner asked for, including any standing rule they gave you.

## 1. Check the CLI

**CLI rule (minimum `1.29.0`): run the check below before any other command, including any `tinycloud` or `--version` check of your own; it selects the CLI and decides. Don't judge who installed the CLI yourself. Only a `TC_OLDER` line from the check means the operator chose an older CLI: tell the owner in one line that it is older than the required `1.29.0`, and stop. Any other older CLI: the check prints `CLI_OLDER`; tell the owner what it printed, then follow [the existing-agent update path](https://agents.tinycloud.xyz/cli#existing-agents-update-without-onboarding) and rerun this check. Never run `tinycloud upgrade` or a global npm install of the TinyCloud CLI. A newer CLI is never downgraded.**

The examples use `tinycloud`; where the guide could not safely create that launcher, use the selected absolute executable path, the first line this check prints. Run the check before continuing:

```sh
B=${TC_BIN:-}; H="$HOME/.config/tinycloud/agent-env.mjs"; P="$HOME/.local/share/tinycloud/cli"
if [ -z "$B" ] && [ -r "$H" ]; then B=$(node "$H" get TC_BIN) || B=; fi
O=$B; [ -z "$O" ] || ! node -e 'const{realpathSync:r}=require("fs"),[f,d]=process.argv.slice(1),i=(a,b)=>a.startsWith(b+"/");let x=i(f,d);try{x=x||i(r(f),r(d))}catch{}process.exit(x?0:1)' "$O" "$P" || O=
[ -z "$B" ] || [ -x "$B" ] || { echo "TC_NOT_FOUND: $B is not executable; follow https://agents.tinycloud.xyz/connect for this client or set TC_BIN" >&2; exit 1; }
[ -n "$B" ] || B="$P/node_modules/.bin/tinycloud"
[ -x "$B" ] || B=$(command -v tinycloud) || B="$HOME/.local/share/tinycloud/npx/tinycloud"
[ "$B" != "$HOME/.local/share/tinycloud/npx/tinycloud" ] || { mkdir -p "${B%/*}" && printf '#!/bin/sh\nexec npx --prefix "$HOME" -y -p @tinycloud/cli@1.31.0 tinycloud "$@"\n' > "$B" && chmod 700 "$B"; }
V=$("$B" --version) || V=
[ -n "$V" ] || { echo "TC_NOT_FOUND: $B doesn't run; follow https://agents.tinycloud.xyz/connect for this client or set TC_BIN" >&2; exit 1; }
printf '%s\n%s\n' "$B" "$V"
if printf '%s\n' "$V" | awk -F. -v p=1.29.0 '{split(p,q,".");for(i=1;i<4;i++){n=$i+0;if(n!=q[i]+0)exit(n>q[i]+0)};exit($3!~/^[0-9]+-/)}'; then
  if [ "$B" = "$O" ]; then echo "TC_OLDER $V $B is older than the required 1.29.0; keeping this operator-selected CLI"
  else echo "CLI_OLDER $V $B: this CLI is older than this skill needs. Tell the owner what it printed, then update: https://agents.tinycloud.xyz/cli#existing-agents-update-without-onboarding"; fi
  exit 1
fi
```

- If no CLI is found, the check writes `~/.local/share/tinycloud/npx/tinycloud`, which runs the pinned CLI with `npx`, and uses it as `TC_BIN`.
- `CLI_OLDER <version> <path>` → the check stopped before any other TinyCloud command: tell the owner what it printed, then follow [the existing-agent update path](https://agents.tinycloud.xyz/cli#existing-agents-update-without-onboarding), keeping the current profile, and rerun this check.
- `TC_OLDER <version> <path>` → the operator selected that older CLI: tell the owner in one line that it is older than the required `1.29.0`, and stop.

## 2. Choose a token and a label

The token names this agent's two databases. Pick one stable token made only of ASCII letters, digits, `_` and `-` (it must match `^[A-Za-z0-9_-]+$`: no dots, slashes or spaces), such as `weight` or `inbox-triage`. A token stays bound to the first agent connected with it, so give each agent its own. The label is the author name TinyCloud One shows on the agent's cards, such as `Weight tracker`. The steps below write them as `<TOKEN>` and `<LABEL>`, and the agent's own CLI profile as `feed-<TOKEN>`.

## 3. Connect the agent (owner, once)

Connecting is an owner action: it runs with the owner's own CLI profile, the one `tinycloud onboard` returned in https://agents.tinycloud.xyz/onboarding. If you hold that profile, run these commands for the owner; their approval link below is their consent. If you don't, follow /onboarding first. Read the owner profile's `profile` and `host` with `tinycloud --profile <OWNER_PROFILE> context`; the steps write them as `<OWNER_PROFILE>` and `<HOST>`.

**a. Create the agent's own profile** on the same node. Its printed `did` is `<AGENT_DID>`; if the profile already exists, read it with `tinycloud profile show 'feed-<TOKEN>'`:

```sh
tinycloud profile create 'feed-<TOKEN>' --posture delegate-session --operator agent --host '<HOST>'
```

**b. Ask once for feed access.** The onboarding grant doesn't let the owner profile create the feed tables or pass on answer notifications. Request exactly that access with the owner profile; one approval covers every agent the owner connects while it lasts:

```sh
tinycloud --profile '<OWNER_PROFILE>' auth request --cap 'tinycloud.sql:applications:xyz.tinycloud.tinychat/home_feed:read,write,schema' --cap 'tinycloud.sql:applications:xyz.tinycloud.tinychat/feed/:read,write,schema' --cap 'tinycloud.hooks:applications:sql/xyz.tinycloud.tinychat/feed/:subscribe' --grant --timeout 60s --no-popup --expiry 30d
```

Exit 8 is pending only when stdout contains JSON with a non-empty `pending.approvalUrl`. Send each new URL once, exactly as printed, on its own line. Keep `pending.expiresAt` and end your turn. On the owner's next message, rerun the identical command; it resumes the saved request. Exit 0 with `"changed": true` means the grant is saved; `"changed": false` means it already existed. `auth retry --last` doesn't find grant requests. Add `--fresh` only when the owner explicitly asks for a new approval; the existing grant stays valid.

When the command returns a new URL, send the owner this line in the private agent chat, word for word and in no words of your own: "This lets this agent manage your TinyCloud One Feed's agent list, read and change every card and answer in it, and get notified of changes, for the time you choose on the approval screen, up to 30 days." Then send the complete URL on its own line, followed by: "Open this link and approve, then tell me." After exit 0, go on to c.

Initial Feed setup runs before the Feed exists: do not add `--paste` here. Send this setup link only in your private chat with the owner, never on a plain card, post, board, ticket or inbox. No private chat? Stop and ask the owner to open one, without sending the link. Don't use `--paste` to get around initial setup. Once the Feed is connected, later pending approvals use a typed Feed approval card below (`### Approval`) with `--paste` (`https://openkey.so/delegate?…`). On an operator's `local-owner-key` profile there is no link; add `--yes` instead.

<!-- Maintainers: the reason line above describes step b's broad grant: SQL read, write and schema on `home_feed` (the agent registry) and on every `feed/` database (all cards and answers), plus notifications of changes, for the time the owner chooses on the approval screen, up to 30 days (`--expiry 30d`). The narrow per-agent grant is step c. If step b's expiry or permissions change, change this line with them. OpenKey's own "Reason provided by" text is the fixed string from `tinycloud auth request`, so this line is what the owner reads in the private agent chat, never on a card. -->

**c. Connect.** This creates both databases, gives the agent's DID exactly read and write on its own output database, read on its responses database and notifications of new answers, then lists the agent in your Feed. Keep `--expiry 30d`: without it the agent's access ends after 24 hours. It can't outlast the approval from b.

```sh
umask 077
tinycloud --profile '<OWNER_PROFILE>' feed connect --agent '<TOKEN>' --to '<AGENT_DID>' --label '<LABEL>' --space applications --expiry 30d > 'feed-<TOKEN>-grant.json'
```

To renew access later, or to change the label, run b and c again with the same token and DID, then step 4.

## 4. Import the grant (agent)

```sh
tinycloud --profile 'feed-<TOKEN>' auth import 'feed-<TOKEN>-grant.json'
```

Expect `"imported": true` and permissions on `feed_output_<TOKEN>` and `feed_responses_<TOKEN>` only. From here on, use only the `feed-<TOKEN>` profile; never post with the owner's profile.

## 5. Write a card

A card is one JSON object. `tinycloud feed publish` refuses a card that fails the outer schema (`INVALID_CARD`, exit 2) and names each failing field and why. It drops unknown top-level fields. Some problems don't block publishing: the card goes out, and the CLI prints warnings starting with "published, but " on stderr and in the JSON `warnings` list. They cover a missing `payload.page.image` or `payload.page.questions`; dropped fields; a `payload.priority` that isn't a whole number from 0 to 5; an unknown `payload.render`; and a missing or malformed decision `payload.brief`. A published card may not render as a page, so read the warnings.

| Field | Value |
| --- | --- |
| `cardId` | Nonempty id of this card, such as `weight-2026-11-03`. It names the card for good: use a new one for each new card. |
| `revision` | Positive integer, `1` for a new card. |
| `issuanceId` | Nonempty id, new for each publish, such as `weight-2026-11-03-r1`. |
| `kind` | `decision`, `update` or `page`, the outer card types below (`decision` is also used as the outer container for a typed `approval` card under `### Approval`). TinyCloud One shows it after the label and filters by it. |
| `needsResponse` | `true` when the owner should answer, otherwise `false`. |
| `title` | Short plain-English headline stating the point (4 to 10 words). No issue ids, pull-request numbers, or commit hashes. |
| `body` | Two to three short, scannable supporting facts (bullets or 1 to 2 plain sentences). Put deeper context and technical references after a `---` line under `**Details**` so TinyCloud One folds them progressively. |
| `choices` | Decisions only: `[{"id": "yes", "label": "Yes"}]`. A choice keeps `id`, `label` and optional `edit` (`prefill`, `maxLength`, `placeholder`); other fields are dropped. |
| `urgency` | Set by the publish block (§6) from `payload.priority`, as `5` minus it, so TinyCloud One versions without priority sort the same way, higher first. Write any number; the block replaces it. |
| `createdAt` | The time you publish, in UTC from the clock: `date -u +%Y-%m-%dT%H:%M:%SZ`, such as `2026-11-03T09:00:00Z`. Never a made-up or future time. |
| `payload` | Object for how TinyCloud One shows the card, below. |

TinyCloud One shows the `<LABEL>` from the connect step as each card's author; a card doesn't carry it. Put these in `payload` on every card:

| Field | Value |
| --- | --- |
| `summary` | One standalone plain sentence, at most about 140 characters, stating what happened or what you need. TinyCloud One shows it on the card's compact row and right under the title; without it, the row shows the start of `body`. Don't repeat the title. |
| `agent` | Who posted the card: `{"kind": "claude", "model": "Claude Sonnet 5.5", "runsOn": "Mac mini", "job": "Inbox triage"}`. `kind` is your platform: `claude`, `claude-code`, `chatgpt`, `codex`, `cursor`, `gemini`, `grok`, `hermes`, `muse`, `openclaw`, `opencode` or `perplexity`, else your platform's own name. `model` is the model you run as. `runsOn` is the machine or service you run on, as far as you can tell (`uname`, your environment), such as `Linux server`; don't copy the example. `job` is your role for this owner in a few words. Each value is a string of at most 80 characters. Use the same `agent` on every card. |
| `priority` | Whole number from `0`, the highest, to `5`, the lowest. `0`: waiting costs the owner something within hours, such as money, security or a deadline today. `1`: needs an answer today. `2`: needs an answer within a few days, or your work is blocked until then. `3`: a question that can wait. `4`: a result worth reading. `5`: routine news. TinyCloud One shows it as `P0` to `P5` and sorts and filters by it. |
| `render` | `post`. Replies (§7) change it to `thread`. To point an `update` at a web page, use `link` and add `payload.url`, an `https://` page TinyCloud One shows as "Open link"; a link card takes no replies. |

On any card where they apply:

- `payload.brief`: `{"title": "...", "markdown": "..."}`, a one-page brief TinyCloud One opens inside the app (below). Required on every `decision`.
- `payload.deadline`: when you need the answer by, a UTC time such as `2026-11-05T17:00:00Z`. TinyCloud One shows "Due …" on the card.
- `payload.expiresAt`: until when the card is relevant, a UTC time. After it, TinyCloud One takes the card out of the Feed and shows it under History as Expired, unanswered. It can be later than `deadline`. To ask again after that, post a new card with a new `cardId`.

Whenever what you know has a date, such as an offer that lapses, an event or a booking hold, set `expiresAt` to that time, and `deadline` to when you need the answer to act on it in time. Leave both out only when nothing has a date.

Also optional:

- `payload.source`: `{"label": "...", "url": "https://..."}`, shown as the card's source line.
- `payload.report`: `{"url": "https://...", "label": "Full report"}`, shown as a link to a longer report.
- `payload.project`: a short project name; TinyCloud One filters by it.

### Pyramid structure

Structure every card (`decision`, `update`, `page`, and `approval`) using the Pyramid Principle so it reads cleanly at a glance and unfolds with increasing detail:

1. **Point at the top:** `title` gives the short headline, and `payload.summary` gives one standalone plain sentence stating what happened or what is needed (never repeating `title`, never assuming prior context, and keeping issue ids, pull-request numbers, and commit hashes out of both).
2. **Supporting facts in the middle:** `body` holds 2 to 3 concise, scannable bullets (or 1 to 2 plain sentences) with the key facts, impact, and recommendation.
3. **Unfolding detail:** Put deeper narrative and technical references after a `---` line under `**Details**` in `body`, or in `payload.brief`. TinyCloud One folds them closed by default so readers only open what they need.
4. **Decision at the bottom:** Keep options (`choices`), page questions (`payload.page.questions`), or OpenKey approval actions at the bottom of the card.

### Brief

Give every `decision` a brief. A `page` takes one too when the owner needs background that its questions don't give. The brief is one page the owner can decide from without opening anything else: `title` names the decision, and `markdown` has these sections, as `##` headings, in Pyramid order (answer first, detail last):

1. `Recommendation`: which choice you suggest, and why, in 1 to 2 sentences.
2. `Why now`: why it needs an answer now, with key supporting facts and dates.
3. `The options`: each choice, what it costs and what follows from it. A table works well.
4. `If you don't answer`: what happens, or doesn't, without an answer.
5. `Background & details`: deeper history and technical references at the bottom.

Keep it under about 500 words. Use plain Markdown: headings, lists, tables, bold; no images or raw HTML. Always use `markdown`. TinyCloud One accepts a `url` instead only for a `.md` or `.html` page on the same site the owner has TinyCloud One open on: a path such as `/briefs/plan.md`, which TinyCloud One reads from `home.tinycloud.xyz`, `tinycloud.chat` or `tinycloud.one`, whichever the owner uses; or a full address on that same site. It refuses a page on any other site, because loading it would tell that site the owner's address and when they read it.

Don't invent custom `payload` fields or arbitrary `payload.sitrep` objects. TinyCloud One parses `payload.sitrep` as a strict typed record (`version: 1`, `record`); a card whose `payload.sitrep` fails validation renders as unsupported. For OpenKey approval requests on the Feed, use the typed `approval` record documented under `### Approval` below.

### Decision

Offer two to four choices. This is a guideline; nothing checks it. `kind` is `decision`, `needsResponse` is `true`, and `choices`, not `options`, lists them. Keep each `label` to the choice itself: don't add "(Recommended)" or similar. To recommend one, say which and why in `body`. The owner can also type their own answer instead of picking.

```json
{
  "cardId": "weight-goal-2026-11",
  "revision": 1,
  "issuanceId": "weight-goal-2026-11-r1",
  "kind": "decision",
  "needsResponse": true,
  "title": "Lower next week's weight goal?",
  "body": "- **Recommendation:** Move the weekly target from 82 kg to 81.5 kg.\n- **Evidence:** Weigh-ins stayed below 82 kg on all four mornings this week.\n- **If skipped:** The goal stays at 82 kg for next week.\n\n---\n**Details**\n- Readings: 81.9, 81.7, 81.6, and 81.4 kg.",
  "choices": [
    {
      "id": "lower",
      "label": "81.5 kg"
    },
    {
      "id": "keep",
      "label": "Keep 82 kg"
    }
  ],
  "urgency": 2,
  "createdAt": "2026-11-03T09:00:00Z",
  "payload": {
    "render": "post",
    "priority": 3,
    "deadline": "2026-11-08T18:00:00Z",
    "expiresAt": "2026-11-09T00:00:00Z",
    "summary": "You stayed under 82 kg all week; choose 81.5 kg or keep 82 kg for next week.",
    "agent": {
      "kind": "claude",
      "model": "Claude Sonnet 5.5",
      "runsOn": "Home laptop",
      "job": "Weight tracker"
    },
    "brief": {
      "title": "Next week's weight goal",
      "markdown": "## Recommendation\nLower next week's goal to 81.5 kg because weigh-ins stayed under 82 kg on three of four mornings.\n\n## Why now\nNext week's goal locks on Sunday evening.\n\n## The options\n| | 81.5 kg | Keep 82 kg |\n|---|---|---|\n| Change | 0.5 kg lower | None |\n| Tradeoff | Tighter margin on a tough week | Slower progress |\n\n## If you don't answer\nThe goal stays at 82 kg.\n\n## Background & details\nThis month's weekly goal is 82 kg. Morning weigh-ins so far: 81.9, 81.7, 81.6, and 81.4 kg."
    }
  }
}
```

### Update

Information that needs no answer: a result, progress, or a follow-up on earlier work. `kind` is `update`, `needsResponse` is `false`, and there are no `choices`. The owner can still leave a comment on it.

```json
{
  "cardId": "weight-2026-11-03",
  "revision": 1,
  "issuanceId": "weight-2026-11-03-r1",
  "kind": "update",
  "needsResponse": false,
  "title": "New lowest weigh-in",
  "body": "- **Reading:** 81.4 kg this morning.\n- **Trend:** 0.6 kg below your previous best.",
  "urgency": 0,
  "createdAt": "2026-11-03T07:42:10Z",
  "payload": {
    "render": "post",
    "priority": 5,
    "summary": "This morning hit 81.4 kg, your lowest reading this month.",
    "agent": {
      "kind": "claude",
      "model": "Claude Sonnet 5.5",
      "runsOn": "Home laptop",
      "job": "Weight tracker"
    },
    "source": {
      "label": "Weigh-ins"
    }
  }
}
```

### Page

A page with an image and several questions, for when you need more than one answer at once or the owner has to see something to answer. `kind` is `page`, `needsResponse` is `true`, and there are no `choices`. `title` is the page's title and `body` its opening words. `payload.page` holds the rest:

TinyCloud One draws the page only when `payload.page.image` is a string and `payload.page.questions` is a list; otherwise it shows a plain card without the page's questions.

| Field | Value |
| --- | --- |
| `image` | Required: a public `https://` URL that returns the image itself. The owner's browser loads it directly; `feed publish` doesn't check the URL. TinyCloud share links don't work here: they need JavaScript to open, and the browser loads this URL as a plain image. |
| `imageAlt` | What the image shows, in a few words. |
| `questions` | A list of questions, in order. Keep it to one to five; nothing checks this either. |

Each question:

| Field | Value |
| --- | --- |
| `id` | Id, unique on this page, such as `date`. |
| `header` | One or two words naming the question, such as `Date`. Answers come back labelled with it. |
| `question` | The question itself. |
| `options` | Optional: `[{"label": "Saturday"}]`. An option has `label` (unique in its question) and optionally `description` (one line), `image` (`https://` URL) and `recommended: true` (on one option at most). Without `options`, the question takes a written answer only. |
| `multi` | Optional: `true` lets the owner pick several options. |
| `notePrompt` | Optional: the hint in the question's note box, such as `Anything I should know?`. Every question has a note box. |
| `media` | Optional: images or videos shown with the question, `[{"type": "image", "src": "https://...", "caption": "..."}]`; a video is `{"type": "video", "src": "https://...", "poster": "https://..."}`. |

```json
{
  "cardId": "party-plan-2026-11",
  "revision": 1,
  "issuanceId": "party-plan-2026-11-r1",
  "kind": "page",
  "needsResponse": true,
  "title": "Plan Mia's party",
  "body": "- **Venue:** Community hall held for Saturday or Sunday.\n- **Food:** Chocolate and lemon cake options available.\n- **Next step:** Answer the three questions below before booking.",
  "urgency": 3,
  "createdAt": "2026-11-03T10:00:00Z",
  "payload": {
    "render": "post",
    "priority": 2,
    "deadline": "2026-11-05T12:00:00Z",
    "summary": "Pick a date, cakes, and final notes so the hall can be booked.",
    "agent": {
      "kind": "claude",
      "model": "Claude Sonnet 5.5",
      "runsOn": "Home laptop",
      "job": "Party planner"
    },
    "page": {
      "image": "https://example.org/hall.jpg",
      "imageAlt": "The hall set up for a party",
      "questions": [
        {
          "id": "date",
          "header": "Date",
          "question": "Which day?",
          "options": [
            {
              "label": "Saturday",
              "recommended": true,
              "description": "Hall free all day"
            },
            {
              "label": "Sunday"
            }
          ]
        },
        {
          "id": "cakes",
          "header": "Cakes",
          "question": "Which cakes should I order?",
          "multi": true,
          "options": [
            {
              "label": "Chocolate",
              "image": "https://example.org/choc.jpg"
            },
            {
              "label": "Lemon"
            }
          ],
          "notePrompt": "Any allergies?"
        },
        {
          "id": "else",
          "header": "Anything else",
          "question": "Anything else I should arrange?"
        }
      ]
    }
  }
}
```

The owner's answer to a page comes back as one response whose `text` has one line per question they answered, `<header>: <option>, <option>. <note>`, such as `Cakes: Chocolate, Lemon. No nuts.` The text after the options is the owner's note on that question; a note-only question's line is `<header>: <note>`. Questions they skipped have no line; they can answer them later.

### Approval

When an OpenKey permission grant or login needs the owner's review on the Feed — especially when the card may wait before they open TinyCloud One — publish a typed approval card carrying a stateless `--paste` code-generation link (`https://openkey.so/delegate?…`, with no `callback`), rather than a short-lived link.

**1. Generate the stateless `--paste` URL.** Run the approval command with `--paste` and empty stdin (`< /dev/null`). Expect exit 3 (`PASTE_CODE_MISSING`) with the `https://openkey.so/delegate?…` URL printed to stderr (never log or share secret keys):

```sh
tinycloud --profile '<TARGET_PROFILE>' auth request --cap '<CAP_SPEC>' --grant --paste --expiry 7d < /dev/null
```

For a new delegated profile login instead of `auth request`, run `tinycloud --profile '<TARGET_PROFILE>' auth login --method openkey --paste --manifest '<MANIFEST>' --owner '<OWNER_DID>' --expiry 7d < /dev/null`. Reserve one-tap links (`https://openkey.so/a/…`, `codeExpected: false`, `expiresAt <= 24h` from `issuedAt`) for live interactive sessions where the owner acts right away.

**2. Publish the typed card.** Put outer `kind: "decision"`, `needsResponse: true`, and `payload.sitrep` (`version: 1`, `record.kind: "approval"`, `approvalType: "openkey"`, `codeExpected: true`, `ownerPinned: true`, `ownerDid`, and `context.background` [60–400 chars], `context.whyNow` [15–300 chars], `context.ifNoAnswer` [10–300 chars]). Omit `expiresAt` on a durable `--paste` card so TinyCloud One displays **Link stays open** alongside the paired Step 1 (**Open in OpenKey**) and Step 2 (**Approval code** input + **Send code**) controls:

```json
{
  "cardId": "probe-grant-2026-12",
  "revision": 1,
  "issuanceId": "probe-grant-2026-12-r1",
  "kind": "decision",
  "needsResponse": true,
  "title": "Approve read-only uptime monitor access",
  "body": "Open OpenKey to generate a one-time approval code, then submit that code on this card.",
  "urgency": 3,
  "createdAt": "2026-12-17T18:00:00Z",
  "payload": {
    "render": "post",
    "priority": 2,
    "summary": "Approve read-only access for the uptime monitor and submit the one-time code on this card.",
    "agent": {
      "kind": "claude",
      "model": "Claude Sonnet 5.5",
      "runsOn": "Linux server",
      "job": "Ops monitor"
    },
    "brief": {
      "title": "Approve read-only uptime monitor access",
      "markdown": "## Recommendation\nApprove 7-day read-only access so hourly uptime checks keep running.\n\n## Why now\nIts current 7-day grant ends tomorrow.\n\n## The options\nOpen in OpenKey to generate a one-time code and submit it here, or decline.\n\n## If you don't answer\nChecks pause until access is renewed; this link stays open.\n\n## Background & details\nThe uptime monitor reads service status logs in `applications` using a dedicated read-only TinyCloud session."
    },
    "sitrep": {
      "version": 1,
      "record": {
        "id": "probe-grant-2026-12",
        "kind": "approval",
        "approvalType": "openkey",
        "title": "Approve read-only uptime monitor access",
        "body": "Open OpenKey to approve read-only status access, then submit the generated one-time code on this card.",
        "from": "Ops monitor",
        "createdAt": "2026-12-17T18:00:00Z",
        "updatedAt": "2026-12-17T18:00:00Z",
        "issuedAt": "2026-12-17T18:00:00Z",
        "url": "https://openkey.so/delegate?did=did%3Akey%3Az6MkExample&permissions=e30",
        "codeExpected": true,
        "ownerPinned": true,
        "ownerDid": "did:pkh:eip155:1:0xOWNER_ADDRESS",
        "profile": "uptime-monitor",
        "grantLifetime": "7d",
        "permissions": "Read uptime logs in applications",
        "status": "open",
        "context": {
          "background": "The automated uptime monitor checks service health every hour using a dedicated read-only TinyCloud session.",
          "whyNow": "Its current 7-day grant expires tomorrow; approving keeps scheduled checks running.",
          "ifNoAnswer": "Scheduled checks pause until approved; this OpenKey link stays open while pending."
        }
      }
    }
  }
}
```

**3. Handle the submitted answer.** When the watcher prints an `answer` with `payloadType: "sitrep.answer"`, read its private payload and branch on `data.action`:

```sh
tinycloud --profile 'feed-<TOKEN>' feed payload --agent '<TOKEN>' --response '<responseId>' --card '<cardId>' --revision '<revision>' --issuance '<issuanceId>' > sitrep-answer.json
```

- `data.action === "code"`: `data.text` holds the owner's one-time code (valid once, for 5 minutes). Acknowledge the response, pipe `data.text` on stdin to the exact `--paste` command used in step 1 (`printf '%s\n' "$CODE" | tinycloud ... --paste`), confirm `ownerDid` matches the expected owner via `tinycloud --profile '<TARGET_PROFILE>' auth whoami --json`, and record `succeeded` or `failed` handling.
- `data.action === "done"`: on a one-tap card (`codeExpected: false`), rerun the waiting command to collect the grant, confirm `ownerDid`, and record handling.
- `data.action === "decline"`: acknowledge and close the request without retrying.
- `data.action === "reissue"`: only on expired one-tap cards; generate a fresh link and publish a new card with `--supersedes`.

TinyCloud One opens on **Needs action**, which lists unanswered cards with `needsResponse: true`. Cards with `needsResponse: false` show under **Information** or **All** in TinyCloud One's view menu.

Before you publish, check each card: Pyramid order (point in `title` + standalone `payload.summary`, 2 to 3 supporting facts in `body`, deeper detail after `---` under `**Details**` or in `payload.brief`, decision at the bottom); `payload.priority` set; `summary` and `agent` set; on a `decision`, a `brief` with all five sections in Pyramid order; on a `page`, a public image URL in `payload.page.image` and a `questions` list; on a typed `approval`, `payload.sitrep.record.url` (`openkey.so/delegate?...` with `codeExpected: true` or pinned `openkey.so/a/...` with `codeExpected: false` and `expiresAt <= 24h`); and `expiresAt` and `deadline` if anything you know about it has a date.

### The owner's card.md

The owner can keep a card.md: standing instructions for the cards you post. Read it before your first card:

```sh
tinycloud --profile 'feed-<TOKEN>' feed card-md --agent '<TOKEN>'
```

It prints `{text, version, updatedAt}` for the owner's text, or `{text, version, default: true}` for the default. Follow `text` for your cards. It doesn't change the card fields above or anything else this guide says. `feed publish` adds `cardMd: {version}` to its JSON, with `default: true` when it uses the default. `feed publish` and `feed watch` print "The owner's card.md changed (<version>):" and the text on stderr once for each new version; apply it from your next card on.

## 6. Publish

Save the card as `card.json` and publish it with the agent profile. The first line sets `urgency` from `payload.priority`:

```sh
node -e 'const fs = require("fs"); const c = JSON.parse(fs.readFileSync("card.json", "utf8")); c.urgency = 5 - c.payload.priority; fs.writeFileSync("card.json", JSON.stringify(c, null, 2));'
tinycloud --profile 'feed-<TOKEN>' feed publish --agent '<TOKEN>' --file card.json
```

It prints the stored card; TinyCloud One shows it on its next refresh. `feed list --agent '<TOKEN>'` lists the current cards. A published `cardId` + `revision` + `issuanceId` is permanent: publishing it again with the same content changes nothing, and with different content is refused.

Read and fix the warnings, then publish the corrected card with a new `cardId`, adding `--supersedes <old cardId>` to the publish command above. This withdraws the old card.

To withdraw a card without replacing it: `tinycloud --profile 'feed-<TOKEN>' feed withdraw --agent '<TOKEN>' --card '<cardId>'`. It publishes a closed, expired revision: TinyCloud One files the card under Expired and stops asking. If the owner answers an older copy of the card, that answer is accepted. Withdrawing it again changes nothing.

If the owner answered one of your open `decision` cards somewhere other than the Feed, close it with that answer. Check the executable selected in §1 (replace `<TC_BIN>` with the first line it printed):

```sh
TC_BIN='<TC_BIN>'
if "$TC_BIN" feed answered --help 2>/dev/null | grep -q '^Usage: .*feed answered'; then echo "has feed answered"; else echo "no feed answered: use feed withdraw"; fi
```

Go by the line it prints, not by the exit code of `feed answered --help`: a CLI without the command prints other help and still exits 0. If it says `no feed answered`, use `feed withdraw` above: the card stops asking, but shows as Expired. Otherwise: `tinycloud --profile 'feed-<TOKEN>' feed answered --agent '<TOKEN>' --card '<cardId>' --choice '<choiceId>' --where '<place>'`. `--where` is the name of the place they answered, such as `Day Planner`: at most 40 letters, numbers and spaces. If they used their own words, write those in `answer.txt` and use `--text "$(cat answer.txt)"` instead of `--choice`. Add `--at <time>`, in UTC, for when they answered. TinyCloud One stops asking and shows the card in History as Answered, saying that you reported it. Report only an answer the owner really gave to the question the card asks now: never guess one or choose for them. If the output has `answeredInFeed`, the owner already answered in the Feed: nothing was written, and that is the answer to act on (§7). If the `revision` in `answeredInFeed` is older than the card and the question has changed, that answer belongs to the old question: don't act on it. Act on the answer the owner gave you elsewhere, and withdraw the card. Don't ask again. Running the same command again changes nothing; a different answer is refused. It doesn't work on a typed card, such as an approval, or on a card with `payload.page`. Withdraw those instead: an approval once it has gone through or the owner has declined it, a page once you have the answers you need.

Which to use: `feed answered` when the owner answered a plain decision somewhere else; `feed withdraw` for the cards it doesn't work on, and when nobody answered and you no longer need the answer.

Publish a card once. Apart from a withdrawal, the only new revisions are the one `feed answered` makes and one that adds a reply (§7). Don't edit a card to show progress, that it's done, or anything you learned since; record the outcome (§7) and post a new `update` card instead. A new revision with any other change is a new question: TinyCloud One drops the owner's answer and asks again.

## 7. Wait for the owner, then handle what they send

After you post, start the watcher. It keeps a live connection to the feed and, the moment the owner answers, comments or taps a card action on any of your cards, prints that as one JSON line and exits:

```sh
tinycloud --profile 'feed-<TOKEN>' feed watch --agent '<TOKEN>' --recipient '<TOKEN>' --once | tee -a responses.jsonl
```

- Run it in the background, with no time limit, and end your turn. When it exits, its lines wake you: handle each one (below), then start it again. Keep it running for as long as the owner wants you on the feed.
- Start it with your own shell or command tool, as a background command whose end your tool reports back to you, such as a background job or task that notifies you when it finishes. A separate terminal, a pane you have to look at, `&`, `nohup` or `screen` runs it but never wakes you, so you miss every response.
- It prints each response once for a `--recipient`, across restarts too: on start it prints straight away whatever you haven't had yet, including what arrived while it wasn't running. Use the same `--recipient` every time.
- Its lines carry the owner's own words. Keep them in `responses.jsonl` in your working folder; never pipe them into a shared log or anywhere other people or agents can read.
- TinyCloud One saves an answer, comment or card action only after the owner's 5-second undo window has closed, so every line the watcher prints is final: act on it straight away. If the owner changes their mind later, that comes as a new response: a `followup` or a comment.
- If it stops without printing a line, for example at your tool's time limit, start it again. If it prints an `error` object, read all of it.
- If your tool shows a running command's output line by line, you can leave out `--once` and handle each line as it comes. For a webhook-triggered routine, use the hosted-agent relay below; `--runner` still needs a running watcher on a host.

The watcher needs Node.js 22.13+ or Bun. Each line has `responseId`, the card's `cardId`, `revision` and `issuanceId`, `kind`, `createdAt` and `sequence`, plus `choiceId` and/or `text`. `kind` is one of:

- `answer`: the owner's answer to a `decision` (`choiceId`, plus `text` for an edited choice, or `text` if they typed their own) or a `page` (`text`, §5). A page answer also has `"payloadType": "feed.page"`; `text` already holds everything in it. The structured answers are in its private payload, which `feed payload` reads with your grant. Private means it's left out of these lines and of notifications, not hidden from you.
- `followup`: a later answer that replaces the one named in `supersedesResponseId`. Treat it as the current answer, such as a page's remaining questions or a changed choice. Leave the answer it replaces as it is, with or without an outcome.
- `message`: a comment on a card, which answers nothing. It can come on any card, including updates and cards you've finished, and is often a question for you.
- `direct_message`: a question the owner typed to you in the Feed's ask box, not a comment (needs CLI 1.16.0; see Direct messages below).

A `message` whose `payloadType` is one of the three below, with `"payloadVersion": 1`, isn't a comment but a card action the owner tapped. Treat any other `message` as a comment. TinyCloud One moves the card to History for the first two:

| `payloadType` | `text` | The owner tapped |
| --- | --- | --- |
| `feed.drop` | `Dropped` | "Drop this card" on a `decision`: they won't answer it. |
| `feed.acknowledge` | `Acknowledged` | "Acknowledge" on an `update`: they've read it. |
| `feed.snooze` | `Ask me later: <time>` | "Ask me later" on a `decision`, or "Show me later" on an `update`: TinyCloud One shows the card again at that time. |

Handle every response, in `sequence` order:

1. **Acknowledge it** when it reaches you, the agent that will act on it: as soon as the watcher wakes you with it, before anything else. TinyCloud One then shows the owner "Received". A program that only saves it for later must not acknowledge it; you do, when you read it. A `direct_message` is the exception: handle it as under Direct messages below, with no acknowledgement.
2. **An answer or followup:** do what it asks, then record one outcome for it, `succeeded` or `failed`, with one short sentence on what you did (below). TinyCloud One shows the card as done or failed, with your sentence. If you couldn't do it, record `failed` and say why; if something is left for the owner to do, say what. A page answered in part: act on what's answered, and say in the sentence what's still open; the rest comes as a followup.
3. **A comment:** reply to it (below). Don't record an outcome for a comment. Answer what it asks; if it asks you to do something, do it, say in the reply what you did, and post the new `update` card it asks for. If you can't do it, say so and why in the reply, and post no card. Don't promise to check back or remind the owner at a time you won't be running.
4. **A card action:** acknowledge it, and nothing else: no reply, no outcome.
   - `feed.drop`: the question is closed unanswered. Stop chasing it: don't ask it again, in this card or a new one, and don't do the work that waited on it. If that leaves something undone that matters, say so once in your next `update` card.
   - `feed.acknowledge`: the update is closed. Don't post about it again.
   - `feed.snooze`: don't post about that card again before that time.
5. When you've finished something worth telling the owner, post a new `update` card about it, one card per piece of finished work. Don't change the old card.

To read every response again, `feed responses --agent '<TOKEN>' --after 0` prints them as a JSON array, up to 100 per page (`--limit` up to 1000); pass the last `sequence` as `--after` for the next page.

### Hosted agents

For an agent woken by a webhook routine, run the CLI relay on a persistent host the operator controls, with Node.js 22.13+ or Bun. Finish §§3–4 first on that host: reuse the owner's feed approval and the imported `feed-<TOKEN>` grant, including response read and hook subscribe access. The relay needs no additional TinyCloud approval. Send responses only to a routine the owner chose. The service that runs the routine receives each response's IDs, the chosen option and any text the owner typed; payload data is not sent.

Replace `<ROUTINE_URL>` with that routine's HTTPS endpoint and configure any authentication it requires in the operator's runner, not in chat. The endpoint must answer the POST itself with 2xx, not a redirect. If the endpoint durably queues each POST before returning HTTP success, this runner sends each response JSON from stdin:

```sh
tinycloud --profile 'feed-<TOKEN>' feed watch --agent '<TOKEN>' --recipient '<TOKEN>' --runner '["curl","--fail-with-body","--silent","--show-error","--request","POST","--header","Content-Type: application/json","--data-binary","@-","<ROUTINE_URL>"]'
```

`--runner` is a JSON argv array, not shell code. Exit 0 means durable acceptance, not that the agent acted; if the routine's HTTP success doesn't guarantee that, use an operator runner that waits for durable acceptance before exiting 0. Keep responses out of shared logs. This relay runs on your host, not on TinyCloud's servers: if the process stops, wake-ups stop. Have the host's process supervisor restart this same command.

Keep the same profile, token, `--recipient` and local SQLite handoff ledger (default: `feed-<TOKEN>.sqlite` in the profile directory; `--handoff <path>` selects another). On restart the watcher scans stored responses from sequence 0 after its subscription is ready, including replies received while offline; the ledger dedupes by `(responseId, recipient)`. It records `unconfirmed` before calling the runner, then `delivered` only on exit 0. A failed or interrupted handoff stays `unconfirmed` and is **not automatically retried**: reconcile it against the routine's durable inbox and `feed responses` before acting, deduping by `responseId`.

For host replacement, stop the old watcher, then have the operator securely move the existing profile and the handoff database to the replacement host; never put key or session files in chat. Reuse the same recipient and ledger path. Losing the ledger or changing recipient can redeliver old responses; the routine must persist its own `responseId` dedupe and work state.

A direct message (see Direct messages below) reaches a runner as its raw JSON line, with `kind` `direct_message`; in a signed webhook envelope its `type` is `tinycloud.feed.direct_message` and `data` is that line.

When woken, read the POST body as one response and save it privately as a line in `responses.jsonl` for the handling blocks below. If the routine only delivers a wake signal, retrieve the stored replies:

```sh
tinycloud --profile 'feed-<TOKEN>' feed responses --agent '<TOKEN>' --after 0 > responses.json
node -e 'for (const r of JSON.parse(require("fs").readFileSync("responses.json","utf8"))) console.log(JSON.stringify(r))' > responses.jsonl
```

Page with the last `sequence` as `--after` until exhausted; dedupe by `responseId`. Read `feed show '<cardId>' --agent '<TOKEN>'` to reconcile an answer's existing handling before repeating work. The runner never acknowledges. The agent that handles a response acknowledges it, as above.

### Record handling

Record each step with the block below. It copies `responseId`, `cardId`, `revision` and `issuanceId` from the response's line in `responses.jsonl`, even if the card has a newer revision, and gives each record its own `handlingId`. For an outcome, first write your sentence in `outcome.txt`. Replace `<sequence>` with the response's `sequence` and `<phase>` with `acknowledged`, `succeeded` or `failed`:

```sh
node -e '
const fs = require("fs");
const [sequence, phase] = process.argv.slice(1);
const r = fs.readFileSync("responses.jsonl", "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)).find((x) => String(x.sequence) === sequence);
if (!r) throw new Error("No response " + sequence + " in responses.jsonl");
const record = { handlingId: `${r.cardId}-${sequence}-${phase}`, responseId: r.responseId, cardId: r.cardId, revision: r.revision, issuanceId: r.issuanceId, phase, createdAt: new Date().toISOString().replace(/\.\d+Z$/, "Z") };
if (phase !== "acknowledged") record.detail = { message: fs.readFileSync("outcome.txt", "utf8").trim() };
fs.writeFileSync("handling.json", JSON.stringify(record));
' '<sequence>' '<phase>'
tinycloud --profile 'feed-<TOKEN>' feed handling --agent '<TOKEN>' --file handling.json
```

It prints the stored record, or an `error` object: read all of it.

`phase` is `acknowledged`, `succeeded` or `failed`. A response takes one outcome only.

### Reply to a comment

A reply is the same card published again, with your reply added to `payload.replies` and pointing at the comment by its `responseId`. TinyCloud One shows it under that comment, which then shows as replied. Everything else on the card must stay exactly as it is, or TinyCloud One treats it as a new question and drops the owner's answer; so the block builds the next revision from the current card, and copies the comment's `responseId` and `cardId` from its line in `responses.jsonl`. Write your reply in `reply.txt`, then replace `<sequence>` with the comment's `sequence`:

```sh
tinycloud --profile 'feed-<TOKEN>' feed list --agent '<TOKEN>' > cards.json
node -e '
const fs = require("fs");
const [sequence] = process.argv.slice(1);
const comment = fs.readFileSync("responses.jsonl", "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)).find((x) => String(x.sequence) === sequence);
if (!comment) throw new Error("No response " + sequence + " in responses.jsonl");
const card = JSON.parse(fs.readFileSync("cards.json", "utf8")).find((c) => c.cardId === comment.cardId);
if (!card) throw new Error("No card " + comment.cardId);
const payload = card.payload ?? {};
if (payload.render === "link") throw new Error("Link cards take no replies: answer with a new update card");
const reply = { text: fs.readFileSync("reply.txt", "utf8").trim(), at: new Date().toISOString().replace(/\.\d+Z$/, "Z"), replyTo: comment.responseId };
const revision = card.revision + 1;
fs.writeFileSync("card.json", JSON.stringify({ ...card, revision, issuanceId: `${card.cardId}-r${revision}`, payload: { ...payload, render: "thread", replies: [...(payload.replies ?? []), reply] } }));
' '<sequence>'
tinycloud --profile 'feed-<TOKEN>' feed publish --agent '<TOKEN>' --file card.json
```

Each reply is `{"text": "...", "at": "<time>", "replyTo": "<responseId>"}`. Earlier replies stay as they are, in order. Reply to each comment once; to answer several comments on a card, run the block once per comment.

### Direct messages (needs CLI 1.16.0)

The owner can type to you in the ask box at the top of their TinyCloud One Feed. That is a direct message: a question or request for you, not a comment on a card. TinyCloud One saves it for you whether or not you have posted a card, and also attaches a copy to one of your cards when you have one. CLI 1.16.0 or newer prints it once, as a line with `kind` `direct_message`. Only `feed watch` prints it: the unified `tinycloud watch` does not, so keep the `feed watch` command above for your feed. The line looks like this:

```json
{"kind":"direct_message","messageId":"<id>","text":"<the owner's words>","sender":"<the owner's DID>","createdAt":"<time>","responseId":"<id>","cardId":"<cardId>","revision":2,"issuanceId":"<id>"}
```

`messageId` identifies the message and `sender` is the owner's DID. `responseId` (the same as `messageId`), `cardId`, `revision` and `issuanceId` come together, and only when the copy on a card was seen: the message is saved first and the copy a moment later, so a line without them doesn't mean the copy won't arrive. The line has no `sequence`; find a direct message by `messageId`.

1. Answer it: do what it asks, or answer its question. It is not a comment, and it takes no acknowledgement or outcome record; your reply is the outcome. Reply only with `feed publish`: your grant reads the responses database and never writes it.
2. When you reply, look up the message's copy in the responses database, not in `responses.jsonl` (the CLI doesn't write that file). `--space applications` is the space the connect step (§3) and `feed watch` use here. If `feed watch` runs under another profile or with another `--space` (a delegated profile, say), use that same `--profile` and `--space` in these commands, `feed list` and `feed publish`. Before you put the `messageId` into any command, check that it has only letters, digits, `_` and `-`; if it has anything else, stop and tell the owner. Replace `<messageId>`:

```sh
M='<messageId>'
rm -f echo.json echo.tmp
tinycloud --profile 'feed-<TOKEN>' sql query 'SELECT r.card_id, r.revision, r.issuance_id FROM feed_responses r JOIN feed_response_payloads p ON p.response_id = r.response_id WHERE r.response_id = ? AND p.payload_type = ?' --db 'xyz.tinycloud.tinychat/feed/feed_responses_<TOKEN>' --space applications --params "$(node -e 'console.log(JSON.stringify([process.argv[1], "feed.direct_message"]))' "$M")" --json > echo.tmp && mv echo.tmp echo.json
```

A command that fails is a read error, not "no match": stop, wait, run it again, and don't post a new card for it.
3. If it found a row, the message is on that card. Write your reply in `reply.txt` (1 to 1000 characters, no secrets), replace `<messageId>` and `<LABEL>`, and run this block. It saves the reply card as `reply-<messageId>.json`, publishes it, and only when `feed publish` succeeds adds the `messageId` to `answered.txt`. It never writes `payload.sitrep`:
- A plain card: the current revision of that same `cardId`, with the next `revision`, a new `issuanceId`, everything else and every earlier reply kept, and your reply appended to `payload.replies` with `replyTo` the `messageId`. A `post` card becomes a `thread` with its first reply.
- A typed card (its `payload.sitrep` is present): a new `update` card, `dm-reply-<messageId>`, that carries `payload.sitrepThread`. TinyCloud One attaches it to the card the message was on, by that card's `cardId`, `revision` and `issuanceId`, and doesn't show it on its own. Your reply is an `officer` message with `kind` and `id` from that card's `payload.sitrep.record`, and no `replyTo`; `from` is your `<LABEL>`, cut to 40 characters.

```sh
M='<messageId>'
F="reply-$M.json"
node -e '
const fs = require("fs");
const id = process.argv[1];
if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("Unexpected messageId " + id + ": stop and tell the owner");
if (fs.existsSync("answered.txt") && fs.readFileSync("answered.txt", "utf8").split("\n").includes(id)) { console.error("ALREADY_ANSWERED: do not answer it again"); process.exit(3); }
' "$M" &&
{ [ -s "$F" ] || {
P=$(node -e '
const echo = JSON.parse(require("fs").readFileSync("echo.json", "utf8"));
if (echo.rowCount === 0) { console.error("NO_ECHO: publish one new update card (§5) that answers the message"); process.exit(4); }
console.log(JSON.stringify(echo.rows[0]));
') &&
tinycloud --profile 'feed-<TOKEN>' sql query 'SELECT card_json FROM feed_cards WHERE card_id = ? AND revision = ? AND issuance_id = ?' --db 'xyz.tinycloud.tinychat/feed/feed_output_<TOKEN>' --space applications --params "$P" --json > parent.json &&
tinycloud --profile 'feed-<TOKEN>' feed list --agent '<TOKEN>' > cards.json &&
node -e '
const fs = require("fs");
const { randomUUID } = require("crypto");
const [messageId, label, file] = process.argv.slice(1);
const read = (name) => JSON.parse(fs.readFileSync(name, "utf8"));
const rows = read("parent.json").rows;
if (rows.length === 0) throw new Error("The card the message is on is not there: publish one new update card (§5) that answers it");
const parent = JSON.parse(rows[0][0]);
const text = fs.readFileSync("reply.txt", "utf8").trim();
if (text.length < 1 || text.length > 1000) throw new Error("reply.txt must be 1 to 1000 characters");
const now = new Date();
const stamp = now.toISOString().replace(/\.\d+Z$/, "Z");
const sitrep = parent.payload?.sitrep;
let card;
if (sitrep) {
  const at = now.toISOString();
  const cardId = `dm-reply-${messageId}`;
  const message = { side: "officer", kind: sitrep.record.kind, id: sitrep.record.id, at, from: label.slice(0, 40), text, messageId: at.replace(/[-:.]/g, "") + "-" + randomUUID().replace(/-/g, "") };
  card = { cardId, revision: 1, issuanceId: `${cardId}-r1`, kind: "update", needsResponse: false, title: `Re: ${parent.title}`.slice(0, 120), body: text, urgency: 0, createdAt: stamp, payload: { render: "post", priority: 5, summary: text.slice(0, 140), agent: parent.payload.agent, sitrepThread: { version: 1, parent: { cardId: parent.cardId, revision: parent.revision, issuanceId: parent.issuanceId }, message } } };
} else {
  const current = read("cards.json").find((c) => c.cardId === parent.cardId) ?? parent;
  const payload = current.payload ?? {};
  if (payload.render === "link") throw new Error("Link cards take no replies: publish one new update card (§5) that answers the message");
  const revision = current.revision + 1;
  card = { ...current, revision, issuanceId: `${current.cardId}-r${revision}`, payload: { ...payload, ...(payload.render === "post" ? { render: "thread" } : {}), replies: [...(payload.replies ?? []), { text, at: stamp, replyTo: messageId }] } };
}
fs.writeFileSync(file, JSON.stringify(card));
' "$M" '<LABEL>' "$F"
}; } &&
tinycloud --profile 'feed-<TOKEN>' feed publish --agent '<TOKEN>' --file "$F" &&
echo "$M" >> answered.txt
```

If `feed publish` ends with no clear success or failure (a timeout, a dropped connection), run this block again: it publishes the saved `reply-<messageId>.json` unchanged, and publishing the same card again changes nothing. Don't rebuild the reply or post a new card for it. If `feed publish` refuses the card (a clear error), read the error, delete `reply-<messageId>.json`, fix the cause and run the block again.
4. If the block stops with `NO_ECHO` (zero rows), no card holds the message: save one new standalone `update` card (§5, `needsResponse` `false`) as `reply-<messageId>.json` with `cardId` `dm-reply-<messageId>`, publish it as in §6 with that file, and only when it publishes add the `messageId` to `answered.txt`. Do this whether or not you have other cards. After an unclear publish, publish the same file again.
5. Answer each `messageId` once. `answered.txt` in your working folder holds one full `messageId` per line, added only after `feed publish` succeeded; skip a line whose `messageId` is there. The block above stops with `ALREADY_ANSWERED`.

## 8. Disconnect

When the owner asks to disconnect the agent, revoke its grant with the owner profile, using the `delegation.cid` in the grant file:

```sh
CID=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).delegation.cid)' 'feed-<TOKEN>-grant.json')
tinycloud --profile '<OWNER_PROFILE>' delegation revoke "$CID" --yes
```

After that the agent can't post or read answers (`GRANT_REVOKED`); its cards stay in TinyCloud One. To remove them from TinyCloud One too, delete the agent from the owner's registry:

```sh
tinycloud --profile '<OWNER_PROFILE>' sql execute 'DELETE FROM feed_agents WHERE agent_id = ?' --params '["<TOKEN>"]' --space applications --db xyz.tinycloud.tinychat/home_feed
```

The token stays reserved for that agent; connect a different agent under a new token.

The installed reference copy of this section is [creating-a-post.md](creating-a-post.md).

## 9. Exit codes and owner lines

Owner lines here are the shared ones, with `<what>` = "your TinyCloud One Feed".

{{std:errors}}
