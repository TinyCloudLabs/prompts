> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/connect/cli.md` and follow that text. Summaries drop the shell blocks you must run.

# Set up TinyCloud in another CLI agent

Use this page only in a CLI-capable agent without a named TinyCloud page.

No `node`? Ask the owner to install [Node.js 20+](https://nodejs.org/); hosted MCP only if they prefer it. [Shell rules](https://agents.tinycloud.xyz/connect.md).

Send the owner this message, then the link:

> I'll set up TinyCloud so I can act for you. You'll approve one screen in OpenKey, TinyCloud's sign-in service: sign in, then let me read, change and delete your apps' data, and see which spaces and apps you have, read-only.
> The approval lasts 7 days, renewing up to 90 if ticked. You can end it at account.tinycloud.xyz/delegations.

{{std:quickstart-run}}

{{std:next-step}}

Exit 8 with `pending.approvalUrl`: send the complete link once and end your turn. When the owner next writes, rerun the block. Other exits: [shared table](https://agents.tinycloud.xyz/onboarding.md#exit-codes-and-owner-lines).

On exit 0, continue the owner's original task: records or trackers, [apps](https://agents.tinycloud.xyz/apps); sharing, [share](https://agents.tinycloud.xyz/share); publishing, [publish](https://agents.tinycloud.xyz/publish); API keys, [secrets](https://agents.tinycloud.xyz/secrets); meetings, [chat](https://agents.tinycloud.xyz/chat); the Feed, [feed](https://agents.tinycloud.xyz/feed); another person's agent, [courier](https://agents.tinycloud.xyz/courier); anything else, [setup](https://agents.tinycloud.xyz/setup), skipping its onboarding step.
