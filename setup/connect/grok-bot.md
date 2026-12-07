> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/connect/grok-bot.md` and follow that text. Summaries drop the shell blocks you must run.

# Set up TinyCloud in Grok Bot

Use this page only in Grok Bot with a persistent terminal.
Before you run anything, tell the owner that [Grok Bot shares command-line credentials across their Bots](https://docs.x.ai/grok-bot/computer-and-apps#one-computer-shared-by-all-your-bots).

No `node`? Ask the owner to install [Node.js 20+](https://nodejs.org/); hosted MCP only if they prefer it. [Shell rules](https://agents.tinycloud.xyz/connect.md).

Tell the owner:

> Approve one TinyCloud sign-in (OpenKey) so I can read, change and delete app data and list spaces and apps for 7 days, renewing up to 90 if ticked. Revoke at account.tinycloud.xyz/delegations.

{{std:quickstart-run}}

{{std:next-step}}

Exit 8 with `pending.approvalUrl`: send the complete link once and end your turn. When the owner next writes, rerun the block. Other exits: [shared table](https://agents.tinycloud.xyz/onboarding.md#exit-codes-and-owner-lines).

On exit 0, continue the owner's original task: records or trackers, [apps](https://agents.tinycloud.xyz/apps); sharing, [share](https://agents.tinycloud.xyz/share); publishing, [publish](https://agents.tinycloud.xyz/publish); API keys, [secrets](https://agents.tinycloud.xyz/secrets); meetings, [chat](https://agents.tinycloud.xyz/chat); the Feed, [feed](https://agents.tinycloud.xyz/feed); another person's agent, [courier](https://agents.tinycloud.xyz/courier); anything else, [setup](https://agents.tinycloud.xyz/setup), skipping its onboarding step.
