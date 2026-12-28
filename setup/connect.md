> **Agents: read this page in full, not summarized.** If your fetch tool returned a summary, open the raw page at https://agents.tinycloud.xyz/connect.md and follow that text.

# Set up TinyCloud

Keep records in your own TinyCloud storage and use them from agents you approve. Give this link to your agent, with a task if you have one. Your agent checks whether TinyCloud would help before asking you to sign in with OpenKey.

**Paste this into your agent or MCP app:**

> Read https://agents.tinycloud.xyz/connect.md and follow it. Set me up with TinyCloud.

## Start here

Use the CLI if it can run in a persistent environment. Otherwise, use hosted MCP if this runtime supports remote MCP with OAuth. A temporary chat sandbox isn't a persistent environment. Choose from what the runtime can do, not its name, and don't ask the owner to pick. Reuse working access.

If neither route works, don't start sign-in or ask for unrelated permissions. Say: “I can't connect TinyCloud from here. Give [this same link](https://agents.tinycloud.xyz/connect) to an agent that can run commands in a persistent workspace.” Continue any part of the original request you can do here.

For a concrete task, go straight to the next section. For an exploratory link or general setup request, do the fit check and questions before opening the client guide. If the owner already answered, don't ask again.

## A concrete request

Keep what the owner asked for. Skip the interview. Say one line about what TinyCloud adds for this task, for example: “I can log this in your TinyCloud so another agent you approve can find it.” Ask only for a detail you need to do it. If TinyCloud isn't useful here, say so and continue the original task without it.

For a personal record, use [Apps](https://agents.tinycloud.xyz/apps) on the CLI route, or the connected personal-record tools on the hosted route. Start with the app access check; don't follow a link back here just to start over. If access works, do the task and read back the saved record before reporting it. If the Apps check says `onboard-first`, use the CLI quickstart below without the extra “OK to set up?” question. Resume the Apps check with the same owner and profile after approval. On hosted MCP, follow the client's native Connect step or use the actual approval link its tool returns.

For other tasks, go straight to the matching [CLI guide](https://agents.tinycloud.xyz/onboarding.md#the-owners-goal) or [hosted tools](https://agents.tinycloud.xyz/onboarding.md#choose-tools-and-instructions-for-the-task). For Courier alone, follow [Courier](https://agents.tinycloud.xyz/courier) without general onboarding. Publishing still needs its separate permission and the owner's yes to publish.

## Exploring TinyCloud

Say in one line what TinyCloud would add for this owner. If it wouldn't help, say so and stop setup. For repo-only work, for example: “You don't need TinyCloud for this. I'll keep the project notes in the repository.” If you only have the link to go on, say: “TinyCloud can keep a list or preference in storage you control, so another agent you approve can find it.”

In hosted MCP, be specific about what fits. The ChatGPT, Claude, Grok and Muse addresses work with personal records and supported TinyCloud apps' data, not memory of past chats. The general address, used by Gemini and Perplexity, also has KV, named Secrets and opening or managing shares. Only offer tools this connection supports. Feed needs prior CLI setup and an advertised Feed tool. For Courier or meetings, use an agent that can run the CLI. For a new share, see [Share](https://agents.tinycloud.xyz/share). Say that access may need another approval from time to time.

If it fits, ask in that same message. On the CLI route use all three questions; in an MCP app use the first and last only. Omit questions already answered.

> What would you like to keep in TinyCloud? I’d start with a list or preference you ask me to save.
>
> If you use the TinyCloud One Feed, when should I leave questions there? I’d post when I need your answer to continue and interrupt only if it can’t wait until tomorrow.
>
> Is there a tool you want to keep using for any of this? I’ll leave your existing tools as they are.
>
> Say ‘use these suggestions’ or tell me what you’d change. Say ‘skip questions’ to connect without saving choices, or ‘stop setup’ to leave things as they are.

**Stop setup:** no sign-in or writes. **Skip questions:** connect without saving preferences, posting to the Feed or setting standing instructions. Otherwise use the owner's choices in this session. Keep their tools and data in place; if they name another tool for the same job and haven't said which to keep using, ask once. Don't infer permission to set up Feed or Courier, post, or move data.

## When setup is done

Finish and verify the original task. For setup only, save and read back a preference the owner explicitly chose to keep, if you already have permission. Use [Context](https://agents.tinycloud.xyz/skills/apps/CONTEXT.md) with the CLI, or the MCP app's live personal-record tools and rules. Otherwise show an existing list, or say there are no personal apps only if the catalog confirms that. Don't write a sample record. If a preference wasn't saved, say so and keep it in this chat. No standing instructions are written. In an MCP app, offer text for owner-edited custom instructions only on request; the owner can remove it in the same settings. The live tool list and permissions still apply.

If the owner refuses or cancels an approval, keep their task and stop the affected action. Don't issue a replacement. If the approval expires before a write, say the link expired and the write didn't happen, and offer a new link only if wanted. If a write may already have run, verify the result instead of repeating it or saying nothing was saved.

## Coding agents and bots with a persistent terminal

If you can run commands, read the raw guide with `curl -fsSL -H 'Accept: text/markdown' https://agents.tinycloud.xyz/connect.md`. Fetch your CLI quickstart the same way so you get its exact shell blocks.

After deciding what to do above, choose the page for the client that is running this request. If the task guide calls for onboarding, use that client's CLI quickstart and then return to the same task.

- [Claude Code](https://agents.tinycloud.xyz/connect/claude-code.md)
- [Codex](https://agents.tinycloud.xyz/connect/codex.md)
- [OpenCode](https://agents.tinycloud.xyz/connect/opencode.md)
- [Gemini CLI](https://agents.tinycloud.xyz/connect/gemini-cli.md)
- [Grok Bot](https://agents.tinycloud.xyz/connect/grok-bot.md)
- [Cursor](https://agents.tinycloud.xyz/connect/cursor.md)
- [OpenClaw](https://agents.tinycloud.xyz/connect/openclaw.md)
- [Hermes](https://agents.tinycloud.xyz/connect/hermes.md)
- [Another CLI-capable agent](https://agents.tinycloud.xyz/connect/cli.md)

{{std:shell-cli}}

## Chat apps with hosted OAuth MCP

Use your web reader to open this guide or [its HTML version](https://agents.tinycloud.xyz/connect), then read the Markdown guide for your MCP app below. These steps don't need a shell.

- [ChatGPT](https://agents.tinycloud.xyz/connect/chatgpt.md)
- [Claude web, Desktop or mobile](https://agents.tinycloud.xyz/connect/claude.md)
- [Gemini Apps](https://agents.tinycloud.xyz/connect/gemini.md)
- [Grok chat](https://agents.tinycloud.xyz/connect/grok.md)
- [Meta Muse](https://agents.tinycloud.xyz/connect/muse.md)
- [Perplexity](https://agents.tinycloud.xyz/connect/perplexity.md)
- Other MCP apps: use `https://mcp.tinycloud.xyz/mcp` and the [hosted approval steps](https://agents.tinycloud.xyz/onboarding.md#mcp).

After fit, keep the client's actual connection steps: ChatGPT's four steps or Muse's native Connect, for example. To create a share, follow [Share](https://agents.tinycloud.xyz/share) before calling any creation tool.
