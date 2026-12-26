> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/onboarding.md` and follow that text. Summaries drop the shell blocks you must run.

# Set up TinyCloud for the person you're working for

Give any AI agent this page, and it sets you up so it can act for you in your own TinyCloud: you sign in (or create an account) with OpenKey and approve what it may do. Then it carries on with what you asked for.

**Paste into your agent:**

> Fetch https://agents.tinycloud.xyz/onboarding.md with curl and follow it. Set me up with TinyCloud.

- **You approve:** one OpenKey screen. It signs you in, or creates your account, and lets the agent read, change and delete your apps' data and see which spaces and apps you have, read-only. The approval lasts 7 days, renewing up to 90 if ticked. The screen shows exactly what it grants before you approve. There's no code to send back: tell your agent when you've approved.
- **Then:** the agent continues with your request. If it needs more, it asks you on another OpenKey screen.
- **Undo:** see [Undo](#undo).

## How this works

The agent's TinyCloud CLI makes a key on the computer it runs on: the owner's computer, or the agent's own workspace. The owner approves one OpenKey screen on any device. Each short link names a signed request; only the requesting CLI can collect and verify the encrypted result. The agent sends the link, and reruns the command when the owner next writes. No pasted code or localhost callback is needed, including from a phone or a remote agent. The owner tells the agent when approval is complete; hosted MCP uses approval links too.

After an interruption, rerun the same command with the same profile to resume the pending approval. The owner can revoke a grant at https://account.tinycloud.xyz/delegations.

## For the agent

{{std:read-raw}}

{{std:relay}}

The person you are talking to is the **owner**. Onboarding sets up three things so you can act for them: a TinyCloud profile for them on this computer, their sign-in with OpenKey, and a starting grant. Keep their original request; after onboarding, continue it in this conversation without asking for another link.

Pick the route for where you run:

{{std:shell-cli}}

- **You can run the TinyCloud CLI**, on the owner's computer or in your own workspace: follow [CLI](#cli). This is the preferred route.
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

**1. The CLI.** If you haven't followed your client's page, read [connect](https://agents.tinycloud.xyz/connect.md) first. Run this selection block as written. It reuses the process or saved `TC_BIN`, otherwise resolves the pinned CLI to one executable. It saves that path with the shared data-only helper, so later blocks work in separate shell calls without edits or another `npx` resolution.

```sh
{ set +x; } 2>/dev/null; umask 077
TC=${TC_BIN:-}; H="$HOME/.config/tinycloud/agent-env.mjs"
if [ -z "$TC" ] && [ -r "$H" ]; then
  TC=$(node "$H" get TC_BIN) || { S=$?; [ "$S" = 1 ] || exit "$S"; TC=; }
fi
[ -n "$TC" ] || { P="$HOME/.local/share/tinycloud/cli/node_modules/.bin/tinycloud"; [ ! -x "$P" ] || TC=$P; }
[ -n "$TC" ] || TC=$(npx --prefix "$HOME" -y -p @tinycloud/cli@1.31.0 -c 'command -v tinycloud') || exit 1
[ -x "$TC" ] || { echo "TC_NOT_FOUND: $TC is not executable; set TC_BIN to an executable path" >&2; exit 1; }
V=$("$TC" --version) || V=
[ -n "$V" ] || { echo "TC_NOT_FOUND: $TC doesn't run; follow https://agents.tinycloud.xyz/connect for this client or set TC_BIN" >&2; exit 1; }
if printf '%s\n' "$V" | awk -F. -v p=1.31.0 '{split(p,q,".");for(i=1;i<4;i++){n=$i+0;if(n!=q[i]+0)exit(n>q[i]+0)};exit($3!~/^[0-9]+-/)}'; then
  O=${TC_BIN:-}
  if [ -z "$O" ] && [ -r "$H" ]; then O=$(node "$H" get TC_BIN) || O=; fi
  [ -z "$O" ] || ! node -e 'const{realpathSync:r}=require("fs"),[f,d]=process.argv.slice(1),i=(a,b)=>a.startsWith(b+"/");let x=i(f,d);try{x=x||i(r(f),r(d))}catch{}process.exit(x?0:1)' "$O" "$HOME/.local/share/tinycloud/cli" || O=
  if [ "$TC" = "$O" ]; then M="TC_OLDER $V $TC is older than the pinned 1.31.0; keeping this operator-selected CLI"
  else M="CLI_OLDER $V $TC: this CLI is older than this guide needs. Tell the owner what it printed, then update: https://agents.tinycloud.xyz/cli#existing-agents-update-without-onboarding"; fi
  echo "$M" >&2; exit 1
fi
"$TC" onboard --help | grep -qF -- --timeout || exit 1
mkdir -p "${H%/*}" || exit 1
[ -r "$H" ] || curl -fsSL https://agents.tinycloud.xyz/agent-env.mjs -o "$H" || exit 1
node "$H" set TC_BIN "$TC" || exit 1
printf 'TC_BIN=%s\nONBOARD_READY\n' "$TC"
```

**CLI rule (stable `1.31.0`): only the selection block checks the executable's version and features. Don't run a `tinycloud` or `--version` check of your own. Only `TC_OLDER` means an operator-selected older CLI: tell the owner in one line that it is older than the required `1.31.0`, and stop. For `CLI_OLDER`, tell the owner what it printed, then follow [the existing-agent update path](https://agents.tinycloud.xyz/cli#existing-agents-update-without-onboarding) and rerun this selection block. Never run `tinycloud upgrade` or a global npm install of the TinyCloud CLI. A newer CLI is never downgraded.** No `ONBOARD_READY` means selection failed: report the selected path; for `CLI_OLDER`, use the update path above, otherwise stop.

**2. Run onboarding.** It asks for one approval. It uses the selected default profile, or `TC_PROFILE` if set. Run this in the foreground, as its own shell call. Each run prints the pending link and exits, unless the owner has approved; a rerun resumes the same link, and a resumed run can spend up to about 10 seconds checking the approval:

```sh
H="$HOME/.config/tinycloud/agent-env.mjs"
TC=${TC_BIN:-}
[ -n "$TC" ] || TC=$(node "$H" get TC_BIN) || exit 1
set +x
RC=0
OUT=$("$TC" onboard --timeout 1s) || RC=$?
URL=
if [ "$RC" = 8 ]; then
  URL=$(printf '%s\n' "$OUT" | node -e 'try{const p=JSON.parse(require("fs").readFileSync(0,"utf8")).pending;if(p&&typeof p.approvalUrl==="string")console.log(p.approvalUrl)}catch{}')
fi
[ -z "$OUT" ] || printf '%s\n' "$OUT"
unset OUT
if [ "$RC" = 0 ]; then echo "NEXT: onboarding is done; continue with the owner's goal."
elif [ "$RC" = 8 ] && [ -n "$URL" ]; then echo "NEXT: send the owner this link in your reply now, on its own line, with the onboarding guide's line: $URL When the owner next writes to you, run this block again. If you already sent this exact link, don't send it again."
elif [ "$RC" = 6 ]; then echo "NEXT: exit 6 is a network error; run this same block again once. If an approval request was saved, it resumes; do not create a new link. If that rerun also exits 6, follow the shared table."
elif [ "$RC" = 3 ]; then echo "ONBOARD_EXIT 3"; echo "NEXT: Before doing anything else, compare now with pending.expiresAt from the earlier exit-8 JSON. If more than 2 minutes remain, do not run a command or create a link; ask exactly \"Did you decline that request? If not, I'll send you a fresh link.\" and wait. If 2 minutes or less remain, it's a real expiry: run this block again to create a fresh link. If you do not have the earlier exit-8 JSON, ask the owner the decline question and wait."
else echo "ONBOARD_EXIT $RC"; fi
exit "$RC"
```

Run it exactly as written; don't pipe it through `tail`, `head` or a filter; read the whole output. The CLI's own output shows in full; then the block prints its final status lines.

{{std:next-step}}

`ONBOARD_EXIT <code>` means: use "If something goes wrong" below and the [shared table](#exit-codes-and-owner-lines). Run the block again until it exits 0, and go by its exit code each time.

**Exit 8 is pending only when stdout contains a non-empty `pending.approvalUrl`.** The owner hasn't approved yet. The object has `step` (1), `of` (1), `approvalUrl` (the link) and `expiresAt`; stderr shows the same link on the line after `Approve in OpenKey (open the complete link):`. Send each new link as the **complete URL on its own line** (do not shorten, re-encode, split or strip its fragment), followed by: "Open this link and approve, then tell me." Then end your turn. When the owner next writes to you, run the block again: the command itself sees the approval. Before the first link, say this text word for word:

> I'll set up TinyCloud so I can act for you. OpenKey (openkey.so) is TinyCloud's sign-in service, where you approve my access. Your apps, like a todo list or meal log, keep their data in TinyCloud spaces you control. You'll approve one OpenKey screen: sign in (or create your account) and let me read, change and delete your apps' data, and see which spaces and apps you have, read-only. The approval lasts 7 days, renewing up to 90 if ticked. It names what it covers, and you can end it any time at account.tinycloud.xyz/delegations.

When a rerun shows a link you already sent, don't send it again; run the block again on the owner's next message. This exit 8 is the normal wait, not a failure: it never counts toward a retry limit.

- **Exit 0, stdout `"onboarded": true`:** retain the returned `profile`, `ownerDid` and `host`. If there is a `handoff.url`, say: "This opens your setup page in TinyCloud One, TinyCloud's own app. It shows your connected agent and app list. Don't share this link." Then relay the complete URL on its own line, once, only to the owner in this private conversation. If the link lasts less than 24 hours, tell them when it ends using `handoff.expiresAt`. Keep the URL out of notes, files, diagnostics and other commands. If there is a `handoff.message` instead, relay that line. If the CLI returned no `handoff` field, run `"$TC" space list` once: on exit 0 say "TinyCloud is set up."; on any other exit use the shared table. Then continue [the owner's goal](#the-owners-goal) with this profile. Do not request permissions it already has. Details: TC-3302
- **The command stopped first** (a tool timeout, a restart): rerun the identical command/profile. It preserves completed approvals and shows the pending link again; if it's a link you already sent, don't send it again. If it says `PROFILE_LOCK_TIMEOUT`, wait 30 seconds and run it again.

Never run `onboard --code` in place of the link: onboarding's automatic links don't produce a code, and the approval is retrieved automatically, including from a phone. That is why onboarding is a live-conversation flow: send its link only to the owner in the chat, never on a card or in an inbox.

**If something goes wrong:** exit codes go by the [shared table](#exit-codes-and-owner-lines), with `<what>` = "TinyCloud". These come first:

- **`CLI_OLDER <version> <path>`:** the CLI is older than `1.31.0` and the block stopped before `onboard`. Tell the owner what it printed, then follow [the existing-agent update path](https://agents.tinycloud.xyz/cli#existing-agents-update-without-onboarding), keeping the current profile, and rerun this selection block.
- **`TC_OLDER <version> <path>`:** the operator selected that older CLI. Tell the owner in one line that it is older than the required `1.31.0`, and stop; don't replace it.
- **Your client asks the owner to confirm the command:** show them the step and this reply to send: "Go ahead: run `tinycloud onboard` to set up TinyCloud." Run it again once they agree. Don't change their settings or run it another way.
- **Exit 6:** a network error. Follow the shared table: run the same command again once, without a new link or reporting it to the owner; if it exits 6 again, tell the owner exactly "I can't set up TinyCloud right now. Please ask me again later.", then put the stderr error code on its own line and stop.
- **`SPACE_SETUP_PENDING`:** a new account's storage can take a moment after the first approval. Tell the owner, wait a minute, and run the same command again. Don't ask for another approval.
- **`PROFILE_NOT_ONBOARDABLE`:** preserve the existing profile. Inspect `"$TC" status --json` and use the owner's existing account and permissions where possible; do not overwrite them or silently switch accounts. If a separate onboarding profile is necessary, explain why, choose an unused profile name explicitly and run `"$TC" --profile <name> onboard --timeout 1s` the same way. Keep using that returned profile for the goal.
- **The link is incomplete:** rerun the identical command and use the current link it returns. Do not reconstruct a fragment or reuse a link from another request.

## MCP

If the owner wants to create a share link, do not call `publish_share`. Tell them link creation isn't available through hosted MCP yet and to use an agent that can run the TinyCloud CLI.

**1. Connect TinyCloud.** If TinyCloud tools aren't available yet, give the owner the steps for their app from [Set up TinyCloud](connect.md), then stop until they've connected. Signing in there with OpenKey creates their account if they don't have one.

**2. Connect the account.** Call the connect tool if it is listed: `tinycloud_connect` or `connect_account`, depending on the address. If it returns `approvalUrl`, send it with this line: "Open this link, check what it asks for, and approve. Then tell me to continue." It lets you see which spaces and apps the owner has, read-only, for 30 days. It also asks OpenKey to renew it for up to 90 days from approval; the renewal box starts ticked, and the owner can untick it. When they say to continue, call it again until it reports `connected`.

**3. Continue.** Go to [the owner's goal](#the-owners-goal) and use the TinyCloud tools for it. When a tool returns `authority_required` with `approval.url`, access to the data it needs is missing or has expired: send that link with the same line, wait, then call the same tool again unchanged. When it returns an error with `details.approvalUrl`, whatever its code, the connection approval from step 2 is missing or has ended: send that link and repeat the call in the same way.

## The owner's goal

Fetch the guide for what the owner asked for yourself and follow it from the start, in this conversation. Most guides reuse this profile and sign-in; publishing and Secrets each have their own single approval. If the task needs more than the starting grant, ask once with one OpenKey link (see [Asking for more later](#asking-for-more-later)) and say in one line what it's for.

For CLI tasks below, read the quickstart first; use the full skill for details and runnable blocks, and keep the task guide's instructions.

| The owner wants to | Guide |
| --- | --- |
| Keep records or build a small app: meals, weight, workouts, todos | [Apps quickstart](https://agents.tinycloud.xyz/skills/apps/QUICKSTART.md) first; [full skill for details](https://agents.tinycloud.xyz/skills/apps.md); [/apps](tc-apps.md) |
| Share a document or page | [Publish quickstart](https://agents.tinycloud.xyz/skills/publish/QUICKSTART.md) first; [full skill for details](https://agents.tinycloud.xyz/skills/publish.md); [/share](share.md) |
| Publish a page with a link | [Publish quickstart](https://agents.tinycloud.xyz/skills/publish/QUICKSTART.md) first; [full skill for details](https://agents.tinycloud.xyz/skills/publish.md); [/publish](publish.md) |
| Use an API key or other secret | [Secrets quickstart](https://agents.tinycloud.xyz/skills/secrets/QUICKSTART.md) first; [full skill for details](https://agents.tinycloud.xyz/skills/secrets.md); [/secrets](secrets.md) |
| Ask about their meetings (CLI route only) | [/chat](../apps/tinychat/setup.md) |
| Post to their TinyCloud One Feed (CLI route only) | [/feed](https://agents.tinycloud.xyz/feed) |
| Let you work with another person's agent | [/courier](courier.md) |
| Something not listed here | The ability list at [/setup](README.md) |

For KV data, secrets, or opening, listing or ending shares through the ChatGPT, Claude, Grok or Muse address, follow "Choose tools and instructions for the task" on that assistant's page, linked from [Set up TinyCloud](connect.md). For meetings, or anything else the connected tools don't cover, tell the owner it needs an agent that can run the TinyCloud CLI.

### Asking for more later

When the task needs a permission not already granted, keep the same profile, host and owner and request only that missing access:

```sh
H="$HOME/.config/tinycloud/agent-env.mjs"
TC=${TC_BIN:-}
[ -n "$TC" ] || TC=$(node "$H" get TC_BIN) || exit 1
"$TC" auth request --cap 'tinycloud.kv:<space>:<path>:<actions>' --grant --timeout 1s --no-popup --expiry 30d
```

For this link-based `auth request --grant`, send every URL complete, including everything after `#` (never retype or shorten it), with one line on what it allows and this line: "Open this link and approve; tell me when you're done." There's no code; never ask the owner for one. A request that covers more than one space prints one link per space; send each the same way.

Exit 8 is pending only when stdout contains JSON with a non-empty `pending.approvalUrl`. Send each new URL once, exactly as printed, on its own line. Keep `pending.expiresAt` and end your turn. On the owner's next message, rerun the identical command; it resumes the saved request. Exit 0 with `"changed": true` means the grant is saved; `"changed": false` means it already existed. `auth retry --last` doesn't find grant requests. Add `--fresh` only when the owner explicitly asks for a new approval; the existing grant stays valid.

Don't add `--paste`; it selects the manual code flow.

{{std:data-access}}

## Exit codes and owner lines

{{std:errors}}

## Undo

For the owner. The onboarding approval lasts 7 days, renewing up to 90 if ticked. Every approval ends on its own when it expires. To end one sooner, revoke it at https://account.tinycloud.xyz/delegations. `tinycloud auth logout`, run in your own terminal, signs out this computer only.
