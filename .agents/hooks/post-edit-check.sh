#!/usr/bin/env bash
# Fires automatically after every file write/edit (see .agents/hooks.json).
# Runs on EVERY edit, so keep this fast — a full Gradle build here would make
# every single edit take minutes. Its output is fed back into the agent's
# context, so this is what makes "I ran tsc and it's clean" an actual fact
# instead of a claim: the check runs whether or not the agent remembers to.
set -uo pipefail
cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)" || exit 0

CHANGED="$(git diff --name-only 2>/dev/null; git diff --cached --name-only 2>/dev/null; git status --porcelain 2>/dev/null | awk '{print $2}')"

if echo "$CHANGED" | grep -qE '\.tsx?$'; then
  echo "--- [hook] npx tsc --noEmit ---"
  npx tsc --noEmit 2>&1 | tail -40
fi

if echo "$CHANGED" | grep -qE '^android/'; then
  echo "[hook] ANDROID FILE CHANGED (android/...)."
  echo "[hook] npm run build / tsc --noEmit do NOT validate Java/Gradle/manifest changes."
  echo "[hook] Before claiming this is done, run a REAL Gradle build and show its actual output:"
  echo "[hook]   ./gradlew :app:compileDebugJavaWithJavac"
  echo "[hook]   ./gradlew :app:assembleRelease   (also required if the change is release-only, e.g. minifyEnabled, signing, ProGuard)"
  echo "[hook] Debug succeeding proves nothing about release — different manifest, different R8 behavior."
fi

if echo "$CHANGED" | grep -qE '^firestore\.rules$'; then
  echo "[hook] firestore.rules CHANGED."
  echo "[hook] Before deploying: dry-run first (firebase deploy --only firestore:rules --dry-run),"
  echo "[hook] and state explicitly what happens to EVERY existing document shape under the new rules —"
  echo "[hook] not just the one case this edit was meant to fix."
fi

exit 0
