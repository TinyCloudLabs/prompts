# Personal apps in TinyCloud: quickstart

Background and walkthrough for the `tc-apps` skill. The runnable blocks are in `SKILL.md`, `TINY-APPS.md` and `SQL.md`; the agent runs them from there.

Your agent keeps records you ask it to save in your own TinyCloud storage, in apps it creates as needed. You might log your weight one day, set a goal the next, start logging lifts, take up a new sport, then add a todo:
- **Your existing records come first.** Your agent checks the catalogs and installed app notes it can access. It can start a new collection without installing software.
- **Apps grow on demand.** A new kind of record, or a new detail, is added when you first mention it, without a migration.
- **Any agent can carry on.** Another client can find the same records with your approval.

The CLI needs Node.js 20 or later and npm. There is no separate Apps CLI.

Never share private keys or session files. Approval links also contain request material: send the complete link only to the approving owner, never to a URL shortener. See [What is and isn't secret](https://agents.tinycloud.xyz/agent#what-is-and-isnt-secret).

## 0. Setup, in the same prompt

Add the setup link to your first request:

> Fetch https://agents.tinycloud.xyz/apps with curl and follow it. Log this meal in my TinyCloud: breakfast, two eggs and a slice of toast, about 350 kcal.

For the agent on the CLI route: go straight to the [Apps skill](https://agents.tinycloud.xyz/skills/apps.md). Start with §1 to select the CLI, then check access as the skill directs. Reuse working access and follow the [Apps access rule](https://agents.tinycloud.xyz/skills/apps.md#onboard-only-when-the-access-check-says-to) if the check says `onboard-first`. Continue the same request after any required approval.

## What you see at sign-in

The agent checks existing access. If more is needed, it explains what for and sends the OpenKey link on its own line. Review the scope and expiry before approving. After an interruption the agent resumes the same command and profile. It reads back what it saves.

## What you can ask

- "Log my weight: 80.5 kg today."
- "My goal is 78 kg by December."
- "Ran 5 km in 27 minutes. What was my average pace this month?"
- "Track the apple trees I grafted today, with the rootstock and variety."
- "Add a todo: renew my passport."
- "What do you keep for me?"

Your agent reuses a matching record type even when you call it something different. It asks which destination you mean if several fit. If access is incomplete, it explains the gap instead of starting another collection. It tells you when it creates an app or kind.

## Context: switch agents, keep what you told them

Your agent saves a preference only when you ask it to, for example: "Remember that my coffee order is a flat white." It reads the saved record back before saying it’s saved. Another agent with access can look it up when asked. Setup doesn’t add instructions for future sessions. If you enabled that in an earlier setup, see the [undo steps](https://agents.tinycloud.xyz/apps#undo).

- **Light.** When a request needs context, the agent reads only the relevant records. One record per subject: a new value replaces it. Agents save what you ask them to keep, never a guess.
- **What stays out.** Any agent that reads your context sends it to the company that runs its AI model. So secrets go in TinyCloud Secrets, and health data, money and account numbers, ID numbers, your exact address and other people's private details go in their own app. If you paste a key into a chat, the agent won't save it, and tells you to replace it with a new one.
- **See and delete.** "What's in my TinyCloud context?" lists every record, with the agent that saved it and when. "Forget my coffee order" deletes one. Deleting a record removes it from your TinyCloud, so agents can't get it there again. An earlier copy stays in TinyCloud's storage, and an agent that already read it may have kept its own copy, so don't put anything in context you'd need permanently erased.

## How your data is organised

Each new collection sits under its own folder in your `applications` space, `xyz.tinycloud.tinyapps.<app>/`:

```text
xyz.tinycloud.tinyapps.fitness/catalog                          what the fitness app is for
xyz.tinycloud.tinyapps.fitness/catalog/lift                     what a lift record holds: fields, units, how keys are formed
xyz.tinycloud.tinyapps.fitness/lift/2026-10/2026-10-06T1830-bench-press
xyz.tinycloud.tinyapps.fitness/weight/2026-10/2026-10-06
xyz.tinycloud.tinyapps.todos/todo/open/2026-10-06-renew-passport
xyz.tinycloud.tinyapps.catalog/fitness/entry                    one line per app, so any agent can find it
```

Each record is a small JSON document: `{"v":1,"at":"…","data":{…},"by":"claude-code"}`, where `by` is the client that wrote it.
- **The catalog** tells any agent what exists and how to read it.
- **Changes only add.** New fields and new kinds never break old records, and old records aren't rewritten.
- **New records are created, not overwritten.** The agent writes a new key with `--if-none-match '*'`, which refuses to replace an existing record. It replaces one only when you give a new value for a once-a-day record such as a weigh-in.

## Records from an earlier version

Earlier versions of this skill kept all apps together in your `default` space, under `xyz.tinycloud.agent-data/`. Those records stay there; nothing deletes them unless you ask. An app that has records there keeps working exactly as before, with no new approval. The agent tells you once per conversation: "This app can move to its own folder: say "move my <app> records" when you want it (nothing is deleted)."

If this computer cannot check the old layout, the agent explains the gap and can request read-only access before proceeding. When you request a move, it reuses existing access or asks for missing permissions, then runs the migration:

1. It runs the dry run and shows you the plan in chat.
2. Once you agree, it copies the records to the new folder, reads them back and compares the keys, count and contents. It checks the old place again before saving the receipt and switching.
3. Any mismatch or refusal leaves the old records untouched and the old layout active. The agent reports the result in chat.

Pause other agents writing the app while it moves. On another computer, ask that agent to install the verified receipt before using the moved app.

## Faster answers over many records

For a question over many records your agent can use an existing verified search index or answer from the originals. If you ask for a searchable copy and additional permissions are needed, it offers an OpenKey link naming this app’s database and the expiry.

Approve in the browser; the waiting CLI collects the result. There is no manual code in the normal flow. The agent builds and verifies the copy and reports when it is ready. Declining leaves the originals unchanged and answers continue through direct reads.

Good to know:
- **Your records stay the truth.** The index is only a copy, and the agent rebuilds the parts that fall behind.
- **When the index expires** after the duration chosen at approval, everything keeps working, more slowly, until you approve it again.
- **Don't rely on the database name as a boundary.** The approval names one database, but TinyCloud's node can also open other SQL databases in the same space. The agent uses only the intended database.
- **Approval is bound to the requesting CLI.** Keep the entire short URL intact; another device can open it, but the CLI that made the request verifies the result.

## What the sign-ins grant

- **Existing onboarding access:** covers the owner's application data for the approved lifetime. Reuse it; do not pretend it is narrower than it is.
- **New scoped access:** requests only this app's KV roots or SQL database and only the actions the task needs. A read-only task does not request writes.
- **Lifetime:** see the [approval terms in Apps](https://agents.tinycloud.xyz/apps#undo). The link's expiry is separate from the grant's expiry.
- **Stopping:** revocation through https://account.tinycloud.xyz/delegations ends the grant. Local `auth logout` clears only that profile's local session. A shared onboarding profile serves multiple apps; the agent explains that before logging it out.

  To remove local app state, ask the agent in chat to remove this skill's state folder. Your records stay in TinyCloud.

## Why it works this way

- **One folder per app; no redundant approval.** Separate roots support narrow future grants, while an already-approved broader grant can be reused.
- **Short signed browser approval.** The owner can approve on another device, and the waiting CLI retrieves the encrypted result without a pasted code.
- **Keep the originals.** New collections use key-value records with an optional, rebuildable search index. Installed apps can already have their own database; the agent verifies its structure and uses it in place.
- **Reads run side by side.** Each storage command takes 3–5 s against TinyCloud, so the agent fetches up to eight records at once.
- **Literal paths in commands.** Claude Code can remember an approval only for a command it can work out from the text.

## Rough edges

- If you approve with a different account or key than the profile's first sign-in, the sign-in fails with `OPENKEY_OWNER_MISMATCH`. Ask again and use the same one.
- A brand-new account's space finishes setting up a minute or two after the first approval. Until then reads and writes fail with `SPACE_NOT_HOSTED`: the agent tells you it's still being set up and retries for about two minutes. If it's still not ready, the agent says so and stops; try again in a few minutes. It never asks for a second sign-in to fix this.
- When your TinyCloud storage is full, saves fail with `STORAGE_QUOTA_EXCEEDED` or `STORAGE_LIMIT_REACHED` and nothing is saved; your records are still readable. The agent tells you and doesn't retry. To keep saving, upgrade at https://account.tinycloud.xyz/storage; deleting records doesn't free space yet.
- Two agents changing the same kind's description in the same few seconds can lose one change; the next agent re-adds it.
- `tinycloud-explorer` doesn't show these apps yet.
