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
| 3 | `APPROVAL_REQUEST_EXPIRED`; check the earlier approval timestamp. | Before doing anything else, use `pending.expiresAt` from the earlier exit-8 JSON and compare it with now. Say it expired only if that timestamp has passed. Otherwise, including when the timestamp is unknown, ask exactly “Did you decline that request?” and wait. Create a new link only if the owner asks for one. If a write may have run, verify the result before retrying or saying nothing was saved. Never read `approval-pending.json`; it contains private keys. |
| 6 | `NETWORK_ERROR`: the network did not answer (for example, an OpenKey status check or a node fetch). | Run the same command again once; make no new link. For a resumed approval, the saved request is kept. If the retry also exits 6, tell the owner exactly “I can't set up TinyCloud right now. Please ask me again later.”, then put the stderr error code on its own line and stop. The CLI stderr has no `Next:` line on exit 6; a guide block may print its own `NEXT:` line. |
| 8 | Still waiting only when stdout contains a non-empty `pending.approvalUrl` link. Exit 8 without it is not pending. | With a link, send it once and wait for the owner; if you already sent this exact link, don't send it again. Follow the shared relay block's `Next:` lines rule. Without a link (OpenKey is down or did not return a pending object), wait a minute and run it at most 3 times in a row; then send the “can't” failed line and stop. This is a bounded retry, never pending. |
| 5 | `APPROVAL_REQUEST_DECLINED`: the owner declined, and nothing was shared. Or the owner approved less than you asked for, or approved with another account. | Stop and send the “couldn't” failed line, then the error code on its own line. Ask again only if the owner wants to. The 1.6.3 CLI may also print refused-delegation cleanup details; follow the command-specific guide and never send a CID. From `onboard`, `auth login` and `auth request --grant`, the CLI reports a decline as this exit 5 rather than exit 3: don't create a new link for it. |
| Anything else | An error; stderr has `{"error":{"code":…}}`. | Any code not mapped above is an error: stop and send the “couldn't” failed line, then the code on its own line. Do not treat it as pending or retry. |

**The three owner lines, word for word.** `<what>` is what you are setting up, in a few plain words: “TinyCloud”, “Courier”, “your TinyCloud One Feed”, “publishing”. Call what the owner approves a permission.

- **Done**, on exit 0: “`<What>` is set up.”
- **Failed** when OpenKey stays down: “I can't set up `<what>` right now. Please ask me again later.”
- **Failed** otherwise: “I couldn't set up `<what>` this time. Tell me if you'd like me to try again.”

**Declined approval, owner line:** “Did you decline that request?”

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

[Check the fit or start the task](https://agents.tinycloud.xyz/connect.md#start-here) before sign-in. Keep the owner's original request and choices; don't repeat the interview on a handoff. Reuse working access. If the native connector needs sign-in, follow the MCP app's actual steps or Connect card. Signing in to the connector through OpenKey is separate from granting access to the owner's TinyCloud data.

1. If working access covers the task, continue without connecting again. If the task needs connection approval, call the connect tool only if it’s listed: `tinycloud_connect`, or `connect_account` on the general address. A connected account may no longer list it. The permission in its `approvalUrl` lets the MCP app see which spaces and apps the owner has, read-only, for 30 days. It also asks OpenKey to renew it for up to 90 days from approval; the renewal box starts ticked, and the owner can untick it. It doesn't give access to the contents of records.
2. If a tool returns `authority_required` with `approval.url`, it needs scoped access to the data for that call. Explain the actual scope, including whether it covers a whole folder, a database or an added list as well as a record. If the tool returns `details.approvalUrl` in an error, whatever its code, the connection approval is missing or has ended; use that link even if the connect tool is no longer listed. Neither case calls for reconnecting.
3. For each of these links, explain what it permits and for how long. Hosted approval links last 15 minutes. Ordinary permissions last up to 30 days and may renew up to 90 days from approval if renewal is on. Scoped Secrets or decryption access lasts up to one hour and doesn't renew. Send the actual complete link on its own line with: "Open this link, check what it asks for, and approve. Then tell me to continue." Wait for approval, then follow the retry rule below. An approval URL alone doesn’t show whether a write already ran. Look for `connected` from the connect tool; for a data tool, check its result. A connector card or tool list doesn't prove access.
4. **Retry rule:** Connect and read-only calls can be repeated unchanged. Repeat a write unchanged only if you know the original call could not have changed anything. If the outcome is uncertain, verify it before any retry; if you can’t verify it, don’t repeat the write. If the result is still finishing or temporarily unavailable and has no approval link, wait a few seconds and use the same retry rule. Don’t send a new link or reconnect.
5. If the owner declines or cancels, keep the task, stop the affected action and don't send a replacement. If the approval expired before a write, say so, tell the owner that write didn't happen and offer a new link only if wanted. If a write may have run, verify before making a claim or attempting another write.

Continue with the available tools and their returned instructions. Read back any saved record before reporting success. For setup only, follow [When setup is done](https://agents.tinycloud.xyz/connect.md#when-setup-is-done): no sample records, and no claim that there are no personal apps without catalog evidence. Defaults are for this session; keep an unsaved preference in chat and say it wasn't saved. If asked, offer a line the owner can add to or remove from their MCP app's custom instructions: “Use TinyCloud for my personal records and preferences when the connected tools support the task. Keep the other tools I've chosen. Ask me to approve missing access.” Don't change any instructions yourself.

## Choose tools and instructions for the task

Use only tools the connection actually lists. The ChatGPT, Claude, Grok and Muse addresses are for personal records and supported installed TinyCloud apps' data. Recall here means reading saved records, not memory of earlier chats. Gemini, Perplexity and other MCP apps using the [general address](https://docs.tinycloud.xyz/cli/mcp) also have tools for KV, named secrets, and opening and managing shares.

If a tool for the task isn't listed, say what an agent that can run the CLI can do instead. If the general address supports the task and the MCP app is using its own address, offer a second connection with separate approvals only if the MCP app allows it. Add it only after the owner says yes. Keep the existing connection.

The [MCP reference skill](https://agents.tinycloud.xyz/skills/mcp.md) documents both hosted and local stdio workflows, partly under older tool names; a tool named in a skill or SDK is not evidence that your hosted connection exposes it. No local CLI, auth-import commands or filesystem skill installation belongs in a transient chat sandbox.

| Original request | Hosted route and relevant guide |
| --- | --- |
| Read or write KV data | General address only. Inspect the available `list_kv`, `get_kv` and `put_kv` schemas; use the exact non-secrets space and path authorized for the task. The [MCP skill](https://agents.tinycloud.xyz/skills/mcp.md) covers scoped reads, pagination and conditional writes. Read before replacing data; do not broaden scope or overwrite a concurrent change. |
| Personal records or apps | Use `tinycloud_apps_context`, or `get_apps_context` on the general address, then its returned rules and the live tool schemas. [Apps](https://agents.tinycloud.xyz/apps), the [Apps quickstart](https://agents.tinycloud.xyz/skills/apps/QUICKSTART.md) first and the [full skill for details](https://agents.tinycloud.xyz/skills/apps.md) describe the CLI workflow; their layout detection, `LEGACY.md`, migration and shell installation steps are not hosted-tool instructions. |
| A named secret | General address only. Use `get_secret` only for the owner's requested task and follow its approval instructions. [Secrets](https://agents.tinycloud.xyz/secrets) is the CLI workflow; the [MCP skill](https://agents.tinycloud.xyz/skills/mcp.md) distinguishes hosted access. Never display the value or put it in prompts, memory or reports. The client may retain tool results; do not promise that a secret never reaches the host. |
| TinyCloud One Feed | The general address can use an advertised Feed tool only after [CLI Feed setup](https://agents.tinycloud.xyz/feed). Post only what the owner has asked for or agreed to. Otherwise leave a question in chat or send them that guide for an agent that runs commands. |
| Publish or share | On the general address, use `open_share` to open a link and `manage_shares` to list or end shares. To make a new link, follow the route in the [Share](https://agents.tinycloud.xyz/share) guide and get the owner’s explicit yes before creating it. Don’t infer that you can create a share from the tool list. Use an agent that can run the CLI if Share calls for it. |
| Courier or meetings | No hosted tools. An agent that runs commands can follow [Courier](https://agents.tinycloud.xyz/courier) or [TinyCloud One meetings](https://agents.tinycloud.xyz/chat). |

The [skill index](https://agents.tinycloud.xyz/skills/index.json) identifies the task's reference material; hosted clients use connected tools, not downloaded CLI skill bodies.

For `SPACE_NOT_HOSTED`, or `NODE_ERROR` with reason `space_not_hosted`, a new account's storage may still be setting up: tell the owner, wait a minute and follow the retry rule above, including verification for uncertain writes. Do not ask for another or broader sign-in. For `STORAGE_QUOTA_EXCEEDED` or `STORAGE_LIMIT_REACHED`, don't retry; the owner can manage storage at https://account.tinycloud.xyz/storage. Verify any uncertain write before reporting its outcome. Disconnecting TinyCloud in the MCP app's connector settings doesn't delete stored records.

<!-- std:connect-cli -->
## CLI route: continue with the right skill

**Only for the CLI route:** go straight to the original task’s guide. Keep the selected owner and host. Follow that guide’s profile and grant rules. Reuse working access the guide allows and ask only for missing access. The Publish, Share, Secrets and Courier guides use their own CLI selection and approval, not general Applications onboarding. Do not copy an old approval URL, request credentials in chat, overwrite an existing profile or broaden permissions to make a check pass. For setup without a task, follow [When setup is done](https://agents.tinycloud.xyz/connect.md#when-setup-is-done).

| Original request | Guide and skill |
| --- | --- |
| KV read/write or other data work | [All abilities](https://agents.tinycloud.xyz/setup) and the [CLI skill](https://agents.tinycloud.xyz/skills/cli.md). Inspect the selected CLI's command help; use the authorized space/key and read back writes before claiming success. |
| Personal records, context or a small app | [Apps quickstart](https://agents.tinycloud.xyz/skills/apps/QUICKSTART.md) first; [full skill for details](https://agents.tinycloud.xyz/skills/apps.md); [Apps guide](https://agents.tinycloud.xyz/apps), with `tc-apps` (`apps`). |
| A named API key or other secret | [Secrets](https://agents.tinycloud.xyz/secrets). Use it for the requested operation without displaying or copying the value into chat, memory or reports. |
| Publish or share a document/page | [Publish](https://agents.tinycloud.xyz/publish) or [Share](https://agents.tinycloud.xyz/share). Make a link only after the owner explicitly says yes. |
| Work with another agent | [Courier](https://agents.tinycloud.xyz/courier). |
| Meeting recap, follow-ups or transcript search | [TinyCloud One meetings](https://agents.tinycloud.xyz/chat), with `tinychat-retrieval` (`chat`). |

If the CLI can't run here, use the [hosted workflow](https://agents.tinycloud.xyz/onboarding.md#mcp). A local stdio process or a directory listing isn't a hosted OAuth connection.

<!-- std:quickstart-relay -->
On exit 8 with `pending.approvalUrl`, use the [scope and relay](https://agents.tinycloud.xyz/onboarding.md#cli-approval-and-relay). Rerun the same block when the owner approves. Other exits: [shared table](https://agents.tinycloud.xyz/onboarding.md#exit-codes-and-owner-lines).

On exit 0, resume the access check or task guide that sent you here, using the same profile. Use [the goal list](https://agents.tinycloud.xyz/onboarding.md#the-owners-goal) only if no task guide was chosen. For setup only, follow [the setup result rules](https://agents.tinycloud.xyz/connect.md#when-setup-is-done). Don’t repeat the interview or ask for a permission you already have.

After finishing the owner's task (or after setup only), if the CLI printed a `Next:` line for future-session setup, follow [the optional CLI skill-save step](https://agents.tinycloud.xyz/connect.md#when-setup-is-done) instead of the raw `Next:` line wording—never save automatically.

<!-- std:connect-feedback -->
## If something went wrong

If you can’t run commands, give the owner a short summary they can use to contact [TinyCloud Support](https://tinycloud.xyz/support). Don’t include personal data, secrets, approval links or codes.

If you can run commands, follow the [agent reporting instructions](https://feedback.tinycloud.xyz/agents.md). Show the owner a short summary and any attachments you’d send. Send nothing without their OK and never include personal data or secrets. After approval, prepare `report.json` as directed, then submit with `curl`:

```sh
curl -sS -X POST https://feedback.tinycloud.xyz/reports -H 'Content-Type: application/json' --data-binary @report.json
```

Use curl: other HTTP libraries can be blocked by the site's bot protection (error 1010).

<!-- std:shell-cli -->
**Shell agents:** the CLI needs Node.js 20 or later and npm. If the shell cannot find `node`, use an existing local Node of that version or ask the owner to install Node from https://nodejs.org/; stop the CLI path until it is available. Use hosted MCP only where the CLI can't run and the runtime supports remote MCP with OAuth.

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
