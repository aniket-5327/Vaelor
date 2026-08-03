#!/usr/bin/env bash
# PostToolUse hook — runs after every file edit (see .agents/hooks.json).
#
# CONTRACT (see HOOKS_SCHEMA.md): must print exactly `{}` to stdout, and has NO
# way to inject anything into the model's context. pre-invocation-context.sh is
# what delivers these findings to the model.
#
# WHY THE CHECK RUNS DETACHED: hooks run SYNCHRONOUSLY and block the agent loop,
# and `npx tsc --noEmit` on this project measured 39s — well over the hook
# timeout, so Antigravity killed the process mid-run every time (logged as
# `post-tool hook failed: exit status 1`). Raising the timeout would instead
# freeze the agent for 39 seconds after every single edit. Detaching gives both:
# the hook returns instantly, and the result lands in the state file whenever
# it's ready for the next PreInvocation to pick up. The cost is that a finding
# may surface one turn later than the edit that caused it — acceptable, since
# the alternative is it never surfacing at all.
set -uo pipefail

REPO="C:/Dev/Vaelor"
PENDING="$REPO/.agents/.pending-verification"

cd "$REPO" 2>/dev/null || { echo '{}'; exit 0; }

CHANGED="$(git status --porcelain 2>/dev/null | awk '{print $2}' || true)"

# Fast, synchronous checks (pure string matching, no subprocess) go inline.
{
  if echo "$CHANGED" | grep -qE '^android/'; then
    echo "android/ was modified. npm run build and tsc do NOT validate Java/Gradle/manifest changes. Before claiming done, run 'npm run android:compile', and 'npm run android:release' if the change is release-only (minifyEnabled, signing, ProGuard). Debug passing proves nothing about release. Run these from the repo root in any shell — do NOT invoke ./gradlew directly, it is in android/ and needs JAVA_HOME, which is why this step was previously skipped."
  fi

  if echo "$CHANGED" | grep -qE '^firestore\.rules$'; then
    echo "firestore.rules was modified. Dry-run before deploying (firebase deploy --only firestore:rules --dry-run) and state what happens to EVERY existing document shape under the new rules, not just the case this edit targeted."
  fi
} >> "$PENDING" 2>/dev/null

# The slow one runs detached so this hook can return immediately.
if echo "$CHANGED" | grep -qE '\.tsx?$'; then
  (
    TSC_OUT="$(npx tsc --noEmit 2>&1 || true)"
    if [ -n "$TSC_OUT" ]; then
      {
        echo "TYPE ERRORS present after a recent edit (npx tsc --noEmit):"
        echo "$TSC_OUT" | head -25
      } >> "$PENDING" 2>/dev/null
    fi
  ) </dev/null >/dev/null 2>&1 &
  disown 2>/dev/null || true
fi

echo '{}'
exit 0
