State (18:25Z): all work committed and pushed; nothing running.
- prompts #174 @ 3a1915f0 (branch skgbafa/tinycloud-one-rename): Home -> TinyCloud One, screen name "Feed". Wording passed (Monica). Paste prompt verified identical to tinychat #704 @ 79664678. Not merged; waits for Naomi's GO with #704.
- prompts #176 @ 6b6abc0c (branch skgbafa/prompts-positive-routing; worktree ../prompts-positive-routing): positive CLI routing. Wording passed (Monica). Not merged. tc-publish 0.6.12; tc-apps untouched.
Next: nothing pending except (a) Naomi's choice on onboarding-feedback item 1 and Hunter's wording for item 2 (Codex payoff line), then a separate prompts PR; (b) if tinychat #704 changes WELCOME_AGENT_PROMPT, re-diff and edit #174; (c) swap the tc-apps explorer note if someone confirms explorer/TinyCloud One shows the apps.
Flaky: scripts/*.test.mjs expiry/pending-link tests (225/226) fail intermittently, pass on rerun.

Update: #174 needs no split. It changes only the names inside the feed paste prompt; the "Paste into your agent:" framing is untouched. Merge still waits for Naomi GO with tinychat #704. No named services running.
