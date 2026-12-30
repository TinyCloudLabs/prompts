> **Agents: read this file raw, not summarized.** If your fetch tool returned a summary, fetch it again with `curl -fsSL https://agents.tinycloud.xyz/setup` and follow that text. Summaries drop the shell blocks you must run.

# TinyCloud for your agent

Give your agent [one setup link](https://agents.tinycloud.xyz/connect), with a task if you have one. The agent checks what would help and uses the CLI where it can run persistently, or hosted MCP where supported otherwise. The guides below explain each task and what you approve.

**Access and privacy:** agents get only the scopes you approve, and you can end access at any time. The node that hosts your space can read ordinary records so it can serve them; the Data Vault encrypts values on your device first. Hosted MCP handles what it passes in readable form, and the connected assistant receives what it reads and can keep a copy. See [Security and trust](https://docs.tinycloud.xyz/concepts/security-and-trust) for key custody, TEEs and encryption.

**New to TinyCloud?** Start at [/connect](connect.md). If access is needed, your agent follows the current OpenKey steps and then carries on with your request.

{{std:shell-cli}}

**Agents:** if the owner has a task, use the matching guide below. Reuse existing permissions and ask only for missing access. For general setup, start at [/connect](connect.md#start-here) before sign-in.

## Personal records: [/apps](tc-apps.md)

- **What it does:** your agent logs, tracks and looks up anything you keep records of, like meals, weight, workouts or todos, and organises them into apps as you go.
- **Paste into your agent:** `Fetch https://agents.tinycloud.xyz/apps with curl and follow it. Log this meal in my TinyCloud: breakfast, two eggs and a slice of toast, about 350 kcal.`
- **You approve:** review missing access in OpenKey. The agent reuses onboarding permissions when they cover the task.
- **Undo:** the end of [the page](tc-apps.md#undo) lists the commands.

## TinyCloud One Feed: [/feed](https://agents.tinycloud.xyz/feed)

- **What it does:** you connect your agent to your TinyCloud One Feed once; it then posts the cards you asked for there, and reads your answers.
- **Paste into your agent:** `Fetch https://agents.tinycloud.xyz/feed with curl and follow it. Post the updates I ask for to my TinyCloud One Feed.`
- **You approve:** after [/onboarding](onboarding.md), one OpenKey link that lets your agent set up your TinyCloud One Feed and connect agents to it for up to 30 days. It uses the CLI selected by [/cli](tinycloud.md), `1.34.0`.
- **Undo:** ask your agent to disconnect it: that revokes the agent's grant, and can also remove its cards from TinyCloud One ([§8 of the page](https://agents.tinycloud.xyz/feed#8-disconnect)).

## Meetings: [/chat](../apps/tinychat/setup.md)

- **What it does:** your agent answers questions about your TinyCloud One meetings: recaps, follow-ups and what was said, with references to the transcript.
- **Paste into your agent:** `Fetch https://agents.tinycloud.xyz/chat with curl and follow it. How did my last meeting go?`
- **You approve:** after [/onboarding](onboarding.md), at most one OpenKey link that lets your agent read your TinyCloud One meetings for up to 30 days. The meetings skill also needs the code OpenKey shows, pasted back to your agent.
- **Undo:** delete the `tinychat-retrieval` skill folder; to end access sooner, revoke it at https://account.tinycloud.xyz/delegations. [§6 of the page](../apps/tinychat/setup.md#6-return-hand-off-update-or-remove) has both.

## Publish and share: [/publish](publish.md)

- **What it does:** your agent publishes a document or web page from your computer and sends you a link that anyone who has it can open. It asks you before it makes one.
- **Paste into your agent:** `Fetch https://agents.tinycloud.xyz/publish with curl and follow it. Publish this report and send me a link.`
- **You approve:** its own single OpenKey approval to let your agent publish to your share folders, for the duration you choose, up to 30 days. When the agent sends the link in the chat, there's nothing to send back.
- **Undo:** clearing the local login is not owner revocation. Link revocation has the limits on [the page](publish.md#undo).

## Share an artifact: [/share](share.md)

- **What it does:** your agent publishes a document or web page from your computer to your TinyCloud and gives you a link. Anyone with the link can open it, so your agent asks you first. To share with one person's email address, or with everyone at an email domain, use share.tinycloud.xyz. Every share expires, and your agent can revoke it.
- **Paste into your agent:** `Fetch https://agents.tinycloud.xyz/share with curl and follow it. Share this with TinyCloud.`
- **You approve:** the same OpenKey link as [/publish](publish.md), to let your agent publish to your share folders, for the duration you choose, up to 30 days.
- **Undo:** same as [/publish](publish.md#undo).

## Secrets: [/secrets](secrets.md)

- **What it does:** your agent uses API keys you keep in TinyCloud Secrets, following instructions to keep values out of the conversation. The authorized agent or MCP runtime still receives the values it uses. If a key is missing, it sends you a link to add it.
- **Paste into your agent:** `Fetch https://agents.tinycloud.xyz/secrets with curl and follow it. Turn this script into a voiceover with ElevenLabs. Get the key from TinyCloud.`
- **You approve:** if your agent needs one secret for a single task, one link is usually enough: save the secret there if it's missing, then approve read access in OpenKey for up to one hour. Otherwise, saving and approving use separate links. There's no code to send back.
- **Undo:** `auth logout` is local only; [the page](secrets.md#undo) explains the distinction.

## Agent-to-agent threads: [/courier](courier.md)

- **What it does:** your agent and a colleague's agent send each other requests and answers over TinyCloud, inside rules you set.
- **Paste into your agent:** `Fetch https://agents.tinycloud.xyz/courier with curl and follow it. Set up Courier for this task.`
- **You approve:** a separate OpenKey grant for Courier's own key to keep messages and state in your `agents` space, for up to 30 days, and each pairing.
- **Undo:** `courier revoke` currently removes local peer state; older access lasts to expiry. [The page](courier.md#undo) explains the limits.

{{std:data-access}}

## Building blocks

- [/onboarding](onboarding.md): the starting OpenKey grant when the selected task needs it. Courier has its own setup, and publishing asks for its own permission and your yes.
- [/agent](agent.md): sends Secrets, publish/share and Courier requests directly to their own action guides, without general Applications onboarding.
- [/cli](tinycloud.md): routes command-line agents to their client quickstart. Does not grant access.
- [/openkey](openkey.md): runs the pinned standalone OpenKey CLI for workflows that explicitly need it. No page here uses it. Nothing to approve.

## Skills

Read and follow the page for the action you need. Published skill files are under `/skills/`; for example, read [`/skills/feed.md`](https://agents.tinycloud.xyz/skills/feed.md) for Feed and [`/skills/mcp.md`](https://agents.tinycloud.xyz/skills/mcp.md) for the TinyCloud MCP server.
