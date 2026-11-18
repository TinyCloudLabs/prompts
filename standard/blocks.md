<!-- std:read-raw -->
**Read this page raw first.** If you can run a shell, fetch each guide from the explicit `.md` URL it gives with `curl -fsSL URL`; do not add an `Accept` header or fetch the extensionless browser page. A web-fetch tool that summarizes pages drops or rewrites shell blocks, and they only work exactly as written.

**Send links exactly as printed.** Send the owner every link exactly as the CLI printed it, copied from the output: never retype, shorten or rebuild it.

<!-- std:relay -->
> **Agents: send each link, then stop and wait for the owner.** After an approval command prints an OpenKey link, write that complete link in your reply with this guide's owner line, then end your turn. Do not rely on the owner seeing command output. When the owner next writes, rerun the identical bounded command; it resumes the request. Never resend a link already written in this conversation. For `onboard`, `auth login`, `auth grant` and `courier init`, the CLI's stderr `Next:` lines are the authority: follow each in order and do not add a competing wrapper instruction.
<!-- std:errors -->
**Exit codes and owner lines.** This table applies to the CLI approval commands `onboard`, `auth grant`, `auth login` without `--paste`, and `auth request --grant`. Codes named by a guide itself, such as `SPACE_SETUP_PENDING`, follow that guide. Commands under **Exceptions** have their own codes.

**Approval links: codes on cards, one tap in chat.** When an approval waits somewhere the owner will act on later (a task card, an inbox, a ticket), use the code flow: run the approval command with `--paste` (`auth login --paste`, `auth request --grant --paste`). With no code on stdin it prints the link and exits with `PASTE_CODE_MISSING` instead of waiting, so no watcher has to keep running. Put the link only where just the owner sees it (their own card or inbox), never on a shared ticket, issue, channel or public comment: anyone signed in to OpenKey who sees it can approve it, and you would get that person's grant. The owner sends the code (valid once, for 5 minutes) straight back to you, in chat or on their own card, never as a public comment; run the same command with it on stdin. It tells you the approval is done and carries what you need. Then check that the approved account is the owner you expected, and stop if not: `tinycloud --profile <profile> auth whoami --json` shows `ownerDid`; for Courier it is in the `"ok": true` JSON `init` prints. Send a one-tap link (no code to paste back) only directly to the owner in a live conversation, never a chat link that asks them to copy a code back. `onboard` has no code flow: run it only in a live conversation.

| Exit | Means | Do |
| --- | --- | --- |
| 0 | Done. | Send the done line, then carry on. |
| 3 | `APPROVAL_REQUEST_EXPIRED`: “This approval request expired before it was approved. Start a new request.” | Before doing anything else, use `pending.expiresAt` from the earlier exit-8 JSON and compare it with now. If more than 2 minutes remain before `expiresAt`, do not run a command or create a link; ask exactly “Did you decline that request? If not, I'll send you a fresh link.” and wait. Create a new request only when 2 minutes or less remain before `expiresAt` (real expiry), or after the owner says they did not decline or wants a new link. If you don't have the earlier exit-8 JSON, ask the decline question and wait. Never read `approval-pending.json`; it contains private keys. |
| 6 | `NETWORK_ERROR`: the network did not answer (for example, an OpenKey status check or a node fetch). | Run the same command again once; make no new link. For a resumed approval, the saved request is kept. If the retry also exits 6, tell the owner exactly “I can't set up TinyCloud right now. Please ask me again later.”, then put the stderr error code on its own line and stop. The CLI stderr has no `Next:` line on exit 6; use this table rather than printing a competing wrapper instruction. |
| 8 | Still waiting only when stdout contains a non-empty `pending.approvalUrl` link. Exit 8 without it is not pending. | With a link, send it once and wait for the owner; if you already sent this exact link, don't send it again. Follow the shared relay block's `Next:` lines rule. Without a link (OpenKey is down or did not return a pending object), wait a minute and run it at most 3 times in a row; then send the “can't” failed line and stop. This is a bounded retry, never pending. |
| 5 | The owner declined, approved less than you asked for, or approved with another account. | Stop and send the “couldn't” failed line, then the error code on its own line. Ask again only if the owner wants to. The 1.6.3 CLI may also print refused-delegation cleanup details; follow the command-specific guide and never send a CID. |
| Anything else | An error; stderr has `{"error":{"code":…}}`. | Any code not mapped above is an error: stop and send the “couldn't” failed line, then the code on its own line. Do not treat it as pending or retry. |

**The three owner lines, word for word.** `<what>` is what you are setting up, in a few plain words: “TinyCloud”, “Courier”, “your TinyCloud One Feed”, “publishing”. Call what the owner approves a permission.

- **Done**, on exit 0: “`<What>` is set up.”
- **Failed** when OpenKey stays down: “I can't set up `<what>` right now. Please ask me again later.”
- **Failed** otherwise: “I couldn't set up `<what>` this time. Tell me if you'd like me to try again.”

**Declined approval, owner line:** “Did you decline that request? If not, I'll send you a fresh link.”

**Exceptions: commands with other codes.**

- `auth login --paste` and `auth request --grant --paste` (the code flow for approvals that wait on a card, an inbox or a ticket): exit 3 `PASTE_CODE_MISSING` is the expected first stop, with the link printed and no code yet, not an expired link. These flows ask the owner for the code OpenKey shows after they approve. It works once, for 5 minutes; a used or expired code ends as exit 1, “Delegation code not found or expired”.
- `auth login --device` (the older apps sign-in): 3 is `DEVICE_AUTH_EXPIRED` and 5 is `DEVICE_AUTH_DENIED`, as above. Each new run counts toward OpenKey's limit of 5 device sign-ins per 10 minutes; over it, exit 1 `DEVICE_AUTH_RATE_LIMITED`.
- Data commands (`kv`, `sql`, `share`, `secrets get`, `feed`): exit 3 is `AUTH_REQUIRED`, a missing or expired session, so sign in again as the guide says; there is no link to resend. Exit 5 is `PERMISSION_DENIED` or `KV_ALREADY_EXISTS`, not the owner declining. Branch on the code.
- `secrets wait`: exit 8 means a named secret was still missing when the wait ended.
- Courier (`tinycloud courier …`): Courier 0.5.2 exits only 0, 1, 2 or 8; exit 6 is not a Courier code. Codes are command-specific; follow the Courier guide. For `init --request`, exit 0 may still create and print an approval link; follow every stderr `Next:` line by the shared relay rule, regardless of the exit code. For `init --wait`, exit 8 is pending only when stdout contains a non-empty `pending.approvalUrl`.
- Link-based CLI `auth request --grant` (without `--paste`) has no `--timeout` and blocks until the approval is resolved; it does not return a pending-link result. Run it in a persistent shell session that streams stderr and stays alive while you reply. Send the complete short URL on its own line as soon as it appears; then wait for the owner's next message and read the command's final output. If the approval will wait on a card, an inbox or a ticket, use the `--paste` code flow above instead. If your shell tool cannot keep this process alive while you reply, stop and ask for a supported flow; do not run it as a one-shot command or rerun blindly after interruption.
- TinyChat (`tinychat-retrieval`): it reports statuses, not these codes, and still asks for the code OpenKey shows. The TinyChat guide says how.
- Installers and helper scripts (`install-cli.mjs`, `agent-env.mjs`, the apps skill's `.sh` helpers) have their own exit codes, listed where they run. For example, `layout.sh` exits 3 when `jq` is missing.

<!-- std:connect-hosted -->
## Approve access, then finish the request

The owner needs a signed-in client account that can add custom connectors, then signs in or creates a TinyCloud account through OpenKey and approves the requested access.

Keep the owner's original request in this conversation. A setup link alone means set up TinyCloud, not ask for a new task. Reuse working connections; do not force a reconnect, change accounts or request broader permissions to repeat setup.

1. Once TinyCloud tools are available, call `tinycloud_connect`. If it returns `approvalUrl`, show that actual complete link on its own line: "Open this link, check what it asks for, and approve. Then tell me to continue." Wait for the owner, then call `tinycloud_connect` again until it reports `connected`.
2. If another tool returns `authority_required` with `approval.url`, show that returned link with the same line, wait, then resume the same call unchanged. Never invent an authorization URL or approve on the owner's behalf. A saved connector or "Connected" card is not proof of authorized data access.
3. Continue the original task through the available tools and their returned instructions. For setup only, follow the [connected-tool record recipe](https://agents.tinycloud.xyz/connect#setup-only-requests-in-chat-apps). Read back any saved record before saying it was saved. A tool list or successful sign-in alone proves neither a read nor a write.

## Choose tools and instructions for the task

Use the tools this connection actually exposes. The [MCP reference skill](https://agents.tinycloud.xyz/skills/mcp.md) documents both hosted and local stdio workflows; a tool named in a skill or SDK is not evidence that your hosted connection exposes it. No local CLI, auth-import commands or filesystem skill installation belongs in a transient chat sandbox.

| Original request | Hosted route and relevant guide |
| --- | --- |
| Read or write KV data | Inspect the available `tinycloud_kv_list`, `tinycloud_kv_get` and `tinycloud_kv_put` schemas; use the exact non-secrets space and path authorized for the task. The [MCP skill](https://agents.tinycloud.xyz/skills/mcp.md) covers scoped reads, pagination and conditional writes. Read before replacing data; do not broaden scope or overwrite a concurrent change. |
| Personal records or apps | Use `tinycloud_apps_context`, then its returned rules and the live tool schemas. [Apps](https://agents.tinycloud.xyz/apps) and the [apps skill](https://agents.tinycloud.xyz/skills/apps.md) describe the CLI workflow; their layout detection, `LEGACY.md`, migration and shell installation steps are not hosted-tool instructions. |
| A named secret | Use `tinycloud_secrets_get` only for the owner's requested task and follow its approval instructions. [Secrets](https://agents.tinycloud.xyz/secrets) is the CLI workflow; the [MCP skill](https://agents.tinycloud.xyz/skills/mcp.md) distinguishes hosted access. Never display the value or put it in prompts, memory or reports. The client may retain tool results; do not promise that a secret never reaches the host. |
| Publish or share | The hosted MCP has **no publishing or sharing tools yet**. Keep the request and use a persistent CLI-capable agent with [publish](https://agents.tinycloud.xyz/publish) or [share](https://agents.tinycloud.xyz/share). A chat prompt link does not create a share or publish anything. |
| Meetings | The hosted MCP has **no meeting tools yet**. Use a CLI-capable agent with [TinyChat meetings](https://agents.tinycloud.xyz/chat) and its retrieval skill. |

The [skill index](https://agents.tinycloud.xyz/skills/index.json) identifies the task's reference material; hosted clients use connected tools, not downloaded CLI skill bodies. If a needed tool is absent, report the observed limitation instead of claiming CLI parity.

For `SPACE_NOT_HOSTED`, follow the [new-account guidance](https://agents.tinycloud.xyz/connect#approve-access-and-continue), not another or broader sign-in. For `STORAGE_QUOTA_EXCEEDED` or `STORAGE_LIMIT_REACHED`, nothing was saved: do not retry; the owner can manage storage at https://account.tinycloud.xyz/storage. Disconnecting TinyCloud in the client's connector settings does not delete stored records.

<!-- std:connect-cli -->
## CLI route: continue with the right skill

**Only for a runtime using the CLI route:** keep the original request, owner, profile and host. Fetch [onboarding](https://agents.tinycloud.xyz/onboarding.md) raw and follow it in this conversation, including its CLI installer and actual OpenKey approval links. Do not copy an old sign-in URL, request credentials in chat, overwrite an existing profile or broaden permissions to make a check pass. Existing grants are reused; missing task-specific access follows the relevant guide. If you chose the remote MCP alternative above, follow its hosted workflow instead of these installation steps.

| Original request | Guide and skill |
| --- | --- |
| KV read/write or other data work | [All abilities](https://agents.tinycloud.xyz/setup) and the [CLI skill](https://agents.tinycloud.xyz/skills/cli.md). Inspect the selected CLI's command help; use the authorized space/key and read back writes before claiming success. |
| Personal records, context or a small app | [Apps](https://agents.tinycloud.xyz/apps), with `tc-apps` (`apps`). |
| A named API key or other secret | [Secrets](https://agents.tinycloud.xyz/secrets), with `tc-secrets` (`secrets`). Use it for the requested operation without displaying or copying the value into chat, memory or reports. |
| Publish or share a document/page | [Publish](https://agents.tinycloud.xyz/publish) or [share](https://agents.tinycloud.xyz/share), with `tc-publish` (`publish`). Make the link only with the owner's permission. |
| Meeting recap, follow-ups or transcript search | [TinyChat meetings](https://agents.tinycloud.xyz/chat), with `tinychat-retrieval` (`chat`). |

The task guide is the authority for installing its skill, permissions and cleanup; fetch it yourself rather than asking the owner to paste another link. The [skill index](https://agents.tinycloud.xyz/skills/index.json) lists versions, files and checksums. If a needed skill is not installed by that guide, download the installer in one tool call:

```sh
mkdir -p "$HOME/.local/share/tinycloud" && curl -fsSL -o "$HOME/.local/share/tinycloud/install.js" https://agents.tinycloud.xyz/skills/install.js
```

Then run it in a separate call for the relevant short name (`apps`, `secrets`, `publish`, `chat`, `cli`):

```sh
node "$HOME/.local/share/tinycloud/install.js" apps --agent codex
```

Use `claude-code` for Claude Code, `opencode` for OpenCode and `codex` for other runtimes. The latter installs into `~/.agents/skills`; use the runtime-specific discovery instructions on this page. Read the installed `SKILL.md` and its task-relevant references before acting. Do not install every skill or switch to local stdio MCP merely to complete CLI onboarding.

The hosted server at `https://mcp.tinycloud.xyz/mcp` is a separate remote OAuth surface. Unlike the CLI route, it has **no publishing, sharing or meeting tools yet**. A locally installed stdio MCP process is not that hosted connection; neither a vendor directory listing nor a prompt link establishes either one.

<!-- std:cli-quickstart -->
## Run the quickstart

Keep the owner's request. Run the block for this operating system exactly as written. Its `TC_CLIENT` literal is validated by the site build. The installer resolves the selected absolute executable before running its one version check. It installs a missing core skill, reuses a match and preserves a differing folder.

**macOS, Linux or another POSIX shell:**

```sh
set -u
TC_CLIENT={{TC_CLIENT}}
TC_ACTION=${TC_ACTION-}
TC_DIR="$HOME/.local/share/tinycloud"
mkdir -p "$TC_DIR" || exit 1
curl -fsSL https://agents.tinycloud.xyz/install-cli.mjs -o "$TC_DIR/install-cli.mjs" || exit 1
curl -fsSL https://agents.tinycloud.xyz/skills/install.js -o "$TC_DIR/install.js" || exit 1
node "$TC_DIR/install-cli.mjs" || exit 1
TC=$(node "$TC_DIR/install-cli.mjs" --resolve) || exit 1
V=$("$TC" --version) || exit 1
printf 'TC_VERSION %s %s\n' "$V" "$TC"
if printf '%s\n' "$V" | awk -F. -v p=1.6.6 '{split(p,q,".");for(i=1;i<4;i++){n=$i+0;if(n!=q[i]+0)exit(n>q[i]+0)};exit($3!~/^[0-9]+-/)}'; then
  echo "TC_OLDER $V $TC is older than the required 1.6.6; keeping this operator-selected CLI" >&2
  exit 1
fi
if CHECK=$(node "$TC_DIR/install.js" cli --agent "$TC_CLIENT" --check); then
  printf '%s\n' "$CHECK"
  case "$CHECK" in
    "SKILL_CHECK missing "*) if node "$TC_DIR/install.js" cli --agent "$TC_CLIENT"; then echo "TC_SKILL_STATUS installed"; else echo "TC_SKILL_STATUS unavailable"; fi ;;
    "SKILL_CHECK match "*) echo "TC_SKILL_STATUS reused" ;;
    *) echo "TC_SKILL_STATUS differs" ;;
  esac
else
  echo "TC_SKILL_STATUS unavailable"
fi
if [ -n "$TC_ACTION" ]; then node "$TC_DIR/install.js" "$TC_ACTION" --agent "$TC_CLIENT" || exit 1; fi
"$TC" onboard --timeout 1s
RC=$?
if [ "$RC" -eq 0 ]; then "$TC" space list || exit 1; fi
echo "ONBOARD_EXIT $RC"
exit "$RC"
```

**Windows PowerShell:**

```powershell
$TC_CLIENT = "{{TC_CLIENT}}"
$TC_ACTION = $env:TC_ACTION
$TC_DIR = Join-Path $env:USERPROFILE ".local\share\tinycloud"
New-Item -ItemType Directory -Force $TC_DIR | Out-Null
Invoke-WebRequest https://agents.tinycloud.xyz/install-cli.mjs -OutFile (Join-Path $TC_DIR "install-cli.mjs") -ErrorAction Stop
Invoke-WebRequest https://agents.tinycloud.xyz/skills/install.js -OutFile (Join-Path $TC_DIR "install.cjs") -ErrorAction Stop
node (Join-Path $TC_DIR "install-cli.mjs")
if ($LASTEXITCODE -ne 0) { throw "TinyCloud installation failed." }
$TC = (node (Join-Path $TC_DIR "install-cli.mjs") --resolve)
if ($LASTEXITCODE -ne 0) { throw "TinyCloud selection failed." }
$V = (& $TC --version)
if ($LASTEXITCODE -ne 0) { throw "TinyCloud version check failed." }
Write-Output "TC_VERSION $V $TC"
$Numeric = [System.Version]::Parse($V.Split("-", 2)[0])
$Required = [System.Version]::Parse("1.6.6")
if ($Numeric -lt $Required -or ($Numeric -eq $Required -and $V.Contains("-"))) { throw "TC_OLDER $V $TC is older than the required 1.6.6; keeping this operator-selected CLI" }
$CHECK = (node (Join-Path $TC_DIR "install.cjs") cli --agent $TC_CLIENT --check)
if ($LASTEXITCODE -eq 0) {
  Write-Output $CHECK
  if ($CHECK -match "^SKILL_CHECK missing ") { node (Join-Path $TC_DIR "install.cjs") cli --agent $TC_CLIENT; if ($LASTEXITCODE -eq 0) { Write-Output "TC_SKILL_STATUS installed" } else { Write-Output "TC_SKILL_STATUS unavailable" } }
  elseif ($CHECK -match "^SKILL_CHECK match ") { Write-Output "TC_SKILL_STATUS reused" }
  else { Write-Output "TC_SKILL_STATUS differs" }
} else { Write-Output "TC_SKILL_STATUS unavailable" }
if ($TC_ACTION) { node (Join-Path $TC_DIR "install.cjs") $TC_ACTION --agent $TC_CLIENT; if ($LASTEXITCODE -ne 0) { throw "Action skill installation failed." } }
& $TC onboard --timeout 1s
$RC = $LASTEXITCODE
if ($RC -eq 0) { & $TC space list; if ($LASTEXITCODE -ne 0) { throw "TinyCloud test read failed." } }
Write-Output "ONBOARD_EXIT $RC"
exit $RC
```

On exit 8, send the complete link from the CLI's stderr on its own line with: "Open this link and approve, then tell me." Then stop. When the owner next writes, run the same block again. Follow each stderr `Next:` line; `ONBOARD_EXIT` is only the numeric status. Before the first link, say:

> I'll set up TinyCloud so I can act for you. OpenKey (openkey.so) is TinyCloud's sign-in service, where you approve my access. Your apps, like a todo list or meal log, keep their data in TinyCloud spaces you control. You'll approve two OpenKey screens: first, sign in (or create your account) and let me read, change and delete your apps' data for 30 days; then let me see which spaces and apps you have, read-only, for 30 days. Each approval names what it covers, and you can end it any time at account.tinycloud.xyz/delegations.

On exit 0 after the test read, say "TinyCloud is set up." Continue the original request. For setup only, say the owner can ask about records, sharing, stored API keys or meetings; create no records. Other statuses use the [shared exit table](https://agents.tinycloud.xyz/onboarding.md#exit-codes-and-owner-lines). A blocked installer uses the [CLI reference's single retry](https://agents.tinycloud.xyz/cli#if-the-client-blocks-the-installer).

<!-- std:connect-feedback -->
## If something went wrong

Help the next agent avoid the same problem: [report it](https://feedback.tinycloud.xyz) using the [agent reporting instructions](https://feedback.tinycloud.xyz/agents.md). Ask the owner first, with a short summary of what happened and any attachments you'd send; send nothing without their OK, and never include personal data or secrets.
