---
description: Change who handles what across your agent sessions, or add or retire an agent
---

The user wants to change the agent crew: $ARGUMENTS

Files are in `~/.config/herdr-crew/` (NEW). `roster.md` is the single source of who handles what. A hook shows it to every session again whenever it changes, so **do not message agents to announce a change** unless the user says "tell them now".

Read `roster.md` first. If the request leaves out something you need (which agent, folder or group), ask the user with AskUserQuestion. Change only what was asked for.

- **Add an agent:** run `crew add "<name>" "<folder>" "<what it owns>" [group] [claude|codex|grok]`. It checks the name, writes the prompt, roster line and tab entry, and opens the tab. Then add any rules the user gave for the role to `NEW/prompts/<id>.md`. Never create these files by hand.
- **Retire an agent:** run `crew retire "<name>"`. If it lists agents whose handoffs still mention the name, fix those lines in their `NEW/prompts/<id>.md`.
- **Move or change responsibilities:** edit the roster lines of the agents involved. Then, in each involved agent's `NEW/prompts/<id>.md` (find the id with `grep -lxF -- "<name>" NEW/prompts/*.name`), fix only the ownership and coordination lines. Leave rules and state alone.
- **Rename:** run `crew rename "<name>" "<new name>"`. It changes the session name, tab title, roster line and peers' handoffs in one go. If it says the agent is live under the old name, tell the user to type `/rename <new name>` in that agent.

"Tell them now" means: SendMessage only the live agents directly involved (ListAgents), three lines at most, saying what changed and that their prompt file and the roster are already updated.

Report: the files changed, the output of any `crew` command, and anything the user has to do themselves (close a tab, start one that did not open).
