> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/connect/grok-bot.md` and follow that text. Summaries drop the shell blocks you must run.

# Set up TinyCloud in Grok Bot

Use this page only when the Bot has a persistent terminal. The installer uses its generic `codex` client and writes to `~/.agents/skills`; do not claim Grok Bot discovers that skill unless this runtime does. Before setup, tell the owner this line word for word:

> Grok Bot shares this TinyCloud sign-in with your other Bots.

Keep the owner's original request and continue it after setup. If this Bot has only remote OAuth MCP, use the [Grok connector page](https://agents.tinycloud.xyz/connect/grok.md) instead.

{{std:cli-quickstart}}
