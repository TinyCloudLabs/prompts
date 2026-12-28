> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/apps` and follow that text. Summaries drop the shell blocks you must run.

# Personal records in TinyCloud (`tc-apps`)

Your agent keeps your records, like meals, weight, workouts, goals or todos, in your own TinyCloud storage, organised into apps it creates and extends as you go. It can also keep optional low-sensitivity context—facts, preferences, decisions and handoffs—so later sessions can pick up where you left off.

## For the owner

- **What it does:** finds matching records, including those in installed apps, and uses them in place. It can create or extend collections for new kinds of records.
- **Paste into your agent:** `Fetch https://agents.tinycloud.xyz/apps with curl and follow it. Log this meal in my TinyCloud: breakfast, two eggs and a slice of toast, about 350 kcal.`
- **You approve:** the agent reuses live access that covers your request. Review any missing permissions and their expiry in OpenKey before approving.
- **Undo:** see [Undo](#undo).

## Without the CLI

An agent that can't run the CLI but supports remote MCP, such as Claude on the web, iOS or Android, can add TinyCloud as a custom connector ([/connect](connect.md) has the address and steps for each app), sign in, and approve the connect and personal-record access links it shows you. Then ask naturally: “Log my weight: 80.5 kg today.” No local CLI or skill installation is needed for this connector.

In Claude, to avoid approving each record-writing tool call, go to **Settings → Connectors → TinyCloud**, find `tinycloud_apps_write`, or `write_app_records` if your connection lists that instead, and choose **Always allow**. This does not replace the OpenKey access approval.

## For the agent

{{std:read-raw}}

Keep the owner's original request in this conversation and carry it out with the skill; don't ask the owner to send it again. Do not repeat onboarding or install another CLI. Keep the selected owner, profile, host and existing permissions.

Use the [Apps skill’s access rule](https://agents.tinycloud.xyz/skills/apps.md#onboard-only-when-the-access-check-says-to) if the app access check returns `onboard-first`.

What is and isn't secret: [the list on the shared setup page](https://agents.tinycloud.xyz/agent#what-is-and-isnt-secret).

For setup only, use skill §0 discovery and follow [When setup is done](https://agents.tinycloud.xyz/connect.md#when-setup-is-done) for what to save or show.

Keep the owner's request, and note your client: `claude-code`, `codex` or `opencode` (any other agent: `codex`).

Run each block as one shell tool call. Use the same `TC_BIN` and `TC_HOME` as onboarding. Respect the selected profile and host. Never change a conflicting `tc` or install a second CLI for a different record layout.

## 1. Reuse the CLI

Reuse the CLI and working access even if they were set up in another conversation. Start with skill §1 to select the CLI and honor any operator-provided `TC_BIN`, then check access as the skill directs.

## 2. Carry on with the skill

Read the [Apps quickstart](https://agents.tinycloud.xyz/skills/apps/QUICKSTART.md) first; use the [full skill for details](https://agents.tinycloud.xyz/skills/apps.md) and its runnable blocks for the owner's request. Follow its linked references in order and keep `TC_APPS_STATE` unchanged.

Run the skill's blocks as written. When a file is not on this computer, the skill's blocks fetch it from `https://agents.tinycloud.xyz/skills/apps/`; that is part of the skill, not another source. Fetch `SQL.md` the same way (`curl -fsSL https://agents.tinycloud.xyz/skills/apps/SQL.md`). Stop and tell the owner which file is unavailable only if it is not local and cannot be fetched from there. Do not download an installer, run a global `npm install` or switch to any other source.

## Moving records from an earlier version

**CLI route:** earlier versions kept all apps together in `default`. They keep working through the CLI's legacy route until you ask your agent to "move my <app> records". Pause other writers while it moves. The agent reuses existing access or requests only missing permissions, shows a dry-run plan, and copies and compares records before switching. Any mismatch leaves the originals untouched. This CLI procedure is separate from the connector; updating the connector does not perform this migration.

For the agent: follow `SKILL.md` §9. Run `migrate.sh` yourself, with `--dry-run` first, then without it only after the owner accepts the plan in chat. The script needs `jq` and the same CLI selected above. It never deletes the old records. The discovery entry it writes switches the app on every computer that can read it, and the verified receipt in `<STATE>/migration/` switches this computer (`SKILL.md` §1a); an agent on another computer that can't read the entry can install that receipt at the owner's request.

To go back, the owner asks in chat. Follow `SKILL.md` §9's going-back procedure; never delete the discovery entry or remove the receipt before newer records have been copied and read back.

## Exit codes and owner lines

The skill's own codes come first; the shared table covers the rest. Its owner lines are the shared ones, with `<what>` = "your <app> app" (for example "your reading app").

{{std:errors}}

## Undo

Access expires on the date shown at approval. Onboarding lasts 7 days and renews for up to 90 days unless the owner turned renewal off. New app grants last up to 30 days; the first sign-in of an app's profile also asks to renew for up to 90 days from approval. Revoke access at https://account.tinycloud.xyz/delegations to end it sooner. Local logout is not revocation.

For the agent: identify the selected profile before undoing anything. A shared onboarding profile serves multiple apps: explain that scope before logging it out. Stop only still-running commands for that profile that you started in this conversation, using their recorded live sessions or PIDs, and observe their exit before logout; never kill by process name or pattern.

For local logout, use the same CLI and only a profile the owner asked to sign out, including for earlier installations. Do not delete profiles, grant files, or records. To revoke a grant, direct the owner to the delegations page above and identify the relevant permission.

```sh
TC_BIN='<TC_BIN>'
"$TC_BIN" --profile '<APP_PROFILE>' auth logout
```

`PROFILE_NOT_FOUND` means the profile is already absent. Local logout does not end a remote grant.

To stop new sessions checking your TinyCloud context, run this before you delete the folders below. It removes only the lines that end with `<!-- tinycloud-context -->`, from `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md` (or `AGENTS.override.md`) and `~/.config/opencode/AGENTS.md`, and changes nothing else. You can also delete that line yourself.

```sh
for d in "${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills/tc-apps" "$HOME/.agents/skills/tc-apps"; do if [ -f "$d/session-check.sh" ]; then sh "$d/session-check.sh" remove; break; fi; done
```

To remove the rest, delete any older `~/.local/share/tc-apps` copy, and each skill copy: `${CLAUDE_CONFIG_DIR:-~/.claude}/skills/tc-apps` for Claude Code and `~/.agents/skills/tc-apps` for Codex and OpenCode. The setup copies it for every agent it finds on this computer, so delete both folders if both exist. If Claude Code has the skill from the TinyCloud plugin, run `/plugin uninstall tinycloud@tinycloudlabs` there too. Keep the state folder and migration receipts. Your records stay in your TinyCloud.

To delete context records, ask an agent: "Forget my coffee order", or "Clear my TinyCloud context". Deleting a record removes it from your TinyCloud, so agents can't get it there again. An earlier copy stays in TinyCloud's storage, and an agent that already read it may have kept its own copy, so don't put anything in context you'd need permanently erased.
