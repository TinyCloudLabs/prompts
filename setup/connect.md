> **Agents: read this page in full, not summarized.** If your fetch tool returned a summary, open the raw page at https://agents.tinycloud.xyz/connect.md and follow that text.

# Set up TinyCloud

Keep records in your own TinyCloud storage and use them from agents you approve. Give this link to your agent, with a task if you have one. Your agent checks whether TinyCloud would help before asking you to sign in with OpenKey.

**Paste this into your AI chat. Add your task if you have one.**

> Read https://agents.tinycloud.xyz/connect.md and follow it. Set me up with TinyCloud.

## Start here

**For the agent: pick a route.** Use the CLI if it can run in a persistent environment. Otherwise, use hosted MCP if this runtime supports remote MCP with OAuth. A temporary chat sandbox isn't a persistent environment. Choose from what the runtime can do, not its name, and don't ask the owner to pick. Reuse working access.

If neither route works, don't start sign-in or ask for unrelated permissions. Tell the owner to use an agent that can run commands in a persistent workspace. For an exploratory request, give them the [same setup link](https://agents.tinycloud.xyz/connect). For a concrete task, give them one message to paste:

> Read https://agents.tinycloud.xyz/connect and follow it. My task is: [the actual task].

Replace the bracketed task with the owner's request. Omit credentials and any private details the owner hasn’t approved sharing. Continue any part of the task you can do here.

For a concrete task, go straight to the next section. For an exploratory link or general setup request, do the fit check and questions before opening the client guide. If the owner already answered, don't ask again.

## A concrete request

Keep what the owner asked for. Skip the interview. Say one line about what TinyCloud adds for this task, for example: “I can log this in your TinyCloud so another agent you approve can find it.” Ask only for a detail you need to do it. If TinyCloud isn't useful here, say so and continue the original task without it.

On the CLI route, fetch and read the full raw task guide before running any task or setup command. Use the [CLI fetch instructions](#coding-agents-and-bots-with-a-persistent-terminal), not excerpts or summaries.

For a personal record, use [Apps](https://agents.tinycloud.xyz/apps) on the CLI route, or the connected personal-record tools on the hosted route. If access works, do the task and read back the saved record before reporting it. If the Apps check says `onboard-first`, follow the [Apps skill’s access rule](https://agents.tinycloud.xyz/skills/apps.md#onboard-only-when-the-access-check-says-to). On hosted MCP, follow the client's native Connect step or use the actual approval link its tool returns.

On the CLI route, go directly to [Publish](https://agents.tinycloud.xyz/publish), [Share](https://agents.tinycloud.xyz/share), [Secrets](https://agents.tinycloud.xyz/secrets) or [Courier](https://agents.tinycloud.xyz/courier) for those tasks. Each uses its own approval route, without general Applications onboarding. Publishing also needs the owner’s explicit yes. For other tasks, use the matching [CLI guide](https://agents.tinycloud.xyz/onboarding.md#the-owners-goal). On the hosted route, use the [hosted tools](https://agents.tinycloud.xyz/onboarding.md#choose-tools-and-instructions-for-the-task).

## Exploring TinyCloud

Say in one line what TinyCloud would add for this owner. If it wouldn't help, say so and stop setup. For repo-only work, for example: “You don't need TinyCloud for this. I'll keep the project notes in the repository.” If you only have the link to go on, say: “TinyCloud can keep a list or preference in storage you control, so another agent you approve can find it.”

In hosted MCP, be specific about what fits. The ChatGPT, Claude, Grok and Muse addresses work with personal records and supported TinyCloud apps' data, not memory of past chats. The general address, used by Gemini and Perplexity, also has KV, named Secrets and opening or managing shares. Only offer tools this connection supports. Feed needs prior CLI setup and an advertised Feed tool. For Courier or meetings, use an agent that can run the CLI. For a new share, see [Share](https://agents.tinycloud.xyz/share). Say that access may need another approval from time to time.

If it fits, ask the two questions below in that same message. Omit questions already answered. Whenever you ask the interview, include all three closing options below exactly as written, each on its own line. Wait for the owner's reply before starting sign-in.

> What would you like to keep in TinyCloud? I’d start with a list or preference you ask me to save.
>
> Is there a tool you want to keep using for any of this? I’ll leave your existing tools as they are.
>
> - **Use these suggestions for this chat.** Or tell me what you’d change.
> - **Skip questions.** Connect without saving choices.
> - **Stop setup.** Leave things as they are.

**Optional Feed question:** On the CLI route, add this before the closing options only if the owner mentions Feed or says they use it for this and hasn’t already answered: “If you use the TinyCloud One Feed, when should I leave questions there? I’d post when I need your answer to continue and interrupt only if it can’t wait until tomorrow.”

**Stop setup:** no sign-in or writes. **Skip questions:** connect without saving preferences, posting to the Feed or setting standing instructions. Otherwise use the owner's choices in this session. That reply doesn’t authorize posting to Feed, setting up Feed or Courier, or moving data. Keep their tools and data in place; if they name another tool for the same job and haven't said which to keep using, ask once.

## When setup is done

Finish and verify the original task. For setup only, if the owner explicitly asked you to save a preference, save and read it back only if the current tools support it and you already have permission. Use [Context](https://agents.tinycloud.xyz/skills/apps/CONTEXT.md) with the CLI. In an MCP app, use its live personal-record tools and rules if they support saving and reading that preference. If you didn't save a requested preference, say so and keep it in this chat. For setup only with no saved preference, show an existing list, or say there are no personal apps only if the catalog confirms that. Don't write a sample record.

A saved preference is a record. Neither onboarding nor setup saves a skill or instructions automatically, and the optional skill setup doesn't change sign-in or OpenKey access.

On the CLI route, after finishing and verifying the owner's original task (or after setup only), skip this step if the owner chose **Skip questions** (treat it like **Not now**—don't run `skill decline`). Otherwise, check whether `onboard`'s `Next:` line invites you to offer future-session setup. If it does, run `"$TC" skill save --check` (read-only); if it fails or every listed skill and reminder is already present (or kept/not supported with no skill to save), don't ask. If it shows setup to save, ask the owner whether to save it for future sessions:

- Name each client and what will change or stay as is (saves a skill or already present; adds a default reminder, already present, keeps an existing reminder, or no global instructions file); include `instructionsEffect` only when adding a reminder, and say saving clears an earlier No only if `clearsDecline` is true.
- Say that sign-in and OpenKey access won't change and that `tinycloud skill remove` undoes only what TinyCloud added.
- Offer three clear choices—**Yes** (save this setup), **No** (save no skill or reminder, and stop asking on this computer), or **Not now** (save nothing and don't remember an answer). Never save without the owner's yes.
- **On yes:** run `"$TC" skill save --expect <plan-id>` with the returned `planId` and report what changed per client plus `tinycloud skill remove`; if the plan changed, don't retry automatically—tell the owner setup changed and nothing was saved, re-run `--check`, and ask again only if there is still setup to save. **On no:** run `"$TC" skill decline` and confirm no skill or reminder was saved, only that choice is remembered locally so TinyCloud stops asking, and `tinycloud skill save` can save it later. **On not now or stop:** save nothing (neither setup nor answer) and say so. **On any error:** never write files directly; report what failed—don't claim nothing changed if cleanup couldn't confirm rollback, in which case say some changes may remain and tell the owner to check with `tinycloud skill save --check` or undo with `tinycloud skill remove`.

On the hosted MCP route, setup adds no instructions or default for future sessions. In an MCP app, offer text for owner-edited custom instructions only on request; the owner can remove it in the same settings. The live tool list and permissions still apply.

If the owner refuses or cancels an approval, keep their task and stop the affected action. Don't issue a replacement. If the approval expires before a write, say the link expired and the write didn't happen, and offer a new link only if wanted. If a write may already have run, verify the result instead of repeating it or saying nothing was saved.

## Coding agents and bots with a persistent terminal

**For the agent:** if you can run commands, read the raw guide with `curl -fsSL -H 'Accept: text/markdown' https://agents.tinycloud.xyz/connect.md`. Fetch the full task guide and, when needed, the CLI quickstart the same way, using each guide's URL. Read the full response and copy the shell blocks exactly.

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

**For the agent:** use your web reader to open this guide or [its HTML version](https://agents.tinycloud.xyz/connect), then read the Markdown guide for your MCP app below. These steps don't need a shell.

- [ChatGPT](https://agents.tinycloud.xyz/connect/chatgpt.md)
- [Claude web, Desktop or mobile](https://agents.tinycloud.xyz/connect/claude.md)
- [Gemini Apps](https://agents.tinycloud.xyz/connect/gemini.md)
- [Grok chat](https://agents.tinycloud.xyz/connect/grok.md)
- [Meta Muse](https://agents.tinycloud.xyz/connect/muse.md)
- [Perplexity](https://agents.tinycloud.xyz/connect/perplexity.md)
- Other MCP apps: use `https://mcp.tinycloud.xyz/mcp` and the [hosted approval steps](https://agents.tinycloud.xyz/onboarding.md#mcp).

After fit, keep the client's actual connection steps: ChatGPT's four steps or Muse's native Connect, for example.

On the general address, use `open_share` to open a link and `manage_shares` to list or end shares. To make a new link, follow the route in the [Share](https://agents.tinycloud.xyz/share) guide and get the owner’s explicit yes before creating it. Don’t infer that you can create a share from the tool list. Use an agent that can run the CLI if Share calls for it.
