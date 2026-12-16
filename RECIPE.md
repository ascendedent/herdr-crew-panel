# Crew

Herdr's default window with a panel on the right that runs a crew of named Claude Code sessions: who they are, what each owns, which need you, and buttons to open, show, restart, rename, move and retire them.

![Crew](preview.png)

## What you see

- Herdr's `main` layout unchanged on the left: sidebar (Spaces, Agents), tab bar, the active tab's panes, Files and Changes.
- A 320px **Crew** panel on the right, on the theme's `chrome`:
  - Header: "Crew", then `+ Agent`, `Window`, refresh and a `»` button that folds the panel to a 44px tray (`«` opens it again).
  - Three setting rows: Split (the layout in use is lit: `1x2`, `2x1`, `2x2`, `1x3`, `3x1`; `Off` goes back to tabs), Sound (`On`, `Needs me`, `Off`), Pop-ups (`On`, `Needs me`, `Off`, and a gear for Herdr's alert settings).
  - One section per group, headed by the group's name in capitals and, when a window shows that group's space, "this window" or "window N".
  - One row per agent: a status dot, its name, its state in words, and one button (`Go to` when it has a tab in Herdr, `Open` when it does not). Clicking the row opens its detail: what it owns, its folder, when it last handed off, and Hand off and restart, Rename, Retire, and a Move to button per other group.
- Every button has a tooltip saying what it does.

## How it behaves

- States: `working`, `idle`, `needs you` (Herdr's `blocked`), `update` (Herdr's `done`: finished while you were not looking), `outside Herdr` (the session is live in another terminal), `not running`. The dot takes the theme's color for the status.
- **+ Agent** asks for a name, a folder, what it owns and a group, then opens the agent as a tab named after it, in a space named after its group in capitals.
- **Go to** shows the agent in the window that already has its space up and raises that window; with no such window it switches this one. Clicking an agent in the sidebar's Agents list or an "agent needs you" pop-up does the same.
- **Hand off and restart** sends `/handoff`, waits until the agent has rewritten its prompt file, sends `/exit`, and starts a fresh session from that prompt in the same tab. It refuses while the agent is working or waiting on you.
- **Move to** changes the agent's group, its roster line and, if it has one, moves its tab to that group's space. The session keeps running.
- **Split view:** drag a tab onto the terminal area; a shadow shows where it lands. Up to four terminals, each with its name above it. The Split row lights the layout in use; `Off`, or the Split view chip in the tab bar, goes back to tabs.
- **Sound** and **Pop-ups** apply to every window. With several windows, only window 1 plays sounds.
- **Window** opens another Herdr window on the same agents.
- Drag a tab off the tab bar onto a space in the sidebar: the tab follows the pointer, the space lights up, and the tab moves there. An agent's tab moves its group and roster line too. On KDE, letting go over another Herdr window moves it to the space that window shows.

## Built from

- `layouts/crew.json`: Herdr 0.1.21's `main` with `sheet-tabs` → `crew-tabs`, `sheet-side` → `crew-side`, root `"toast": "crew-toast"`, and one more root child `{ "id": "crew-panel", "size": { "px": 320 }, "content": { "mod": "crew" } }`.
- `mods/crew`: the panel. Polls `crew status` (JSON: groups, agents, which window shows which space, sound, pop-ups) and matches each agent to `agents()` by tab name. Every button is `exec("~/.local/bin/crew", [...])` and reports the script's output with `notify`. Folding resizes its own layout node with `layout.resize`.
- `mods/crew-form`: the add / rename / retire dialog (`openOverlay` kind `dialog`), with `pickFolder`.
- `mods/crew-toast`: Herdr's `toast`, hiding pop-ups according to `shared("crew.popups")`, and sending a click on an agent pop-up through `crew goto`.
- `mods/crew-cell`: the name strip above each terminal in the split view (status, name, an x; drag it to move that terminal or up to the tab bar to take it out).
- Split view: `crew dock <tab id> [where]` and `crew undock <terminal>` rebuild a `crew-split` node (a column of rows of terminal blocks) with `layout.set` and hide the tab view. `crew-ghost` draws the drop shadow and publishes the slot under the pointer in shared `crew.drop`; `landing()` there holds the rules. Layouts: 1x2, 2x1, 1x3, 3x1, two and one, 2x2.
- `crew tell "<name>" "<message>"`: `hc send` to the other agent's terminal, stamped `<crew from="...">` with the command to answer. Works for any program in a tab.
- A finished agent with a background shell: Herdr reports `working` with the message "N shell still running"; `crew status` lists those terminals and the mods draw a shell icon instead of the spinner.
- `mods/crew-tabs`, `mods/crew-side`, `mods/crew-ghost`: the tab drag. See the recipe at https://github.com/ascendedent/herdr-tab-drag for how it works; here the drop runs `crew tab <tab id> <space id>` and a release anywhere runs `crew tabdrop <tab id>`.
- `crew` (bash, `jq`, `perl`): the commands. Data in `~/.config/herdr-crew`: `prompts/<id>.md` and `<id>.name`, `roster.md` with one `Window "<GROUP>":` section per group, and one `N-<group>.tabs` file per group with a line `title: <name>;; workdir: <folder>;; command: <data>/start <id>` per agent.
- `start`: runs `claude -n "<name>" "<prompt>"`, and when it exits offers a fresh one from the rewritten prompt.
- `claude/commands/handoff.md`, `claude/commands/crew.md`: the Claude Code commands. `claude/hooks/roster-sync.sh`: a `UserPromptSubmit` hook that prints `roster.md` to a session once, and again when it changes.
- Herdr commands used: `tab.new`, `space.new`, `tab.rename`, `tab.close`, `tab.select`, `space.select`, `pane.focus`, `terminal.park`, `layout.set`, `layout.resize`, `app.settings`; `hc get`, `hc label`, `hc send`.
- Runs programs: `crew`, and from it `herdr-app`, `hc`, `jq`, `perl`, optionally `kdotool` and `ffmpeg`. No network access.

## Watch out

- The panel and the script find an agent's tab by its name. Rename agents with `crew rename` (or the panel), not by renaming the tab.
- An agent is "live" if a running Claude Code process has that session name, read from `~/.claude/sessions/*.json`. Other agent programs are not supported.
- Hand off and restart depends on the `/handoff` command being installed and on the agent rewriting its prompt file; the script watches that file's modification time.
- Herdr has no multi-window mode: `crew window N` starts a second copy of the app with `HERDR_APP_HOME=~/.config/herdr-app-N`, a copy of the first one's settings. `crew mods` installs into all of them.
- Every window plays notification sounds, so the script mutes all but window 1.
- Moving a tab to another space is `terminal.park`, then `hc label herdr.space/herdr.tab` once the core has dropped the old label, then `tab.rename`. Relabelling without parking is ignored.
- Raising a window and finding the window under the pointer use `kdotool` (KDE). Without it both do nothing, quietly.
- Linux only; Herdr 0.1.21.

## Done when

- `crew init` on a machine with no data makes the folder, one group `main`, and installs the mods and layout; `herdr-app status` shows no errors after switching to the `crew` layout.
- An agent's program is the file `prompts/<id>.app` (`codex` or `grok`; none means Claude Code). `start` runs that program with the handoff as its first prompt. Codex and Grok get no Claude Code hooks or commands, so `crew add` appends a section to their prompt: where the roster is, how to use `crew tell`, and how to hand off (rewrite the prompt file, or leave `.crew-handoff-<id>.md` in the working folder when the program may not write outside it; `start` and `crew rotate` move it into place). `crew rotate` asks them in words, waits for the new handoff, closes the tab and opens a fresh one. Codex is started with `--sandbox workspace-write --add-dir <prompts folder>`: in a folder it does not trust it is otherwise read-only and refuses `--add-dir`.
- `crew add` opens a tab named after the agent in its group's space, and the panel lists it under its group within a few seconds.
- Dragging an agent's tab onto another group's space moves the tab, its line in `roster.md` and its line between the `.tabs` files.
- `crew rename`, `crew move`, `crew split 1x2 <a> <b>`, `crew split off` and `crew retire` each do what their line in `crew` (run with no arguments) says.
- `herdr-app check` passes for all six mods.
