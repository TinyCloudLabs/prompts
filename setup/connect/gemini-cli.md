> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/connect/gemini-cli.md` and follow that text. Summaries drop the shell blocks you must run.

# Set up TinyCloud in Gemini CLI

Use this page only in Gemini CLI with a persistent terminal, not the Gemini Apps sandbox. The installer uses its supported `codex` client and writes to `~/.agents/skills`, which Gemini CLI reads as a compatibility root; it does not write to `.gemini/skills`. Keep the owner's original request and continue it after setup.

{{std:cli-quickstart}}
