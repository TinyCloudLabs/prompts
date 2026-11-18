> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/cli.md` and follow that text. Summaries drop the shell blocks you must run.

# Set up the TinyCloud CLI

This module installs and verifies the TinyCloud CLI, then attempts its optional core skill, `tinycloud-cli`. The preferred command is `tinycloud`; `tc` is also available when no unrelated command owns that name. On Linux, leave the system traffic-control `tc` alone. Every guide needs **@tinycloud/cli 1.6.6**: new installs and older agent-owned installs get it; an operator-selected CLI is kept, and a newer one is never downgraded. App hosts, spaces, profiles, permissions and behavior belong in the calling guide.

## For the owner

- **What it does:** installs `1.6.6` into `~/.local/share/tinycloud/cli`, or upgrades an older copy there, unless you selected a CLI with `TC_BIN` (kept as is) or a newer one is present; then it attempts the optional `tinycloud-cli` skill. Windows gets non-overwriting launchers in `%USERPROFILE%\.local\bin` when names are free, and a safe append to your user PATH. Unix links free names only when `~/.local/bin` is already on PATH. Unrelated commands are left alone.
- **Paste into an agent that can run shell commands:** `Fetch https://agents.tinycloud.xyz/connect/cli.md with curl and follow it. Set up the TinyCloud CLI.` `/chat`, `/apps`, `/publish`, `/secrets` and `/courier` use the same selected absolute executable.
- **If your agent app blocks the install:** your agent sends you one line naming the npm package and the folder. Reply "Go ahead: install the TinyCloud CLI" and it installs it once more; if that fails too, it stops and tells you.
- **You approve:** nothing. It doesn't sign in or request any access.
- **Then:** use `tinycloud --help` or the verified `TC_BIN` path. Skill installation status is reported separately from CLI readiness.
- **Undo:** see [Undo](#undo).

## Caller contract

{{std:read-raw}}

**Upgrades go through this guide.** Upgrading the CLI is part of the owner's request: don't ask first; at most one short line ("Updating the TinyCloud CLI."). Never run `tinycloud upgrade` or a global npm install of the TinyCloud CLI; the guide's installer (/cli) handles upgrades.

Before starting, retain all of the following from the caller:

- the user's original task;
- the selected client: `opencode`, `codex` or `claude-code` (any other agent: `codex`);
- the calling app guide and its exact return heading;
- the action skill that guide installs, if it names one (for example `apps`, `courier` or `chat`), so the run call below installs it too.

After the checks below pass, return directly to that heading and continue the original task in the same conversation. Do not ask the user to paste another prompt. If the owner sent you this page directly, there is no calling guide: report the result to them when you finish.

## Requirements

Use Node.js **20 or later** (the CLI's own requirement) and npm, the same as the app guides that call this module.

The runnable normal path is the [unknown-CLI quickstart](https://agents.tinycloud.xyz/connect/cli.md), or the named client page selected by [the router](https://agents.tinycloud.xyz/connect.md). Those pages own the one canonical command block and validated `TC_CLIENT` literal. This page is a reference; do not copy its recovery snippets into a second installer.

## Install and select the CLI

The installer respects process `TC_BIN`, then the saved operator selection, then its private install, then a usable CLI on `PATH`. Absence from `PATH` alone is never a reason to install. It installs only when no usable selection exists, or upgrades an older agent-owned private copy. It never replaces an operator selection, downgrades a newer CLI, or installs globally.

The quickstart downloads `install-cli.mjs` and `install.js`, runs the CLI installer, resolves the selected absolute executable with `install-cli.mjs --resolve`, then invokes that path as `"$TC" --version` exactly once. `TC_SELECTED {"bin":"…","version":"…","source":"…"}` identifies the selection. `TC_OLDER <version> <path>` means an operator-selected CLI is below `1.6.6`; report that and stop.

The optional core skill uses `install.js cli --agent <validated-client> --check` first. `SKILL_CHECK match` reuses it, `missing` permits installation, and `differs` leaves the existing folder untouched. `TC_SKILL_STATUS unavailable` or `differs` does not block the CLI.

If the owner or calling guide supplied an action skill in `TC_ACTION`, the same quickstart installs that one skill after the core-skill check. It installs no action skill for setup-only requests.

For each command name:

- `TC_READY <version> <name>` means the selected CLI is already available under that name.
- `TC_LINKED <version> <path>` means the installer created that link or Windows launcher.
- `TC_CONFLICT <name> other` means another executable or a different CLI installation owns the name. It is not replaced or shadowed; use `TC_BIN` instead. Shell-local aliases/functions are outside a child process's visibility: inspect `Get-Command tinycloud,tc -All` in PowerShell or `command -v tinycloud tc` in your Unix shell if resolution differs.
- `TC_CONFLICT <name> no-path` is Unix-only. Add `export PATH="$HOME/.local/bin:$PATH"` to your shell profile (`~/.bashrc`, `~/.zshrc` or `~/.profile`), open a new terminal, start your agent from it, and rerun this module. The rerun still leaves unrelated commands alone.
- `TC_CONFLICT <name> link` means the destination could not be created. Report the conflict and use the selected absolute path.
- `TC_INSTALL_FAILED` means selection, installation, verification or the Windows PATH update failed. Stop and report the actual error; do not retry with `sudo`, administrator privileges or another CLI version.

### If the client blocks the installer

This is for a client that refuses to run an installer call at all (for example Claude Code's auto mode, a permission rule or a sandbox declines the tool call), not for `TC_INSTALL_FAILED`, which stops setup as above. Don't retry the call, rephrase it or run it another way. Send the owner this one line and nothing else, then wait for their reply:

> Claude Code blocked installing the TinyCloud CLI (npm package @tinycloud/cli {{CLI_VERSION}}, into ~/.local/share/tinycloud/cli). Reply "Go ahead: install the TinyCloud CLI" and I'll run it once more.

Name Claude Code only when it is your client. Any other client sends the same line starting "Your agent app blocked installing the TinyCloud CLI" instead.

When the owner replies "Go ahead: install the TinyCloud CLI", download the installer again (the blocked call may have been the download) and ask it with `--needs-install` whether it would install anything. It changes nothing and applies the installer's own rules:

- `TC_INSTALL_NEEDED` (exit 0): install the pinned package yourself, exactly where and how the installer would: the same private folder and its `package.json`, the exact version, never global.
- `TC_INSTALL_NOT_NEEDED <version> <path>` (exit 1): a CLI it keeps is already there, such as a private copy at the pin or newer, or one the operator selected. Skip npm: it would downgrade or replace it.
- `TC_INSTALL_FAILED` (exit 2), for example an unrelated package or command in the private folder: install nothing, and stop as below.

Then run the downloaded Node installer once more. It selects the install (`TC_SELECTED`, for the private install `node_modules/.bin/tinycloud`), saves it in `agent.env` and links the commands, as on a normal run. Run each block as its own shell call.

**macOS/Linux or a POSIX shell:**

```sh
mkdir -p "$HOME/.local/share/tinycloud/cli" && curl -fsSL -o "$HOME/.local/share/tinycloud/install-cli.mjs" https://agents.tinycloud.xyz/install-cli.mjs || exit 1
node "$HOME/.local/share/tinycloud/install-cli.mjs" --needs-install
case $? in
  0) npm install --prefix "$HOME/.local/share/tinycloud/cli" --save-exact @tinycloud/cli@{{CLI_VERSION}} ;;
  1) ;;
  *) exit 2 ;;
esac
```

In the next call:

```sh
node "$HOME/.local/share/tinycloud/install-cli.mjs"
```

**PowerShell (Windows):**

```powershell
$installer = Join-Path $env:USERPROFILE ".local\share\tinycloud\install-cli.mjs"
$prefix = Join-Path $env:USERPROFILE ".local\share\tinycloud\cli"
New-Item -ItemType Directory -Force $prefix | Out-Null
Invoke-WebRequest https://agents.tinycloud.xyz/skills/install.js -OutFile (Join-Path $env:USERPROFILE ".local\share\tinycloud\install.cjs") -ErrorAction Stop
Invoke-WebRequest https://agents.tinycloud.xyz/install-cli.mjs -OutFile $installer -ErrorAction Stop
node $installer --needs-install
if ($LASTEXITCODE -eq 0) {
  npm.cmd install --prefix $prefix --save-exact "@tinycloud/cli@{{CLI_VERSION}}"
  if ($LASTEXITCODE -ne 0) { throw "TinyCloud CLI npm install failed." }
} elseif ($LASTEXITCODE -ne 1) { throw "TinyCloud CLI install check failed; inspect the error above." }
```

In the next call, run the second PowerShell block under [Install the CLI](#install-the-cli) again: it reruns the downloaded installer, which selects the install, then installs the skills as there.

Then read its output as above. If the owner replies anything else, or either call is blocked or fails, stop and report it to the owner in one line. Don't ask again or retry, and don't use `sudo`, administrator privileges, a global install or another version.

### Windows PATH and recovery

The private npm executable is normally `%USERPROFILE%\.local\share\tinycloud\cli\node_modules\.bin\tinycloud.cmd`. The owner-facing launchers are `%USERPROFILE%\.local\bin\tinycloud.cmd` and `tc.cmd`. Existing `TC_BIN`, existing installs and unrelated commands are not overwritten.

The installer appends `%USERPROFILE%\.local\bin` to user PATH only if absent. It never copies the merged process PATH into the registry, changes machine PATH or uses `setx`. Windows PATH changes do not update a running agent, but the selected absolute path returned by `install-cli.mjs --resolve` works immediately. Use that path; do not run a second bare version check.

For persistent repair, `node "$env:USERPROFILE\.local\share\tinycloud\install-cli.mjs" --repair-path` repairs only Windows user PATH. After `TC_PATH_FAILED`, correct the reported registry or permission problem before retrying. Never remove an unrelated command to make room for TinyCloud.

## Install the core skill

The core skill is optional. Check it with the downloaded installer and the quickstart's validated `TC_CLIENT`:

1. `SKILL_CHECK match`: record `TC_SKILL_STATUS reused`; do not write.
2. `SKILL_CHECK missing`: run the normal skill install. Record `installed` on success or `unavailable` on failure.
3. `SKILL_CHECK differs`: record `TC_SKILL_STATUS differs`; preserve the existing folder and continue with the selected CLI.

The check fetches only `/skills/index.json`. It requires the exact manifest file set and hashes in a regular directory; symlinks, extra files, missing files and changed files differ. It never creates, removes or replaces a local path.

The installer writes Claude Code skills to `${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills`; Codex and OpenCode skills to `$HOME/.agents/skills`. Compatibility clients use the exact installer client and path named by their quickstart. Do not invent a runtime-native path.

When the status is unavailable or differs, say only that the CLI is ready but the optional skill was not installed or reused. Never claim the skill is installed. Continue with the selected absolute executable and the original task.

## Exit codes and owner lines

Every guide and skill on this site carries this same table, three owner lines and the decline question. The installer's `TC_*` lines above are its own.

{{std:errors}}

## Undo

Delete only the links or `.cmd` launchers reported by `TC_LINKED`, after checking they still target the selected executable. Remove the private installation only if this module installed it, its downloaded installer files, and the `tinycloud-cli` skill folder if no longer wanted. Keep owner-selected or pre-existing global installations. On Windows, remove `%USERPROFILE%\.local\bin` from **user PATH** only if no other tools use it; never replace the whole PATH. Removing these files does not sign out or delete stored data.
