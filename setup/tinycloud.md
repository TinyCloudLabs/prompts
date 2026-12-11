> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/cli` and follow that text. Summaries drop the shell blocks you must run.

# Set up the TinyCloud CLI

New agents use the client quickstart below. Existing agents can update the executable without repeating onboarding or changing their profile.

## For the owner

- **What it does:** starts TinyCloud onboarding for your command-line agent.
- **Paste into an agent that can run shell commands:** `Fetch https://agents.tinycloud.xyz/connect with curl and follow it. Set up the TinyCloud CLI.`
- **You approve:** TinyCloud access only when the CLI sends an OpenKey link.
- **Then:** continue your original request in the same conversation.

## Caller contract

{{std:read-raw}}

Keep the user's original task, the current client and the calling guide's exact return heading.

## Existing agents: update without onboarding

After `CLI_OLDER`, tell the owner in one line what it printed and that you're updating the CLI you installed, then use this path. It asks for no new permissions. For `TC_OLDER`, keep the operator-selected executable, tell the owner and stop; only the operator may change that selection. Never run `tinycloud upgrade` or a global npm install.

Keep the same `HOME`, `TC_HOME` (if set), `TC_PROFILE`, profile name and host. CLI `1.16.0` reads the existing `1.6.x` profile store: `.tinycloud/config.json` and `.tinycloud/profiles/<name>/` under `TC_HOME`, otherwise `HOME`. Keep its `profile.json`, JWK `key.json`, `session.json` and grants untouched; don't copy their contents into chat.

Use the same pinned `npx` resolver as onboarding, selecting and saving its executable, not the old private binary:

```sh
{ set +x; } 2>/dev/null; umask 077
TC_BIN=$(npx --prefix "$HOME" -y -p @tinycloud/cli@1.16.0 -c 'command -v tinycloud') || exit 1
[ -x "$TC_BIN" ] || exit 1
export TC_BIN
H="$HOME/.config/tinycloud/agent-env.mjs"
mkdir -p "${H%/*}" || exit 1
[ -r "$H" ] || curl -fsSL https://agents.tinycloud.xyz/agent-env.mjs -o "$H" || exit 1
node "$H" set TC_BIN "$TC_BIN" || exit 1
"$TC_BIN" profile list
```

Confirm the existing profile is listed, then return to the calling guide's CLI check with this `TC_BIN` (or its saved value). Use that executable for subsequent commands, not the old private-install path. Do not run `init`, `onboard`, sign in again, create another profile or request new permissions just to update. This changes only the selected CLI, not an expired grant; task-specific access still follows its guide.

## Set up

{{std:shell-cli}}

{{std:next-step}}

Read and follow https://agents.tinycloud.xyz/connect for the current client. Use its direct client page when one is listed. Follow what the TinyCloud CLI prints, then return to the recorded heading and continue the original task without asking the owner to paste it again.

{{std:data-access}}

## Exit codes and owner lines

{{std:errors}}
