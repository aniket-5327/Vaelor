#!/usr/bin/env bash
# Stop hook — runs when the agent's execution loop is about to terminate.
#
# CONTRACT: must emit JSON on stdout. `{"decision": "continue"}` would BLOCK
# the agent from stopping and force it back into the loop; anything else lets
# it stop. This hook only records state, so it always allows the stop.
#
# It previously printed a human-readable git summary to stdout in the belief
# that it would reach the agent's context. It does not — Stop output is parsed
# as protojson, so that text caused an unmarshal error and the hook was logged
# as failed on every run. Context injection is only possible from
# PreInvocation (see pre-invocation-context.sh).
set -uo pipefail

REPO="C:/Dev/Vaelor"
cd "$REPO" 2>/dev/null || { echo '{}'; exit 0; }

# Record end-of-session repo state to a file for later inspection. Kept because
# it is genuinely useful forensically, even though it cannot be injected.
{
  echo "=== session end $(date -u +%Y-%m-%dT%H:%M:%SZ) ==="
  git status --short 2>/dev/null
  git diff --stat 2>/dev/null
} >> "$REPO/.agents/hook-execution.log" 2>/dev/null

echo '{}'
exit 0
