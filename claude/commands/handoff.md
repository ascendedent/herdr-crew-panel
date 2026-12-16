---
description: Rewrite this session's continuation prompt so a fresh session can take over under the same name
---

Rewrite your continuation prompt. A fresh session will be started from it under your name, so peers keep messaging the same name.

1. **Find your file.** Your session name is the one ListAgents reports as "This session is ..." (or the name in your launch prompt). Run
   `grep -lxF -- "<name>" ~/.config/herdr-crew/prompts/*.name`.
   Your prompt is the same path ending `.md`. If nothing matches, stop and tell the user: a new agent also needs a `.name` file and a line in a `.tabs` file.

2. **Rewrite that `.md` in place**, addressed to your successor, in this order:
   - **Who you are:** name, folder, branch, what you own (paths, tables, docs).
   - **Read first:** the CLAUDE.md files, memory index and plan docs that hold your standing rules.
   - **State:** what is in progress, or "nothing in progress".
   - **Rules:** every rule that is not already in a CLAUDE.md, hook or memory file.
   - **Coordination:** what you owe named peers (hold requests, heads-ups, who releases what).
   - **Open items:** questions waiting on the user or on someone else, with ids.
   - **Next step.**

3. **What must carry over.**
   - Every rule in the current file stays, word for word, unless the user retired it in this session. Add any rule or correction the user gave you this session. Never cut a rule to save space.
   - Keep ids, paths and account names a successor cannot find again (task ids, project ids, which gh account to use). Never write a secret or token value.
   - Anything durable that belongs in memory or a plan doc: put it there and point to it.

4. **What to cut.** Shipped work becomes one line plus a pointer to its doc or PR. Drop finished coordination, stale figures and step-by-step history. Do not list the peers: a hook gives every session the current `roster.md`. Aim for under 60 lines.

5. **Roster.** If what you own changed, update your own line in `~/.config/herdr-crew/roster.md`. Leave other lines alone.

6. **Report** the file path, its line count, anything you were unsure whether to keep, and the restart command:
   `~/.config/herdr-crew/start "<name>"`
   Do not exit or restart yourself; the user does that.

$ARGUMENTS
