#!/bin/bash
# UserPromptSubmit hook: show a session the agent roster once, and again whenever roster.md changes.
# Why: every agent learns who handles what without anyone messaging (and waking) it.
r="${CREW_DATA:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-crew}/roster.md"
[ -f "$r" ] || exit 0
sid=$(jq -r '.session_id // empty' 2>/dev/null | tr -cd 'A-Za-z0-9_-'); [ -n "$sid" ] || exit 0
s="${XDG_STATE_HOME:-$HOME/.local/state}/crew-roster-seen"; mkdir -p "$s" || exit 0
h=$(sha1sum < "$r")
[ "$(cat "$s/$sid" 2>/dev/null)" = "$h" ] && exit 0
echo "$h" > "$s/$sid"
find "$s" -type f -mtime +30 -delete 2>/dev/null
echo "Current agent roster (replaces any earlier copy; it says who to message for what):"
cat "$r"
