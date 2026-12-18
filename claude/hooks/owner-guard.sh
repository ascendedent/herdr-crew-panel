#!/bin/bash
# PreToolUse hook (Edit|Write|MultiEdit|NotebookEdit): refuse a write to a path that another crew agent owns.
# Why: the roster only asks agents to stay out of each other's areas; this makes the listed folders hold.
# owns.tsv (written by `crew own`): <agent id><TAB><path, * allowed>. The longest matching path decides the owner.
d="${CREW_DATA:-${XDG_CONFIG_HOME:-$HOME/.config}/herdr-crew}"; o="$d/owns.tsv"
[ -s "$o" ] || exit 0
in=$(cat)
f=$(jq -r '.tool_input.file_path // .tool_input.notebook_path // empty' <<<"$in" 2>/dev/null); [ -n "$f" ] || exit 0
[[ "$f" = /* ]] || f="$(jq -r '.cwd // empty' <<<"$in")/$f"
f=$(realpath -m -- "$f")
best=; who=
while IFS=$'\t' read -r id pat; do
  [ -n "$pat" ] || continue
  # shellcheck disable=SC2053  # $pat is a pattern on purpose
  if [[ "$f" == $pat || "$f" == $pat/* ]] && [ ${#pat} -gt ${#best} ]; then best=$pat; who=$id; fi
done < "$o"
[ -n "$who" ] || exit 0
owner=$(cat "$d/prompts/$who.name" 2>/dev/null); [ -n "$owner" ] || exit 0  # the owner is gone: nothing to guard
sid=$(jq -r '.session_id // empty' <<<"$in")
me=$(jq -r --arg s "$sid" 'select(.sessionId==$s)|.name // empty' "$HOME"/.claude/sessions/*.json 2>/dev/null | head -1)
[ "$me" != "$owner" ] || exit 0
jq -n --arg r "This path belongs to the agent \`$owner\` ($best). Do not write it, and do not draft its contents somewhere else for later: send \`$owner\` what you need and why (SendMessage, or crew tell \"$owner\" \"...\") and let it do the work." \
  '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'
