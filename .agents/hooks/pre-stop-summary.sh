#!/usr/bin/env bash
# Fires when the agent is about to finish responding (see .agents/hooks.json).
# Injects the REAL, current git state into context right before any final
# summary gets written, so "here's what I changed" is grounded against what
# is actually on disk — not against what the agent intended or remembers doing.
set -uo pipefail

# Ground-truth proof of execution — see post-edit-check.sh for why this is
# the only reliable way to confirm this hook actually ran.
echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) pre-stop-summary.sh fired (cwd=$(pwd), pid=$$)" >> "C:/Dev/Vaelor/.agents/hook-execution.log"

cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)" || exit 0

echo "--- [hook] git status (ground truth before responding) ---"
git status --short

echo "--- [hook] git diff --stat (uncommitted changes) ---"
git diff --stat

echo "--- [hook] uncommitted files vs. what your summary should mention ---"
echo "[hook] Every file listed above that you are about to describe as 'done' needs its"
echo "[hook] actual verification command's output shown earlier in this response — not asserted."

exit 0
