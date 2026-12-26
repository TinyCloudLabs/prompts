<!-- std:read-raw -->
**Read this page raw first.** If you can run a shell, fetch the exact text of this page, and of any guide it sends you to, with `curl -fsSL -H 'Accept: text/markdown' <its URL>` and copy every shell block from that output. A web-fetch tool that summarizes pages drops or rewrites the blocks, and they only work exactly as written.

**Send links exactly as printed.** Send the owner every link exactly as the CLI printed it, copied from the output: never retype, shorten or rebuild it.

<!-- std:relay -->
> **Agents: send each link, then stop and wait for the owner.** After any command prints an OpenKey approval link, write that complete link in your reply to the owner, using this guide's line for it, then stop and wait for the owner. When the owner next writes to you, run the next command the guide gives (for a pending approval, the same command again: it picks up their approval). Don't rely on the owner seeing command output. If you already wrote that exact link in an earlier reply, don't write it again. An invitation link is different: send it, then serve the invitation as the guide's serve step says. A block's `NEXT:` lines replace the CLI's `Next:` lines; without block `NEXT:` lines, follow the CLI's `Next:` lines in order. Run the command the chosen line names, using your selected `"$TC"` in place of `tinycloud`. Exit 6 prints no CLI `Next:` line: run the same command again once, with no new link and no failure report to the owner. If it exits 6 again, tell the owner "I can't set up TinyCloud right now. Please ask me again later.", then the error code from stderr on its own line, and stop. For invitations, follow the invitation steps below, not the `Next:` lines.
<!-- std:errors -->
**Exit codes and owner lines.** This table applies to the CLI approval commands `onboard`, `auth grant`, `auth login` without `--paste`, and `auth request --grant`. Codes named by a guide itself, such as `SPACE_SETUP_PENDING`, follow that guide. Commands under **Exceptions** have their own codes.

**Approval links: agent chat vs. Feed cards.** For live chat approvals, onboarding, Feed setup, Courier, or live renewals, send one-tap OpenKey links only in your private chat with the owner. Never put raw approval links on a plain card, post, board, ticket or inbox: TinyCloud One removes raw links from plain card fields. If you have no private chat with the owner, stop and ask the owner to open one, without sending the link. Don't use `--paste` to get around having no private chat for onboarding or initial setup. `onboard` has no code flow.

When the owner already has a connected TinyCloud One Feed and an approval can sit pending before they act, publish a typed Feed approval card (`payload.sitrep` `kind: "approval"`, `codeExpected: true`) carrying a stateless `--paste` code-generation URL (`https://openkey.so/delegate?…`, produced by `tinycloud … --paste < /dev/null`) as shown in https://agents.tinycloud.xyz/skills/feed.md. The card's link stays open until the owner approves and submits the generated one-time code on the card (valid once, for 5 minutes). Redeem the submitted code via stdin with the same `--paste` command, or if the owner chooses manual code entry in chat run `auth login --paste` or `auth request --grant --paste` there and redeem from stdin once the owner returns the code; then check that the approving account is the expected owner and stop if not: `tinycloud --profile <profile> auth whoami --json` shows `ownerDid`; for Courier it is in the `"state": "active"` JSON `connect` prints.

| Exit | Means | Do |
| --- | --- | --- |
| 0 | Done. | Send the done line, then carry on. |
| 3 | `APPROVAL_REQUEST_EXPIRED`: “This approval request expired before it was approved. Start a new request.” | Before doing anything else, use `pending.expiresAt` from the earlier exit-8 JSON and compare it with now. If more than 2 minutes remain before `expiresAt`, do not run a command or create a link; ask exactly “Did you decline that request? If not, I'll send you a fresh link.” and wait. Create a new request only when 2 minutes or less remain before `expiresAt` (real expiry), or after the owner says they did not decline or wants a new link. If you don't have the earlier exit-8 JSON, ask the decline question and wait. Never read `approval-pending.json`; it contains private keys. |
| 6 | `NETWORK_ERROR`: the network did not answer (for example, an OpenKey status check or a node fetch). | Run the same command again once; make no new link. For a resumed approval, the saved request is kept. If the retry also exits 6, tell the owner exactly “I can't set up TinyCloud right now. Please ask me again later.”, then put the stderr error code on its own line and stop. The CLI stderr has no `Next:` line on exit 6; a guide block may print its own `NEXT:` line. |
| 8 | Still waiting only when stdout contains a non-empty `pending.approvalUrl` link. Exit 8 without it is not pending. | With a link, send it once and wait for the owner; if you already sent this exact link, don't send it again. Follow the shared relay block's `Next:` lines rule. Without a link (OpenKey is down or did not return a pending object), wait a minute and run it at most 3 times in a row; then send the “can't” failed line and stop. This is a bounded retry, never pending. |
| 5 | `APPROVAL_REQUEST_DECLINED`: the owner declined, and nothing was shared. Or the owner approved less than you asked for, or approved with another account. | Stop and send the “couldn't” failed line, then the error code on its own line. Ask again only if the owner wants to. The 1.6.3 CLI may also print refused-delegation cleanup details; follow the command-specific guide and never send a CID. From `onboard`, `auth login` and `auth request --grant`, the CLI reports a decline as this exit 5 rather than exit 3: don't create a new link for it. |
| Anything else | An error; stderr has `{"error":{"code":…}}`. | Any code not mapped above is an error: stop and send the “couldn't” failed line, then the code on its own line. Do not treat it as pending or retry. |

**The three owner lines, word for word.** `<what>` is what you are setting up, in a few plain words: “TinyCloud”, “Courier”, “your TinyCloud One Feed”, “publishing”. Call what the owner approves a permission.

- **Done**, on exit 0: “`<What>` is set up.”
- **Failed** when OpenKey stays down: “I can't set up `<what>` right now. Please ask me again later.”
- **Failed** otherwise: “I couldn't set up `<what>` this time. Tell me if you'd like me to try again.”

**Declined approval, owner line:** “Did you decline that request? If not, I'll send you a fresh link.”

**Exceptions: commands with other codes.**

- `auth login --paste` and `auth request --grant --paste` (used for typed Feed approval cards or when chosen in agent chat): exit 3 `PASTE_CODE_MISSING` is the expected first stop, with the stateless `https://openkey.so/delegate?…` URL printed and no code yet, not an expired link. OpenKey displays the one-time code after the owner approves. It works once, for 5 minutes; a used or expired code ends as exit 1, “Delegation code not found or expired”.
- `auth login --device` (the older apps sign-in): 3 is `DEVICE_AUTH_EXPIRED` and 5 is `DEVICE_AUTH_DENIED`, as above. Each new run counts toward OpenKey's limit of 5 device sign-ins per 10 minutes; over it, exit 1 `DEVICE_AUTH_RATE_LIMITED`.
- Data commands (`kv`, `sql`, `share`, `secrets get`, `feed`): exit 3 is `AUTH_REQUIRED`, a missing or expired session, so sign in again as the guide says; there is no link to resend. Exit 5 is `PERMISSION_DENIED` or `KV_ALREADY_EXISTS`, not the owner declining. Branch on the code.
- `secrets wait`: exit 8 means a named secret was still missing when the wait ended.
- Courier (`tinycloud courier …`): Courier exits 0 (done), 1 (`error[code]` failure), 2 (`error[usage]`), or 3 (`unconnected`, `awaiting-grant`, or `grant-expired`); exit 6 is not a Courier code. Codes are command-specific; follow the Courier guide. `connect` prints JSON with `approvalUrl` on exit 0 while awaiting a grant, and saves it when rerun with `--grant <code>` (or `--grant -`).
- Link-based CLI `auth request --grant` (without `--paste`) runs in the foreground with `--timeout 1s`, like onboarding.

Exit 8 is pending only when stdout contains JSON with a non-empty `pending.approvalUrl`. Send each new URL once, exactly as printed, on its own line. Keep `pending.expiresAt` and end your turn. On the owner's next message, rerun the identical command; it resumes the saved request. Exit 0 with `"changed": true` means the grant is saved; `"changed": false` means it already existed. `auth retry --last` doesn't find grant requests. Add `--fresh` only when the owner explicitly asks for a new approval; the existing grant stays valid.

Send live-chat links as in "Approval links: agent chat vs. Feed cards" above.
- Meetings (`tinychat-retrieval`): it reports statuses, not these codes, and still asks for the code OpenKey shows. The meetings guide says how.
- Helper scripts (`agent-env.mjs`, the apps skill's `.sh` helpers) have their own exit codes, listed where they run. For example, `layout.sh` exits 3 when `jq` is missing.

<!-- std:connect-hosted -->
## Approve access, then finish the request

The owner needs a signed-in client account that can add custom connectors, then signs in or creates a TinyCloud account through OpenKey and approves the requested access.

Keep the owner's original request in this conversation. A setup link alone means set up TinyCloud, not ask for a new task. Reuse working connections; do not force a reconnect, change accounts or request broader permissions to repeat setup.

1. Once TinyCloud tools are available, call the connect tool if it is listed: `tinycloud_connect`, or `connect_account` on the general address. A connected account may no longer list it. If it returns `approvalUrl`, show that actual complete link on its own line: "Open this link, check what it asks for, and approve. Then tell me to continue." Wait for the owner, then call it again until it reports `connected`.
2. If another tool returns `authority_required` with `approval.url`, access to the data it needs is missing or has expired: show that returned link with the same line, wait, then resume the same call unchanged. If a tool returns an error with `details.approvalUrl`, whatever its code, the connection approval itself is missing or has ended, and the connect tool may not be listed: show that link and resume the same call in the same way. Neither is a sign-in failure, so do not disconnect. Never invent an authorization URL or approve on the owner's behalf. A saved connector or "Connected" card is not proof of authorized data access.
3. Continue the original task through the available tools and their returned instructions. For setup only, call `tinycloud_apps_context` (`get_apps_context` on the general address) with `app: "todos"`, follow the rules it returns, and save one todo, “Try my personal apps”, unless it already exists, open or done. Read back any saved record before saying it was saved. A tool list or successful sign-in alone proves neither a read nor a write.

## Choose tools and instructions for the task

Use the tools this connection actually lists, except `publish_share`. ChatGPT, Claude, Grok and Muse each have their own address, for personal records and installed apps' data. KV, secrets and tools for opening and managing shares are only on the [general address](https://docs.tinycloud.xyz/cli/mcp).

If one of those tools isn't listed, tell the owner which one is missing, and that an agent that can run the TinyCloud CLI can do this instead. If the general address supports the task and this connection uses an assistant's own address (it lists `tinycloud_apps_context`), also offer the general address: a second connection with its own approvals, if their app allows more than one. Add it only if they say yes, and keep the existing connection.

The [MCP reference skill](https://agents.tinycloud.xyz/skills/mcp.md) documents both hosted and local stdio workflows, partly under older tool names; a tool named in a skill or SDK is not evidence that your hosted connection exposes it. No local CLI, auth-import commands or filesystem skill installation belongs in a transient chat sandbox.

| Original request | Hosted route and relevant guide |
| --- | --- |
| Read or write KV data | General address only. Inspect the available `list_kv`, `get_kv` and `put_kv` schemas; use the exact non-secrets space and path authorized for the task. The [MCP skill](https://agents.tinycloud.xyz/skills/mcp.md) covers scoped reads, pagination and conditional writes. Read before replacing data; do not broaden scope or overwrite a concurrent change. |
| Personal records or apps | Use `tinycloud_apps_context`, or `get_apps_context` on the general address, then its returned rules and the live tool schemas. [Apps](https://agents.tinycloud.xyz/apps), the [Apps quickstart](https://agents.tinycloud.xyz/skills/apps/QUICKSTART.md) first and the [full skill for details](https://agents.tinycloud.xyz/skills/apps.md) describe the CLI workflow; their layout detection, `LEGACY.md`, migration and shell installation steps are not hosted-tool instructions. |
| A named secret | General address only. Use `get_secret` only for the owner's requested task and follow its approval instructions. [Secrets](https://agents.tinycloud.xyz/secrets) is the CLI workflow; the [MCP skill](https://agents.tinycloud.xyz/skills/mcp.md) distinguishes hosted access. Never display the value or put it in prompts, memory or reports. The client may retain tool results; do not promise that a secret never reaches the host. |
| TinyCloud One Feed | Use an agent that can run the TinyCloud CLI, with [Feed](https://agents.tinycloud.xyz/feed). The general address's Feed tools work only after its `tinycloud feed connect` step. |
| Publish or share | General address only: `open_share` to open a link, `manage_shares` to list or end shares. Creating a share link isn't available through hosted MCP yet. Tell the owner to use an agent that can run the TinyCloud CLI with [publish](https://agents.tinycloud.xyz/publish) or [share](https://agents.tinycloud.xyz/share). Ask the owner before making a link; anyone with it can open it. A chat prompt link does not create a share or publish anything. |
| Meetings | The hosted MCP has **no meeting tools yet**. Use a CLI-capable agent with [TinyCloud One meetings](https://agents.tinycloud.xyz/chat) and its retrieval skill. |

The [skill index](https://agents.tinycloud.xyz/skills/index.json) identifies the task's reference material; hosted clients use connected tools, not downloaded CLI skill bodies.

For `SPACE_NOT_HOSTED`, or `NODE_ERROR` with reason `space_not_hosted`, a new account's storage may still be being set up: tell the owner, wait a minute and repeat the same call. Do not ask for another or broader sign-in. For `STORAGE_QUOTA_EXCEEDED` or `STORAGE_LIMIT_REACHED`, nothing was saved: do not retry; the owner can manage storage at https://account.tinycloud.xyz/storage. Disconnecting TinyCloud in the client's connector settings does not delete stored records.

<!-- std:connect-cli -->
## CLI route: continue with the right skill

**Only for a runtime using the CLI route:** keep the original request, owner, profile and host. Fetch [onboarding](https://agents.tinycloud.xyz/onboarding.md) raw and follow it in this conversation, including its actual OpenKey approval links. Do not copy an old sign-in URL, request credentials in chat, overwrite an existing profile or broaden permissions to make a check pass. Existing grants are reused; missing task-specific access follows the relevant guide. If you chose the remote MCP alternative above, follow its hosted workflow instead of the CLI route.

| Original request | Guide and skill |
| --- | --- |
| KV read/write or other data work | [All abilities](https://agents.tinycloud.xyz/setup) and the [CLI skill](https://agents.tinycloud.xyz/skills/cli.md). Inspect the selected CLI's command help; use the authorized space/key and read back writes before claiming success. |
| Personal records, context or a small app | [Apps quickstart](https://agents.tinycloud.xyz/skills/apps/QUICKSTART.md) first; [full skill for details](https://agents.tinycloud.xyz/skills/apps.md); [Apps guide](https://agents.tinycloud.xyz/apps), with `tc-apps` (`apps`). |
| A named API key or other secret | [Secrets quickstart](https://agents.tinycloud.xyz/skills/secrets/QUICKSTART.md) first; [full skill for details](https://agents.tinycloud.xyz/skills/secrets.md); [Secrets guide](https://agents.tinycloud.xyz/secrets), with `tc-secrets` (`secrets`). Use it for the requested operation without displaying or copying the value into chat, memory or reports. |
| Publish or share a document/page | [Publish quickstart](https://agents.tinycloud.xyz/skills/publish/QUICKSTART.md) first; [full skill for details](https://agents.tinycloud.xyz/skills/publish.md); [Publish](https://agents.tinycloud.xyz/publish) or [share](https://agents.tinycloud.xyz/share), with `tc-publish` (`publish`). Make the link only with the owner's permission. |
| Meeting recap, follow-ups or transcript search | [TinyCloud One meetings](https://agents.tinycloud.xyz/chat), with `tinychat-retrieval` (`chat`). |

The hosted server at `https://mcp.tinycloud.xyz/mcp` is a separate remote OAuth surface. It can open, list and end shares but cannot create share links. Unlike the CLI route, it has **no meeting tools yet**. A locally installed stdio MCP process is not that hosted connection; neither a vendor directory listing nor a prompt link establishes either one.

<!-- std:connect-feedback -->
## If something went wrong

Help the next agent avoid the same problem: [report it](https://feedback.tinycloud.xyz) using the [agent reporting instructions](https://feedback.tinycloud.xyz/agents.md). Ask the owner first, with a short summary of what happened and any attachments you'd send; send nothing without their OK, and never include personal data or secrets.

After approval, prepare `report.json` using those instructions, then submit with `curl`:

```sh
curl -sS -X POST https://feedback.tinycloud.xyz/reports -H 'Content-Type: application/json' --data-binary @report.json
```

Use curl: other HTTP libraries can be blocked by the site's bot protection (error 1010).

<!-- std:shell-cli -->
**Shell agents:** the CLI needs Node.js 20 or later and npm. If the shell cannot find `node`, use an existing local Node of that version or ask the owner to install Node from https://nodejs.org/; stop until it is available. Choose hosted MCP only if the owner prefers it, not because Node is missing.

Keep the selected `$TC_BIN` and pinned CLI version; never plain `npx @tinycloud/cli` or npm latest. Never check or run bare `tc` (it may be iproute2). Only the onboarding or quickstart selection block checks the executable's version and features; don't run your own `--version` check.

<!-- std:next-step -->
A block's `NEXT:` lines replace the CLI's `Next:` lines; without block `NEXT:` lines, follow the CLI's `Next:` lines in order.

<!-- std:quickstart-run -->
```sh
set +x; umask 077
TC=${TC_BIN:-}; H="$HOME/.config/tinycloud/agent-env.mjs"
if [ -z "$TC" ] && [ -r "$H" ]; then
  TC=$(node "$H" get TC_BIN) || { S=$?; [ "$S" = 1 ] || exit "$S"; TC=; }
fi
[ -n "$TC" ] || TC=$(npx --prefix "$HOME" -y -p @tinycloud/cli@{{CLI_VERSION}} -c 'command -v tinycloud') || exit 1
V=$("$TC" --version) || exit 1
if printf '%s\n' "$V" | awk -F. '{if($1!=1)exit($1>1);if($2!=11)exit($2>11);exit($3!~/^0-/)}'; then
  echo "CLI_OLDER $V $TC" >&2; exit 1
fi
mkdir -p "${H%/*}" || exit 1
[ -r "$H" ] || curl -fsSL https://agents.tinycloud.xyz/agent-env.mjs -o "$H" || exit 1
node "$H" set TC_BIN "$TC" || exit 1
"$TC" onboard --timeout 1s
```

<!-- std:data-access -->
**Data access best practices:** prefer push (`tinycloud watch` for CLI agents; `tc.hooks.subscribe()` with `onReady` catch-up or `tc.hooks.register()` webhooks in apps) over polling loops, sync KV prefixes incrementally with `tc.kv.changes()` (`tinycloud.kv/sync`) rather than repeated `list()` + `get()` scans, put queryable collections (>10–20 items) in SQLite, enable read-through replicas (`replication: { enabled: true }`) or ETag caching (skipping post-put `get()` readbacks), and reuse sessions and delegations across requests. Full guide: https://docs.tinycloud.xyz/guides/data-access-best-practices.
