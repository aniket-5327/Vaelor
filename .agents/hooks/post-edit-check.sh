#!/usr/bin/env bash
# PostToolUse hook — runs after every file edit (see .agents/hooks.json).
#
# CONTRACT (from Antigravity's own embedded docs — see HOOKS_SCHEMA.md):
# PostToolUse MUST print a JSON object to stdout, and it expects exactly `{}`.
# There is NO way to inject anything into the model's context from this event.
# Anything printed here that isn't JSON causes a protojson unmarshal error and
# the hook is logged as failed.
#
# So this hook does the WORK (runs tsc, flags risky paths) and writes its
# findings to a state file. The PreInvocation hook (pre-invocation-context.sh)
# is what actually delivers those findings into the model's context before its
# next turn. Splitting it this way is not a stylistic choice — it is the only
# arrangement the hook contract allows.
set -uo pipefail

REPO="C:/Dev/Vaelor"
PENDING="$REPO/.agents/.pending-verification"

cd "$REPO" 2>/dev/null || { echo '{}'; exit 0; }

CHANGED="$(git status --porcelain 2>/dev/null | awk '{print $2}' || true)"

# Accumulate findings; the PreInvocation hook drains this file.
{
  if echo "$CHANGED" | grep -qE '\.tsx?$'; then
    TSC_OUT="$(npx tsc --noEmit 2>&1 || true)"
    if [ -n "$TSC_OUT" ]; then
      echo "TYPE ERRORS present after your last edit (npx tsc --noEmit):"
      echo "$TSC_OUT" | head -25
    fi
  fi

  if echo "$CHANGED" | grep -qE '^android/'; then
    echo "android/ was modified. npm run build and tsc do NOT validate Java/Gradle/manifest changes. Before claiming done, run ./gradlew :app:compileDebugJavaWithJavac, and ./gradlew :app:assembleRelease if the change is release-only (minifyEnabled, signing, ProGuard). Debug passing proves nothing about release."
  fi

  if echo "$CHANGED" | grep -qE '^firestore\.rules$'; then
    echo "firestore.rules was modified. Dry-run before deploying (firebase deploy --only firestore:rules --dry-run) and state what happens to EVERY existing document shape under the new rules, not just the case this edit targeted."
  fi
} >> "$PENDING" 2>/dev/null

# Required by the contract. Must be the ONLY thing on stdout.
echo '{}'
exit 0
