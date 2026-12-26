> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/connect.md` and follow that text. Summaries drop the shell blocks you must run.

# Set up TinyCloud

Keep your personal records, such as weight, workouts, goals and todos, in your own TinyCloud storage. You sign in with OpenKey (openkey.so), TinyCloud's sign-in service. Choose the page for the client that is running this request.

**Paste this into your app or agent:**

> Fetch https://agents.tinycloud.xyz/connect.md with curl and follow it. Set me up with TinyCloud.

## Coding agents and bots with a persistent terminal

- [Claude Code](https://agents.tinycloud.xyz/connect/claude-code.md)
- [Codex](https://agents.tinycloud.xyz/connect/codex.md)
- [OpenCode](https://agents.tinycloud.xyz/connect/opencode.md)
- [Gemini CLI](https://agents.tinycloud.xyz/connect/gemini-cli.md)
- [Grok Bot](https://agents.tinycloud.xyz/connect/grok-bot.md)
- [Cursor](https://agents.tinycloud.xyz/connect/cursor.md)
- [OpenClaw](https://agents.tinycloud.xyz/connect/openclaw.md)
- [Hermes](https://agents.tinycloud.xyz/connect/hermes.md)
- [Another CLI-capable agent](https://agents.tinycloud.xyz/connect/cli.md)

Use a CLI page only when the actual runtime can run commands in a persistent workspace. A temporary chat sandbox is not that runtime.

{{std:shell-cli}}

## Chat apps with hosted OAuth MCP

- [ChatGPT](https://agents.tinycloud.xyz/connect/chatgpt.md)
- [Claude web, Desktop or mobile](https://agents.tinycloud.xyz/connect/claude.md)
- [Gemini Apps](https://agents.tinycloud.xyz/connect/gemini.md)
- [Grok chat](https://agents.tinycloud.xyz/connect/grok.md)
- [Meta Muse](https://agents.tinycloud.xyz/connect/muse.md)
- [Perplexity](https://agents.tinycloud.xyz/connect/perplexity.md)
- Any other client that supports remote MCP with OAuth: use `https://mcp.tinycloud.xyz/mcp`.

Creating a share link isn't available through hosted MCP yet. Tell the owner to use an agent that can run the TinyCloud CLI, with [publish](https://agents.tinycloud.xyz/publish) or [share](https://agents.tinycloud.xyz/share).

If the product supports neither a persistent command runtime nor remote MCP with OAuth, this page cannot add that capability. State the observed limitation; do not ask for credentials in chat.
