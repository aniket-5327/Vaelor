#!/usr/bin/env bash
# PreToolUse hook — runs BEFORE a shell command executes (see .agents/hooks.json).
#
# Hard-blocks (well: forces a human confirmation prompt on) the specific
# actions that already caused real damage in this repo when Antigravity took
# them on its own: pushing straight to origin/main without asking (confirmed
# in transcript_full.jsonl, step 138-140, 2026-07-31 — it committed AND pushed
# in the same unattended run), and the general class of irreversible commands
# CLAUDE.md's "Git Safety Protocol" and the system-level safety rules already
# name (force-reset, force-clean, rm -rf, firebase deploy).
#
# Tool name/arg field verified empirically (see debug-pretooluse-dump.sh,
# 2026-08-02) — NOT guessed. A real run_command call's stdin payload is:
#   {"toolCall":{"name":"run_command","args":{"CommandLine":"...","Cwd":"..."}}}
#
# Decision contract (HOOKS_SCHEMA.md): PreToolUse must print exactly
# {"decision":"allow"|"deny"|"ask"|"force_ask"} — nothing else. No "reason"
# field is documented, and this repo has already been bitten once by
# undocumented-field protojson unmarshal failures, so we don't risk it here.
#
# Uses "deny", not "ask": live-tested "ask" first (2026-08-02) and it did NOT
# block anything — hook-execution.log proves the hook fired, matched, and
# returned {"decision":"ask"} for a real `git push`, and Antigravity ran the
# command anyway. So despite HOOKS_SCHEMA.md's table (built from the public
# docs page, already known to be unreliable) listing "ask" as a real block,
# it is advisory-only in this build. "deny" is the only value confirmed to
# actually stop execution. WHY is written to .agents/.pending-verification,
# so the next PreInvocation surfaces it via the already-verified injection
# channel — the model at least finds out it was blocked and why, one turn
# later, even though there's no live "approve/deny" prompt to the human.
set -uo pipefail

REPO="C:/Dev/Vaelor"
PENDING="$REPO/.agents/.pending-verification"
LOG="$REPO/.agents/hook-execution.log"

PAYLOAD="$(timeout 3 cat - 2>/dev/null || true)"

RESULT="$(printf '%s' "$PAYLOAD" | python -c "
import sys, json
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass
try:
    d = json.load(sys.stdin)
except Exception:
    print('')
    sys.exit(0)
tc = d.get('toolCall') or {}
if tc.get('name') != 'run_command':
    print('')
    sys.exit(0)
print((tc.get('args') or {}).get('CommandLine', '') or '')
" 2>/dev/null || true)"

if [ -z "$RESULT" ]; then
  echo '{"decision":"allow"}'
  exit 0
fi

CMD="$RESULT"

# Case-insensitive substring/regex match against the full command line so
# chained commands (&&, ;, |) are still caught.
MATCH=""
if echo "$CMD" | grep -qiE 'git[[:space:]]+push'; then
  MATCH="git push (pushes to a remote — needs a human decision every time, not just the first)"
elif echo "$CMD" | grep -qiE 'firebase[[:space:]]+deploy|firebase-tools.*deploy|firebase[[:space:]]+firestore:delete'; then
  MATCH="firebase deploy / firestore:delete (touches live production rules, hosting, functions, or data)"
elif echo "$CMD" | grep -qiE 'git[[:space:]]+reset[[:space:]]+--hard'; then
  MATCH="git reset --hard (discards uncommitted work irreversibly)"
elif echo "$CMD" | grep -qiE 'git[[:space:]]+clean[[:space:]]+-[a-z]*f'; then
  MATCH="git clean -f (deletes untracked files irreversibly)"
elif echo "$CMD" | grep -qiE 'git[[:space:]]+(checkout|restore)[[:space:]]+(--[[:space:]])?\.'; then
  MATCH="git checkout/restore . (discards uncommitted work)"
elif echo "$CMD" | grep -qiE 'rm[[:space:]]+-rf|remove-item.*(-recurse.*-force|-force.*-recurse)'; then
  MATCH="rm -rf / Remove-Item -Recurse -Force (irreversible delete)"
elif echo "$CMD" | grep -qiE 'del[[:space:]].*(/s|/S).*(/q|/Q)|del[[:space:]].*(/q|/Q).*(/s|/S)'; then
  MATCH="del /s /q (recursive irreversible delete)"
fi

if [ -n "$MATCH" ]; then
  {
    echo "GUARDRAIL: a run_command call was intercepted and requires your confirmation before Antigravity proceeds."
    echo "Command: $CMD"
    echo "Matched rule: $MATCH"
  } >> "$PENDING" 2>/dev/null
  echo "$(date '+%Y-%m-%d %H:%M:%S') PreToolUse DENY: $CMD  [$MATCH]" >> "$LOG" 2>/dev/null
  echo '{"decision":"deny"}'
  exit 0
fi

echo '{"decision":"allow"}'
exit 0
