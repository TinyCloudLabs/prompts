# TinyCloud agent guides and skills

This repository is the source of `https://agents.tinycloud.xyz`: the setup guides an owner pastes into any AI agent, and every TinyCloud agent skill those guides install. It separates reusable tool prerequisites from app-owned setup without moving runtime code or deployment ownership.

## Public URLs

The site's URLs are short and flat. The repository layout below is only for authoring; `scripts/build-site.mjs` maps it to these URLs.

| URL | What it is | Source |
| --- | --- | --- |
| `/setup` | The entry point: every ability, what to paste, what the owner approves, how to undo it | [`setup/README.md`](setup/README.md) |
| `/apps` | Personal records (`tc-apps`): one-prompt setup | [`setup/tc-apps.md`](setup/tc-apps.md) |
| `/feed` | Creating a post in TinyCloud One (`tinycloud-feed`) | [`skills/tinycloud-feed/creating-a-post.md`](skills/tinycloud-feed/creating-a-post.md) |
| `/connect` | Short router to one page per CLI client or hosted OAuth MCP client. HTML by default, Markdown when requested | [`setup/connect.md`](setup/connect.md) |
| `/connect/<client>` | Client-specific HTML/Markdown guides for `claude-code`, `codex`, `opencode`, `gemini-cli`, `grok-bot`, `chatgpt`, `claude`, `cursor`, `gemini`, `grok`, `muse`, `perplexity`, `openclaw`, `hermes` and the `cli` fallback; each has a real `.md` alternate | [`setup/connect/`](setup/connect/) |
| `/chat` | TinyChat meetings (`tinychat-retrieval`): one-prompt setup | [`apps/tinychat/setup.md`](apps/tinychat/setup.md) |
| `/publish` | Publish and share (`tc-publish`): owner setup | [`setup/publish.md`](setup/publish.md) |
| `/share` | Share an artifact (`tc-publish`): a link anyone with it can open, made only after the owner says yes; set an expiry, revoke | [`setup/share.md`](setup/share.md) |
| `/secrets` | TinyCloud Secrets (`tc-secrets`): owner setup | [`setup/secrets.md`](setup/secrets.md) |
| `/courier` | One-link Courier discovery, restricted setup and verified messaging/background readiness | [`setup/courier.md`](setup/courier.md) |
| `/delegate` | Agent-to-agent delegation: once two agents share a private channel, one hands the other a narrow, expiring TinyCloud grant bound to its key, checks the boundary and revokes it | [`setup/agent-delegation.md`](setup/agent-delegation.md) |
| `/cli` | Building block: the TinyCloud CLI, its `tinycloud` command and its `tinycloud-cli` skill | [`setup/tinycloud.md`](setup/tinycloud.md) |
| `/openkey` | Building block: the standalone OpenKey CLI, installed into its own folder, `~/.local/share/tinycloud/openkey` | [`setup/openkey.md`](setup/openkey.md) |
| `/skills/<skill>.md` | A skill's `SKILL.md` to read, for `apps`, `feed`, `chat`, `publish`, `secrets`, `courier`, `cli` and `mcp`; its relative links point into `/skills/<skill>/` | see [Skills](#skills) |
| `/skills/<skill>/<file>` | The skill's files exactly as installed, `SKILL.md` included | |
| `/skills/<skill>/SHA256SUMS` | The sha256 of each of the skill's files, in `sha256sum -c` format, the same values as `index.json`; the `/apps` setup checks its downloads against it | generated |
| `/skills/index.json` | Every skill's name, short name, version, description, source, changed files, and files with sha256 checksums | generated |
| `/skills/install.js` | The installer the guides run | [`scripts/install-skill.js`](scripts/install-skill.js) |

The context app in `/apps` lets agents save and reuse the owner's low-sensitivity facts, preferences, decisions and handoffs.

The earlier URLs, the repository paths such as `/setup/tc-apps.md`, `/apps/tinychat/setup.md` and `/skills/tc-apps/SKILL.md`, redirect to these, and so does each page's URL with a trailing slash (`/apps/` → `/apps`) and each Markdown guide's URL with `.md` added (`/apps.md` → `/apps`), which agents often try first. The site also generates `/` (for people), `/llms.txt`, `/llms-full.txt`, the sitemap and `/.well-known/agent-skills/index.json`. This README isn't published; `/README.md` redirects to `/setup`.

Guides link to each other and to skill files by relative repository path; the build rewrites those links to the public URLs. The build then fails if any link in a served Markdown file, relative or to this site, doesn't reach a file the site serves.

### One-link personal-record setup

Share `Fetch https://agents.tinycloud.xyz/connect.md with curl and follow it. Set me up with TinyCloud.` in any agent. The router sends command-running clients to a minimal page for their actual runtime and hosted OAuth MCP clients to their connector steps.

In ChatGPT, a bare `/connect` link means setup, not a request for a feature menu. The initial reply is only four numbered steps, at most 120 words: direct Plugins link, connection fields and OAuth, OpenKey sign-in/install, then `@TinyCloud`. No introduction, images, speculative plan/price warnings or closing questionnaire. Troubleshoot only reported or observed blockers; a plan label or generic documentation gap is not evidence that an account cannot connect. Once tools are available, continue the original request rather than repeating installation.

Muse is instructed to execute native custom-connector setup from the original request, without a second “create a connector” prompt. The first OAuth sign-in requests `tinycloud:mcp offline_access` and resource `https://mcp.tinycloud.xyz/mcp`; both remain in the saved configuration. The owner still signs in and approves access. Muse resumes the same task, verifies live `tools/list` and `tinycloud_connect` results, and continues through the hosted personal-record tools. It reuses working connections; resetting a stale connection requires an observed authentication failure and owner approval, not deleting files or records. One setup request does not mean zero consent interactions or proof of token refresh. Native verification evidence and untested paths are recorded in `forward-tests-onboarding.md`.

The build generates `connect.html` and `connect.md` from the same entry-page text. That text carries its own setup-only record recipe for chat apps; it does not embed, reword or relink the coding-agent installation guides. Each guide it routes to remains the sole authority for its workflow. Marked renders the HTML at build time with heading IDs, without JavaScript. The additional coding-agent fetch is intentional: preserve the tested guide rather than maintain a modified copy. This preserves instructions, not a guarantee of identical model decisions.

`functions/connect.js` returns HTML for ordinary requests, including `Accept: */*`. An explicit, nonzero `text/markdown` preference at least as high as HTML returns Markdown at the **same `/connect` URL**, with `Vary: Accept`. It respects HTML wildcard preferences and never infers the client from User-Agent. `/connect.md` is also available as a machine-readable alternate; owners do not need to choose it.

`functions/courier.js` keeps `/courier` raw Markdown for agents, curl and every fetch tool. Only a top-level browser navigation (`Sec-Fetch-Dest: document`, `Sec-Fetch-Mode: navigate`) that prefers HTML gets a short page for people: the link is for your agent, pass it on, then approve its access, with links to read Courier chats on the web. It sends `Vary: Accept, Sec-Fetch-Dest, Sec-Fetch-Mode` and never reads User-Agent.

`functions/connect/<client>.js` applies the same negotiation to each of the ten client guides. Their source pages expand `connect-hosted` or `connect-cli` and `connect-feedback` from `standard/blocks.md`: hosted tools and runtime limits, task-specific skill discovery, and consent-first sanitized feedback. The root setup-only recipe follows the connected tools' live rules and schemas; CLI layout detection and migration are not hosted-tool instructions. They distinguish custom configuration from an official listing or a prompt link. No authenticated client success is inferred from source documentation, generated routes or a preview.

### Staged connector cutover wording (not served)

This README is excluded from the generated site. The following approved wording is staged for the future connector update only; do not include it in setup pages until that update is deployed through its separately authorized release. The current connector still supports older-layout personal apps and the dedicated legacy-record move. Version changes and API removals belong in the connector's own release notes, not in current setup guidance.

**Future owner warning:**

After the next update to the hosted TinyCloud connector, its personal-app tools stop showing or changing apps saved in the older layout (in your `default` space under `xyz.tinycloud.agent-data/`). Those records aren't moved or deleted. If you create an app with the same name, it's a new, separate app, and the CLI uses the new one from then on. To keep using the older records, follow the CLI Apps guide before you create a replacement; the connector can't move them.

**Future agent-facing storage-settings note:**

Setup checks the account's storage settings. If the account has only an older (version 1) storage record, setup stops with `unsupported-format`: report that error; don't reconnect, switch servers or ask for broader access. An account with no storage settings uses normal new-account setup on the default or configured server. Published storage settings decide which server each space uses.

The response also appends `Cache-Control: no-transform`, preserving the existing cache lifetime. Cloudflare email obfuscation can mistake `package@version` for an email address and rewrite guide text for readers that do not run JavaScript. This applies to negotiated HTML guides, including `/connect/<client>`; neither `/apps` nor zone-wide settings are changed. Verify production HTML bytes after publication, not just the `pages.dev` preview.

## Skills

Every TinyCloud agent skill is published here, so what the site serves is what the guides install:

| Skill | Short name | Source of truth |
| --- | --- | --- |
| `tc-apps` | `apps` | [`skills/tc-apps`](skills/tc-apps), in this repository |
| `tinycloud-feed` | `feed` | [`skills/tinycloud-feed`](skills/tinycloud-feed), in this repository |
| `tc-publish` | `publish` | [`skills/tc-publish`](skills/tc-publish), in this repository |
| `tc-secrets` | `secrets` | [`skills/tc-secrets`](skills/tc-secrets), in this repository |
| `tinycloud-cli` | `cli` | `skills/tinycloud-cli` in the pinned npm package [`@tinycloud/cli@1.16.0`](https://www.npmjs.com/package/@tinycloud/cli/v/1.16.0) (js-sdk), with the overlays below |
| `courier` | `courier` | `skills/courier` in [`@tinycloud/courier@0.8.2`](https://www.npmjs.com/package/@tinycloud/courier/v/0.8.2) (js-sdk), with changes (below) |
| `tinychat-retrieval` | `chat` | TinyChat's released pack [`0.1.1-onboarding.30`](https://tinycloud.one/agents/tinychat-retrieval/0.1.1-onboarding.30/tinychat-retrieval-0.1.1-onboarding.30.tgz), with its two OpenCode overlays |
| `tinycloud-delegated-secrets` | `mcp` | `skills/tinycloud-delegated-secrets` in [`@tinycloud/mcp@0.9.0`](https://www.npmjs.com/package/@tinycloud/mcp/v/0.9.0) (js-sdk), with the onboarding-profile overlay below |

Skills written for these guides live in `skills/`. Skills owned by another repository stay authored there: the build downloads the exact release tarball named in `SKILLS` in `scripts/build-site.mjs` and refuses it unless its sha512 matches the pinned `integrity`, so every build, locally or on Cloudflare Pages, serves the same files. Nothing floats on a branch.

The owner-facing pages call the CLI `tinycloud`: on Linux, `/usr/sbin/tc` is the system's traffic-control tool. [`/cli`](setup/tinycloud.md) uses the shared [`/install-cli.mjs`](scripts/install-cli.mjs) installer. The pin is the only CLI floor: it installs the pin into its private prefix once, upgrades an older private copy there, and otherwise reuses a CLI at or above the pin (never downgrading); it selects the private `tinycloud` executable, creates launchers without replacing another command, and can repair the Windows **user** PATH without copying the machine PATH into it. An operator `TC_BIN` older than the pin is kept with a `TC_OLDER` notice (a process or saved `TC_BIN` inside the private prefix is the agent's own copy and is upgraded), and each guide says whether it then stops; an explicit missing or broken `TC_BIN` stops setup instead of being replaced. Where /agent's data-only helper is installed, the installer saves its own selection in `~/.config/tinycloud/agent.env`, the one saved CLI location.

The installer resolves its entry point through filesystem links, including macOS temporary-directory aliases and Windows junctions; launching a downloaded script through such a path must execute it, not silently return success.

Skills use the selected `TC_BIN`, then `agent.env`, then the shared private install, not an app-specific npm install or a second saved path. `tc-apps` uses official `status` and `context` metadata plus an actual storage read to reuse existing permissions. Expired grants, other owners/hosts and incomplete reads cannot satisfy access. A known app's two-hour read-only delegation needs no catalog-wide grant and cannot become write access. `npm test` covers grant selection, first-record handling, migration, safe launchers and PATH preservation. Native Windows CI additionally installs the pinned released CLI in a path containing spaces, executes both launchers in PowerShell and cmd, checks offline reuse and user-PATH preservation, and verifies that machine PATH is unchanged. This does not replace physical-device WhatsApp approval QA.

Each block that selects the CLI and prints its version (`tc-apps`, `tc-secrets` and `tc-publish` §1, the feed check, and `/onboarding`'s step 2) compares it with the pin in POSIX `awk` before any other CLI call. A CLI the agent installed that is older than the pin prints `CLI_OLDER <version> <path>` and stops, so the agent follows `/cli` once and reruns the block; an operator `TC_BIN` (a process or saved path that doesn't resolve, through links, into the private install) prints `TC_OLDER`, and `tc-apps`, the feed and onboarding stop while secrets and publishing continue to their feature probes. Markdown is served unchanged, so each block spells out the pin; the build fails unless it matches `CLI_VERSION` in `scripts/install-cli.mjs`. `node --test scripts/cli-pin.test.mjs` runs each block against stand-in CLIs, including A2's home (a private 1.5.1 linked from `~/.local/bin`). Each surface's bold **CLI rule** tells the agent to run that block first, that only a `TC_OLDER` line means an operator chose the CLI, to ask the owner in one line before upgrading the CLI and wait for their yes, and never to run `tinycloud upgrade` or a global npm install of the TinyCloud CLI; `/cli` says the same.

If no CLI is found, the check writes `~/.local/share/tinycloud/npx/tinycloud`, which runs the pinned CLI with `npx`, and uses it as `TC_BIN`. The launcher is `exec npx --prefix "$HOME" -y -p @tinycloud/cli@1.16.0 tinycloud "$@"`, the same form as `/onboarding.md`: npx treats `$HOME` as its project, so a `node_modules/@tinycloud/cli` or `.npmrc` in the agent's current folder is never read (the plain `npx -y @tinycloud/cli@1.16.0` form would run such a local copy and follow such a registry). The caller's folder is kept, so relative paths in arguments still work. A user-level `~/.npmrc`, a `$HOME/node_modules/.bin`, and `npm_config_*` variables in the agent's environment still apply, and `cmd.exe` does not expand `"$HOME"`. The Courier resolver and `setup/courier.md` do the same, and the skills' later blocks use that path. `node --test scripts/npx-form.test.mjs` runs each first check with a stand-in `npx` and runs the launcher from a decoy project folder. The launcher is POSIX `sh`: native Windows without a POSIX shell can't use it, and `tinychat-retrieval` and the `tinycloud-cli` skill still look for an installed CLI.

TC-3249: onboarding and client quickstarts preserve process or saved `TC_BIN`, otherwise resolve the pinned CLI once to an executable path. Selection saves it via `agent-env.mjs` into `~/.config/tinycloud/agent.env`; later shell blocks read that data, not a hand-edited placeholder. Only selection checks versions. Client quickstarts run fenced blocks verbatim and link onboarding's shared exit table; `install.js cli --check` is omitted because the installer has no such option. The six minimal client pages stay below 2500 bytes; Cursor, OpenClaw and Hermes retain their longer native MCP alternatives. `scripts/verbatim-guides.test.mjs` covers the served instructions and separate-shell reuse.

For TC-4508, shell entrypoints share `std:shell-cli`: missing Node preserves the owner's CLI preference, using an existing local Node.js 20+ or asking the owner to install it from nodejs.org. Hosted MCP is an owner choice, not a missing-runtime fallback. Keep the resolved `TC_BIN`; Linux's iproute2 `tc` is not TinyCloud. `scripts/shell-cli-route.test.mjs` covers these routing and command-identity contracts.

The 1.16.0 pin does not auto-update under npx or the one-path launcher. The [1.16.0 self-updater](https://github.com/TinyCloudLabs/js-sdk/blob/%40tinycloud%2Fcli%401.16.0/packages/cli/src/lib/self-update.ts#L658-L667) requires a verified global installation; [install-kind.ts](https://github.com/TinyCloudLabs/js-sdk/blob/%40tinycloud%2Fcli%401.16.0/packages/cli/src/lib/install-kind.ts#L29-L35) compares real package paths with npm/Bun global roots. Private prefix installs and npx caches do not qualify. The CLI skill's reference overlay makes that scope explicit.

For TC-3249, onboarding's goal table, direct skill handoffs and the skill discovery lists link to the existing Apps, Publish and Secrets `QUICKSTART.md` first, with each full skill linked for details and runnable blocks. The served URLs are `/skills/apps/QUICKSTART.md`, `/skills/publish/QUICKSTART.md` and `/skills/secrets/QUICKSTART.md`; no skill files are shortened or rewritten. `scripts/quickstart-routing.test.mjs` verifies onboarding's first handoffs and their built targets.

The setup owner prompt says only `Fetch <site>/connect.md with curl and follow it. Set me up with TinyCloud.` Client blocks select the executable and run `onboard --timeout 1s` in the foreground. A pending link ends the agent's turn; the same block resumes only when the owner next writes. A block's final `NEXT:` lines replace CLI `Next:` lines; without block lines, follow CLI lines in order. The bundled CLI skill and reference receive the same version, saved-executable and waiting rules through build-time overlays.

The front page's first card, `llms.txt`'s first ability and `/connect` guide entry carry `/connect`'s own prompt: `Fetch https://agents.tinycloud.xyz/connect.md with curl and follow it. Set me up with TinyCloud.`

`/owner` redirects (301) to `/onboarding`; its undo section is `/onboarding#undo`.

Fetch tools can summarize away executable blocks. The one shell fetch convention is `curl -fsSL -H 'Accept: text/markdown' URL`, for both extensionless and `.md` guide paths. The shared `read-raw` rule states it; the build normalizes every served curl banner to it, including bundled skills, and keeps each page's own URL. Skill banners follow front matter; preview banners use the preview origin. Owner-facing HTML omits the banner.

The six hosted-client guides (`chatgpt`, `claude`, `gemini`, `grok`, `perplexity`, `muse`) instead open with "Agents: read this page in full, not summarized" and a raw-page URL: those runtimes need no shell. Their page entries set `browserFetch`; the build validates that banner and removes it from owner-facing HTML. The four CLI-route guides retain the curl banner.

Exit codes and owner lines are written once in `standard/blocks.md`, in the `<!-- std:errors -->` block. Guides and skills use `{{std:errors}}` on its own line; the build expands it with the other standard blocks and lists changed skill files in `/skills/index.json`. The block has one CLI approval-error table, three standard owner lines plus the approved decline question, and command-specific exceptions (including legacy `--paste` sign-ins, data commands, `secrets wait`, Courier, TinyChat and helper scripts). `node --test scripts/standard-c.test.mjs` checks the built surfaces, exit rules, code lifetime, Courier `[no-space]` cases and owner wording.

The app resolver sends a computer with no profile that has an owner or a session to `/onboarding` first (`onboard-first`, still carrying the app-scoped sign-in details for an agent that cannot onboard), normalizes EVM address casing, and derives an imported delegate's owner from official full-space metadata when no owner key is present. It verifies access with the selected profile; a two-hour app-only reader does not need global discovery or owner credentials.

Every skill whose `SKILLS` entry has `checkCli` must use its approved CLI resolver. The build rejects unsafe CLI lookups and bare system `tc` invocations in checked skills. The skills written here (`tc-publish`, `tc-secrets`) resolve `TC_BIN` in each block's preamble, preferring the `tinycloud` executable.

Released-skill overlays are listed as `changes` in `SKILLS` and `changed` in `/skills/index.json`. The `tinycloud-cli` overlay resolves the selected executable in shell examples and uses short, automatically retrieved approvals for missing grants; explicit `--paste` remains manual. Catalog installation additionally needs `tinycloud.sql/schema`, which onboarding's ordinary SQL read/write grant does not include: request only that missing installation access, not duplicate basic grants. Courier's `SKILL.md` and `start.md` carry the Courier guide's two-choice invitation flow, its invitation viewer and its setup section, and its Markdown files use the shared CLI resolver. The MCP skill reuses onboarding's profile; publishing keeps its own `publisher` profile because shares live in `default`. `tinychat-retrieval` remains unchanged: its released scripts resolve `TC_BIN`, the shared private install, then `tinycloud` on PATH, never the system `tc`; with none of them they fail with `CLI_UNAVAILABLE`.

A skill's version is its `SKILL.md`'s `metadata.version`, or, for a package skill without one, the package version. Only the current version of each skill is published.

To install a skill without a guide:

```sh
mkdir -p "$HOME/.local/share/tinycloud" && curl -fsSL -o "$HOME/.local/share/tinycloud/install.js" https://agents.tinycloud.xyz/skills/install.js
node "$HOME/.local/share/tinycloud/install.js" <short name> --agent <claude-code|codex|opencode>
```

The installer checks every file against `/skills/index.json` before writing anything, then swaps in the skill's folder: `${CLAUDE_CONFIG_DIR:-~/.claude}/skills/<name>` for Claude Code, `~/.agents/skills/<name>` for Codex and OpenCode. It refuses a skill name that isn't one plain folder name, any file path that could leave the folder, and any redirect, so every byte comes from the site it was served from. Installs of one skill take turns through a lock folder, `.<name>.lock`, broken only when its process has exited or it is older than any install takes. The old folder stays until the new one is in place and goes back if that fails; a later install restores it if the earlier one exited in between. Its tests: `node --test scripts/install-skill.test.mjs`.

Courier inspects the complete installed skill before invoking an installer and preserves any mismatched/unrecognized local files. Its bare setup calls `/cli`, not generic account/app onboarding: Courier has a separate key and restricted owner approval. The guide's setup section is also embedded into the released skill overlays. Approval collection is a bounded wait that resumes the same request instead of requiring the owner to send an extra message.

**Updating a package skill:** change its `tarball`, `integrity` (npm: `npm view <package>@<version> dist.integrity`; otherwise `sha512-` and the base64 SHA-512 of the file) and `version` in `SKILLS`, and update the guides that name that version. **Updating a skill in `skills/`:** bump its `metadata.version`.

## Pins

| Component | Pin | Owner/source |
| --- | --- | --- |
| TinyCloud CLI and `tinycloud-cli` skill | `@tinycloud/cli@1.16.0` | [npm package](https://www.npmjs.com/package/@tinycloud/cli/v/1.16.0) |
| Courier for the automatic-pickup watcher only | `COURIER_WATCH_VERSION` in [`scripts/build-site.mjs`](scripts/build-site.mjs), a pre-release of `@tinycloud/courier` | `/courier` installs it in `~/.local/share/tinycloud/courier-watch` when the owner asks for automatic pickup; the pinned CLI is untouched. Temporary: once the pinned CLI's own Courier has `watch --agent-cli`, delete it and its `{{COURIER_WATCH_VERSION}}` token and make that section run `"$TC" courier` |
| `courier` skill | `@tinycloud/courier@0.8.2` | [npm package](https://www.npmjs.com/package/@tinycloud/courier/v/0.8.2) |
| `mcp` skill | `@tinycloud/mcp@0.9.0` | [npm package](https://www.npmjs.com/package/@tinycloud/mcp/v/0.9.0) |
| TinyChat retrieval pack | `0.1.1-onboarding.30` | [TinyChat release](https://tinycloud.one/agents/tinychat-retrieval/0.1.1-onboarding.30/tinychat-retrieval-0.1.1-onboarding.30.tgz) |
| OpenKey CLI | `@openkey/cli@0.1.5` | [npm package](https://www.npmjs.com/package/@openkey/cli/v/0.1.5), [OpenKey source](https://github.com/TinyCloudLabs/openkey/tree/54e3bfc5b7626e1a288e2cf54eed9a06ae3c0140/packages/cli) |

## Release checklist

- Update the matrix: re-run each flow, then record the new counts, the date and the versions in [`matrix/interactions.json`](matrix/interactions.json). It is not published on the site; `scripts/matrix.mjs` renders it for private use. A value is `null` until a real QA run measured it, and every number needs `measured_on` and `run_ref`.
- Merging to `main` publishes the site (see [Source and deployment boundary](#source-and-deployment-boundary)): review before you merge, and check the served page after.

## Other files

- [`prompt.txt`](prompt.txt) is the TinyChat test prompt. It points at `https://agents.tinycloud.xyz/chat`.
- [`standard/blocks.md`](standard/blocks.md) holds reusable guide/skill language, one block per `<!-- std:NAME -->` line. `read-raw` covers exact retrieval and link relay; the general `relay` block belongs to onboarding. Courier instead uses its own bounded approval-continuation procedure, shared with its skill through the build. A guide or repository skill inserts `{{std:NAME}}` alone on a line; the build expands it before links, CLI pins and preview origins. Unknown, unused, malformed or pasted blocks fail the build (`setup/share.md` retains its documented temporary exception). `standard/` is not published. Change shared language there, not in individual consumers.
- [`skills/tc-apps/SQL.md`](skills/tc-apps/SQL.md) is `tc-apps`'s optional SQL index; each skill's `QUICKSTART.md` covers the owner's setup, what they see, and why it works the way it does.
- [`forward-tests.md`](https://github.com/TinyCloudLabs/prompts/blob/main/forward-tests.md) (`tc-publish`), [`forward-tests-tc-secrets.md`](https://github.com/TinyCloudLabs/prompts/blob/main/forward-tests-tc-secrets.md) and [`forward-tests-tc-apps.md`](https://github.com/TinyCloudLabs/prompts/blob/main/forward-tests-tc-apps.md) are the coordinator runbooks: fresh-agent prompts, expected commands, and how to verify each outcome. They stay in this repository and are not published on the site.

The owning repositories remain authoritative for executable code and their skills: TinyChat owns `tinychat-retrieval`, `@tinycloud/cli` owns `tinycloud-cli`, `@tinycloud/courier` owns `courier`, `@tinycloud/mcp` owns `tinycloud-delegated-secrets`, and OpenKey owns `openkey-cli`, which is not published here.

## Source and deployment boundary

The site is deployed from `main` through Cloudflare Pages (project `tinycloud-agents`) and serves `_site/`. Its build command is set in the Cloudflare Pages project settings, not this repository; set it to `npm ci --ignore-scripts --no-audit --no-fund && node scripts/build-site.mjs` with output directory `_site`. `functions/` holds the Pages Functions. Other branches get preview builds, where every `https://agents.tinycloud.xyz` URL in the guides, in every served skill's text files (`/skills/<short>.md`, `/skills/<short>/…`, with `/skills/index.json` checksums taken after the rewrite and the files listed as `changed`), and the installer's own site, point at the preview, so a branch's guides install that branch's skills and its skills send agents back to that branch's guides. Production builds are unaffected. TinyChat's own production entry point at `https://tinycloud.chat/agents/setup.md` and its versioned app pack are separate and unchanged.

A merge to `main` is a release. Cloudflare Pages builds every push to `main` and promotes that build to production at `https://agents.tinycloud.xyz` by itself, usually within 10–20 minutes; there is no separate upload or release step. So all review (text, security and tests) happens before the merge. After each merge, check one served line per change on the production site, with a cache-busting query string. To undo a change, revert its commit on `main`, or roll production back to the previous deployment in Cloudflare Pages.

Run `npm ci --ignore-scripts --no-audit --no-fund`, then `npm run build` locally. The lockfile pins the build-time Markdown renderer and heading-link extension. CI installs those dependencies before its existing checks. Configure the Pages project build command above to perform the same install before running the site builder. Neither the package manifests nor `node_modules` are published.

Preview the actual Pages Functions with `wrangler pages dev _site --compatibility-date 2026-08-18`. Check `/connect` in a browser and with `curl -H 'Accept: text/markdown'`; both must contain the MCP connection steps and the coding-agent handoff to `/apps` and the other guides. Follow that link and check that `/apps` is still raw Markdown and byte-identical to the baseline. A local page/HTTP check does not prove an agent followed the handoff or completed authorization; those require the client checks in [`forward-tests-onboarding.md`](forward-tests-onboarding.md).


## Snapshot provenance

The TinyChat guide was first split out of public TinyChat commit [`f67bf08417c8954fc0bab4379e99db13977f4d96`](https://github.com/TinyCloudLabs/tinychat/tree/f67bf08417c8954fc0bab4379e99db13977f4d96), including its [setup source](https://github.com/TinyCloudLabs/tinychat/blob/f67bf08417c8954fc0bab4379e99db13977f4d96/agent-setup/setup.md) and [release notes](https://github.com/TinyCloudLabs/tinychat/blob/f67bf08417c8954fc0bab4379e99db13977f4d96/docs/agent-skills-release.md).

## Local OpenCode test

On your Mac, start the supported direct OpenCode TUI and paste [`prompt.txt`](prompt.txt). The entry sends the agent to the shared CLI setup, then returns to TinyChat skill installation and app-scoped authorization in the same conversation. See the entry document for the pinned client and Node requirements. It uses your existing TinyChat account and data host, and doesn't deploy anything.
