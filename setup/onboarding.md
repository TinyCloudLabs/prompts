> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/onboarding.md` and follow that text. Summaries drop the shell blocks you must run.

# Set up TinyCloud for the person you're working for

Give any AI agent this page, and it sets you up so it can act for you in your own TinyCloud: you sign in (or create an account) with OpenKey and approve what it may do. Then it carries on with what you asked for.

This page is the shared approval and task-routing reference. Start setup from [the client router](https://agents.tinycloud.xyz/connect.md), which selects an executable quickstart with a validated installer client.

- **You approve:** two OpenKey screens. The first signs you in, or creates your account, and lets the agent read, change and delete your apps' data for 30 days. The second lets it see which spaces and apps you have, read-only, for 30 days. Each screen shows exactly what it grants before you approve. There's no code to send back: tell your agent when you've approved.
- **Then:** the agent continues with your request. If it needs more, it asks you on another OpenKey screen.
- **Undo:** see [Undo](#undo).

## How this works

The agent's TinyCloud CLI makes a key on the computer it runs on: the owner's computer, or the agent's own workspace. The owner approves two OpenKey screens on any device. Each short link names a signed request; only the requesting CLI can collect and verify the encrypted result. The agent sends the link, and reruns the command when the owner next writes. No pasted code or localhost callback is needed, including from a phone or a remote agent. The owner tells the agent when approval is complete; hosted MCP uses approval links too.

After an interruption, rerun the same command with the same profile to resume the pending approval. The owner can revoke a grant at https://account.tinycloud.xyz/delegations.

## For the agent

{{std:read-raw}}

{{std:relay}}

The person you are talking to is the **owner**. Onboarding sets up three things so you can act for them: a TinyCloud profile for them on this computer, their sign-in with OpenKey, and a starting grant. Keep their original request; after onboarding, continue it in this conversation without asking for another link.

Pick the route for where you run:

- **You can install and run the TinyCloud CLI**, on the owner's computer or in your own workspace: follow [CLI](#cli). This is the preferred route.
- **Otherwise, if you support remote MCP** (for example ChatGPT, Claude, Gemini, Grok or Perplexity): follow [MCP](#mcp).

### Principles

Follow these on every TinyCloud page.

1. **Permission comes from the owner.** A grant lets you do only what it names. When you need something you don't have, ask the owner for it through OpenKey; don't work around it.
2. **Ask as few times as you can.** Ask for what the task needs in one request, and tell the owner up front how many approvals are coming.
3. **The owner never sees raw permissions.** Give them the OpenKey link; OpenKey shows the request in plain words. Never show them a delegation, a permission list or JSON to approve.
4. **Every request comes with its link.** When you ask the owner to approve or fetch something, give the link and one line saying what to do, in the same message.
5. **Grants are fine; secrets are not.** An OpenKey link, the grant it produces and a delegation only work for the agent they were made for. Never ask for a password, private key, session key, recovery phrase, API key or secret value, and never read out or copy a profile's `key.json` or `session.json`, or the part of a share link after `#`.
6. **Send only links you started.** Give the owner only OpenKey links that your own command or tool returned in this conversation.
7. **No account needed first.** The owner doesn't need to have used TinyCloud before: OpenKey creates their account during the first approval.

## CLI

The named client page runs the canonical quickstart. If an agent reached this reference directly, it must return to [the client router](https://agents.tinycloud.xyz/connect.md) or use the [unknown-CLI fallback](https://agents.tinycloud.xyz/connect/cli.md); do not copy a block from this page or substitute a `PATH` command.

The quickstart resolves the selected absolute executable, runs that path's `--version` exactly once, and runs `onboard --timeout 1s`. It prints only `ONBOARD_EXIT <code>` after the CLI. The CLI's stderr `Next:` line is the authority; no wrapper may print a competing instruction.

**Exit 8 is pending only when stdout contains a non-empty `pending.approvalUrl`.** The owner hasn't approved yet. The object has `step` (1 or 2), `of` (2), `approvalUrl` (the link) and `expiresAt`; stderr shows the same link on the line after `Approve in OpenKey (open the complete link):`. Send each new link as the complete URL on its own line, followed by: "Open this link and approve, then tell me." Then end your turn. When the owner next writes, rerun the identical quickstart command: it resumes the same approval. Before the first link, say this text word for word:

> I'll set up TinyCloud so I can act for you. OpenKey (openkey.so) is TinyCloud's sign-in service, where you approve my access. Your apps, like a todo list or meal log, keep their data in TinyCloud spaces you control. You'll approve two OpenKey screens: first, sign in (or create your account) and let me read, change and delete your apps' data for 30 days; then let me see which spaces and apps you have, read-only, for 30 days. Each approval names what it covers, and you can end it any time at account.tinycloud.xyz/delegations.

When a rerun shows step 2's link, send it at once without repeating the first-link text. Never resend a link already written in this conversation. Exit 8 is the normal wait and never counts toward a retry limit.

- **Exit 0, stdout `"onboarded": true`:** retain the returned `profile`, `ownerDid` and `host`. The quickstart runs the test read. Send "TinyCloud is set up.", then continue [the owner's goal](#the-owners-goal). For setup only, say the owner can ask next about records, sharing, stored API keys or meetings. Create no records.
- **`TC_OLDER <version> <path>`:** the operator selected that older CLI. Tell the owner in one line that it is older than required `1.6.6`, and stop; do not replace it.
- **Exit 6:** rerun the identical command once. If it exits 6 again, tell the owner exactly "I can't set up TinyCloud right now. Please ask me again later.", then put the stderr error code on its own line and stop.
- **`SPACE_SETUP_PENDING`:** tell the owner storage is still being set up, wait a minute and rerun the identical command. Do not ask for another approval.
- **`PROFILE_NOT_ONBOARDABLE`:** preserve the existing profile. Inspect the selected executable's `status --json`; use the owner's existing account and permissions where possible instead of overwriting them.

Never run `onboard --code`: automatic links have no code. Send a link only to the owner in this live conversation, never on a card or in an inbox.

## MCP

**1. Connect TinyCloud.** If TinyCloud tools aren't available yet, give the owner the steps for their app from [Set up TinyCloud](connect.md), then stop until they've connected. Signing in there with OpenKey creates their account if they don't have one.

**2. Connect the account.** Call `tinycloud_connect`. If it returns `approvalUrl`, send it with this line: "Open this link, check what it asks for, and approve. Then tell me to continue." It lets you see which spaces and apps the owner has, read-only, for 30 days. When they say to continue, call `tinycloud_connect` again until it reports `connected`.

**3. Continue.** Go to [the owner's goal](#the-owners-goal) and use the TinyCloud tools for it. When a tool returns `authority_required` with `approval.url`, send that link with the same line, wait, then call the same tool again unchanged.

## The owner's goal

Fetch the guide for what the owner asked for yourself and follow it from the start, in this conversation. Most guides reuse this profile and sign-in; publishing and Secrets each have their own single approval. If the task needs more than the starting grant, ask once with one OpenKey link (see [Asking for more later](#asking-for-more-later)) and say in one line what it's for.

| The owner wants to | Guide |
| --- | --- |
| Keep records or build a small app: meals, weight, workouts, todos | [/apps](tc-apps.md) |
| Share a document or page | [/share](share.md) |
| Publish a page with a link | [/publish](publish.md) |
| Use an API key or other secret | [/secrets](secrets.md) |
| Ask about their meetings (CLI route only) | [/chat](../apps/tinychat/setup.md) |
| Post to their TinyCloud One Feed | [/feed](https://agents.tinycloud.xyz/feed) |
| Let you work with another person's agent | [/courier](courier.md) |
| Something not listed here | The ability list at [/setup](README.md) |

With MCP, use the connected TinyCloud tools for the goal. The hosted MCP has no meeting tools yet, so meetings use the CLI route. For meetings, or anything else the tools don't cover, tell the owner it needs an agent that can install and run the TinyCloud CLI.

### Asking for more later

When the task needs a permission not already granted, keep the same profile, host and owner and request only that missing access:

```sh
TC='<TC_BIN>'
"$TC" auth request --cap 'tinycloud.kv:<space>:<path>:<actions>' --grant --no-popup --expiry 30d
```

For this link-based `auth request --grant`, use the shared table's persistent-session rule below. It has no `--timeout` and blocks until the approval is resolved; it does not return a pending-link result. Run it in a persistent shell session that streams stderr and stays alive while you reply. Send the complete URL exactly as printed on its own line as soon as it appears, including everything after `#` (never retype or shorten it), with one line on what it allows and this line: "Open this link and approve; tell me when you're done." There's no code; never ask the owner for one. A request that covers more than one space prints one link per space; send each the same way. Then wait for the owner and read the command's final output: JSON with `"changed": true` means the grant is saved on this profile (`"changed": false` means it already had it; no link is printed then). If your shell tool cannot keep this process alive while you reply, stop and ask for a supported flow; do not run it as a one-shot command. It retrieves the result automatically; use the shared exit table when it finishes. Do not add `--paste`, which deliberately selects the older long-URL manual flow.

## Exit codes and owner lines

{{std:errors}}

## Undo

For the owner. Every approval ends on its own after 30 days. To end one sooner, revoke it at https://account.tinycloud.xyz/delegations. `tinycloud auth logout`, run in your own terminal, signs out this computer only.
