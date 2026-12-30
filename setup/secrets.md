> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/secrets` and follow that text. Summaries drop the shell blocks you must run.

# Use your TinyCloud Secrets from your agent

Your agent uses API keys and other secrets you keep in TinyCloud Secrets (secrets.tinycloud.xyz) without the value ever appearing in the conversation. When a secret is missing, it sends you a link where you add it yourself. It never asks you for a value.

## For the owner

- **Paste into your agent:** `Fetch https://agents.tinycloud.xyz/secrets with curl and follow it. Turn this script into a voiceover with ElevenLabs. Get the key from TinyCloud.`
- Your agent follows [the shared setup](agent.md), keeps your account DID only for this conversation, reads the Secrets skill, then continues the same request. If it doesn't know the DID of your Secrets account, give it the address shown in Secret Manager; do not send it an API key.
- **You approve:** if your agent needs one secret for a single task, one link is usually enough: save the secret there if it's missing, then approve read access in OpenKey for up to one hour. Otherwise, saving and approving use separate links. When an agent wants to read a secret, decline any request for your master key, whatever its heading says. To move an older secret, start `secrets migrate` yourself on your own machine; only that move may ask for it.
- **Undo:** `auth logout` clears only the agent's local session. On your own machine, use `tinycloud account delegations list --granted --live` to find the old grant by the agent's DID. Run `tinycloud account delegations revoke <CID> --space <space shown>` and stop any renewal in OpenKey Settings. Rotate a provider key if you need to invalidate a value already read.

## For the agent

{{std:read-raw}}

Keep the owner's request and follow the [Secrets skill](https://agents.tinycloud.xyz/skills/secrets.md) for its CLI check and named-secret approval, not general Applications onboarding. For the same request, resume its profile store and reuse any valid grant that covers the requested names. A different request uses its own profile store from §1. Missing CLI or owner DID isn't a reason to request a value in chat or a broad grant.

## Exit codes and owner lines

Secrets signs in with an OpenKey link, so the shared table covers that sign-in's exits; `secrets wait` and the data reads have their own codes (see the exceptions below), and the skill's own table gives each code. Its owner lines are the shared ones, with `<what>` = "access to your secrets".

{{std:errors}}

## Undo

- **Local session:** on the agent's machine, `TC_HOME="$TC_SECRETS_REQUEST/cli" "$TC_BIN" --profile "${TC_SECRETS_PROFILE:-api-keys}" auth logout` clears the request's local session. Use the actual path and profile from the request. This does not revoke the grant.
- **The agent's key:** when you no longer need a request, delete just its private `REQUEST_STATE` directory from the agent's machine. Don't delete the parent directory or any other profile store.
- **The skill and the CLI:** delete `~/.agents/skills/tc-secrets` or `${CLAUDE_CONFIG_DIR:-~/.claude}/skills/tc-secrets`, and `~/.local/share/tinycloud/cli` if nothing else uses it.
