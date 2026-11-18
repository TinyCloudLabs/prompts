> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/connect/cli.md` and follow that text. Summaries drop the shell blocks you must run.

# Set up TinyCloud in another CLI agent

Use this fallback only for an agent with a persistent terminal that has no named page in the [client router](https://agents.tinycloud.xyz/connect.md). The installer uses its generic `codex` client and writes skills to `~/.agents/skills`. The current agent may not discover that compatibility root; report that limitation instead of inventing a native path. The CLI itself does not depend on the optional skill.

Keep the owner's original request and continue it after setup.

{{std:cli-quickstart}}
