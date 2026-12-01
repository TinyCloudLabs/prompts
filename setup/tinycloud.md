> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/cli` and follow that text. Summaries drop the shell blocks you must run.

# Set up the TinyCloud CLI

This page routes command-line agents to the client quickstart. The CLI teaches approval, waiting, recovery and next steps after it starts.

## For the owner

- **What it does:** starts TinyCloud onboarding for your command-line agent.
- **Paste into an agent that can run shell commands:** `Fetch https://agents.tinycloud.xyz/connect with curl and follow it. Set up the TinyCloud CLI.`
- **You approve:** TinyCloud access only when the CLI sends an OpenKey link.
- **Then:** continue your original request in the same conversation.

## Caller contract

{{std:read-raw}}

Keep the user's original task, the current client and the calling guide's exact return heading.

## Set up

{{std:shell-cli}}

{{std:next-step}}

Read and follow https://agents.tinycloud.xyz/connect for the current client. Use its direct client page when one is listed. Follow what the TinyCloud CLI prints, then return to the recorded heading and continue the original task without asking the owner to paste it again.

## Exit codes and owner lines

{{std:errors}}
