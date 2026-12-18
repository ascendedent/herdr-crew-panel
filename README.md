# herdr-crew

A crew of named coding agents in [Herdr](https://herdr.dev) (Claude Code, Codex or Grok, mixed as you like), with a panel to run them.

Each agent has a name, a folder, a one-line "what it owns" and a continuation prompt. An agent rewrites its own prompt with `/handoff`; a fresh session then starts from it under the same name, so other agents keep messaging the same name. A roster says who handles what, and a hook shows it to every session whenever it changes.

![The Crew panel beside a split view of a Codex and a Grok agent, with three agents ticked for a bulk hand off](preview.png)

*The panel on the right: groups, each agent's state, tick boxes with "Hand off selected", and the split view shapes. Left of it, two agents side by side with their names above them.*

| Adding an agent: pick its group and its program | Dragging a tab into the split: the shadow shows where it lands |
| --- | --- |
| ![New agent form with Claude Code, Codex and Grok](add-agent.png) | ![A tab dragged over the split view with a drop shadow](drag-split.png) |

## What you get

- **The Crew panel** (`mods/crew`, `mods/crew-form`): agents by group with their status ("needs you", "update", working, idle), Go to, Open, hand off and restart, rename, retire, move to another group, a split view of 2 to 4 agents, and sound and pop-up settings.
- **Drag a tab onto the terminal area** to split: a shadow shows where it will land. Layouts: two side by side or stacked, three columns, three rows, two and one, or a grid of four. Each terminal gets its name above it: drag the name to move it to another slot, drag it up to the tab bar or press its x to take it out; tabs not in the split stay in the bar to drag or click in; the Split view chip, or Off in the panel, goes back to tabs.
- **Drag a tab onto a space** to move it there; the tab follows the pointer (`mods/crew-tabs`, `mods/crew-side`, `mods/crew-ghost`). An agent's tab takes its roster line and group with it.
- **Several Herdr windows on the same agents** (`crew window`, `crew windows`): one window per group if you like. Go to, the Agents list and pop-ups show an agent in the window that already has its space up. On KDE you can also drop a dragged tab on another window.
- **`crew`**: the script every button runs. `crew` alone lists its commands.
- **Auto mode for every agent** (off unless you ask): `touch ~/.config/herdr-crew/auto` and each agent opens in its program's automatic mode (Claude Code and Grok: auto; Codex: automatic approval review), whatever the folder's own settings say.
- **Folders that hold to their owner**: `crew own "<name>" <folder>` makes that folder writable by that agent only. Another agent that tries is refused and told to send the owner what it needs. `crew own` lists them, `crew disown <folder>` lifts it. Needs the `owner-guard` hook (`crew init` prints the line to add).
- **Hand off several at once**: tick agents (or "Select all", or a group's box) and press "Hand off selected", or "Hand off all" on a group. Each asks once more before it restarts anything; busy agents are left alone.
- **Codex and Grok agents too**: pick the program in the New agent form, or as the last word of `crew add`. They get the roster and `crew tell` explained in their first prompt, and hand off and restart like the rest.
- **Messages between agents of any kind** (`crew tell "<name>" "<message>"`): typed into the other agent's terminal by Herdr, stamped with who sent it and how to answer. Works for Codex, Grok or anything else in a tab, not only Claude.
- **"Copied" at the mouse**: highlight text in a terminal and Herdr copies it; a small "✓ Copied" pill pops up beside the pointer (`mods/crew-copied`, opened by `mods/crew-tabs`).
- **`/handoff` and `/crew`** commands for Claude Code, and the roster hook (`claude/`).

## Install

Needs Herdr 0.1.21 or later, Claude Code, `jq` and `perl`, on Linux. Codex and Grok are optional: install the ones you want agents to run.

```sh
git clone https://github.com/ascendedent/herdr-crew-panel ~/herdr-crew
~/herdr-crew/crew init
```

`init` makes the data folder (`~/.config/herdr-crew`), links `crew` into `~/.local/bin`, copies `/handoff` and `/crew` into `~/.claude/commands` (never over a file you already have) and installs the mods and the Crew layout. It then prints the two steps that are yours: switch Herdr to the Crew layout, and add the roster hook to `~/.claude/settings.json`.

Then press **+ Agent** in the panel, or:

```sh
crew group web                                    # another group, if you want one
crew add "Site copy" ~/code/site "marketing pages and copy" web
crew add "Reviewer" ~/code/site "code review" web codex   # or grok; the default is Claude Code
```

After pulling a new version, run `crew mods`.

## Your data

`~/.config/herdr-crew` holds `prompts/<id>.md` and `.name` per agent, `roster.md`, one `N-<group>.tabs` file per group and `start`, the launcher. It may be a symlink to wherever you keep it. A `template.md` there replaces the first prompt new agents get; `{name}`, `{folder}` and `{owns}` are filled in.

## Limits

- Linux only. Built around Claude Code: the roster hook and the `/handoff` and `/crew` commands are Claude Code's, and outside Herdr only Claude Code agents are seen as running (it reads Claude's session files). Codex and Grok agents get the roster and the hand off explained in their first prompt instead.
- Each extra Herdr window is a second copy of the app with its own settings folder (`~/.config/herdr-app-2`, ...). Herdr has no multi-window mode of its own yet.
- Bringing another window to the front and dropping a tab on another window need KDE's `kdotool`. Elsewhere those two quietly do nothing.
- The "needs me only" sound setting needs `ffmpeg`.
- `crew-tabs`, `crew-side` and `crew-toast` are copies of Herdr's own mods and do not follow its updates.
- A split tab cannot be dragged to another space.
- The "Copied" pill shows once a selection has stopped changing for 0.6 s (mods get no copy event), so a drag held still can show it early. It assumes Herdr's `copy_on_select` is on (the default).

Only the drag and drop, without the crew: [herdr-tab-drag](https://github.com/ascendedent/herdr-tab-drag).

Apache-2.0. Three of the mods are modified copies of Herdr's own; see [NOTICE](NOTICE).
