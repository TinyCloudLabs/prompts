> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/connect/grok-bot.md` and follow that text. Summaries drop the shell blocks you must run.

# Set up TinyCloud in Grok Bot

Use this page only in Grok Bot with a persistent terminal.
Before you run anything, tell the owner that [Grok Bot shares command-line credentials across their Bots](https://docs.x.ai/grok-bot/computer-and-apps#one-computer-shared-by-all-your-bots).

No `node`? Ask the owner to install [Node.js 20+](https://nodejs.org/); hosted MCP only if they prefer it. [Shell rules](https://agents.tinycloud.xyz/connect.md).

Send the owner this message, then the link:

> I'll set up TinyCloud so I can act for you. You'll approve one screen in OpenKey, TinyCloud's sign-in service: sign in, then let me read, change and delete your apps' data, and see which spaces and apps you have, read-only.
> The approval lasts up to 30 days. You can end it at account.tinycloud.xyz/delegations.

{{std:quickstart-run}}

{{std:next-step}}

Exit 8 with `pending.approvalUrl`: send the complete link once, end your turn. When the owner next writes, rerun the block. Other exits: [shared table](https://agents.tinycloud.xyz/onboarding.md#exit-codes-and-owner-lines).

On exit 0, continue the owner's original task: [apps](https://agents.tinycloud.xyz/apps), [share](https://agents.tinycloud.xyz/share), [publish](https://agents.tinycloud.xyz/publish), [secrets](https://agents.tinycloud.xyz/secrets), [chat](https://agents.tinycloud.xyz/chat), [feed](https://agents.tinycloud.xyz/feed), [courier](https://agents.tinycloud.xyz/courier), [other](https://agents.tinycloud.xyz/setup).
