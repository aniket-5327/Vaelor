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

# The slow ones run detached so this hook can return immediately.
#
# SINGLE-FLIGHT, ADDED 2026-08-04 AFTER THIS HOOK COOKED THE MACHINE TWICE.
# Detaching alone was not enough. `npx tsc --noEmit` takes ~39s here and an
# agent edits far faster than that, so every edit spawned another compiler on
# top of the ones still running. Measured during the second freeze: SEVEN
# concurrent `npx tsc --noEmit`, 300-471 MB each, ~2.5 GB on a machine with
# 7.4 GB usable, CPU pinned at 100%, 94 C, screen frozen, session lost.
#
# The lock below guarantees at most ONE type check at a time. If an edit lands
# while one is running, the DIRTY flag makes the in-flight worker loop once
# more when it finishes, so the final state is always checked — a skipped
# check would be worse than a slow one. Stale locks are cleared by PID, so a
# killed worker cannot wedge this permanently.
#
# Do not "simplify" this back to a bare `&`. That is what it was.
# THE LOCK IS A DIRECTORY, AND THE PARENT CREATES IT, ON PURPOSE.
# A first attempt at this fix used a PID file written by the child, and it made
# things worse — 12 concurrent compilers from 6 hook fires, 6.98 GB. Two
# reasons, both worth not repeating:
#   1. `$$` inside `( ... ) &` is the PARENT's pid, not the subshell's. The
#      parent exits as soon as the hook returns, so the liveness check saw a
#      dead pid and cleared the lock every single time. ($BASHPID is the
#      subshell's, but that alone would not have fixed it — see 2.)
#   2. Time-of-check to time-of-use. The parent tested for the lock while the
#      child created it asynchronously, so rapid fires all passed the test
#      before any child had written anything.
# `mkdir` fails atomically when the directory exists, with no window between
# testing and taking. That is the whole reason it is a directory.
TSC_LOCKDIR="$REPO/.agents/.tsc-check.lock.d"
TSC_DIRTY="$REPO/.agents/.tsc-check.dirty"

if echo "$CHANGED" | grep -qE '\.tsx?$'; then
  # Release a lock whose worker died (killed process, machine reset mid-run).
  # 5 minutes is ~8x the measured 39s run, so this can only fire on a corpse.
  if [ -d "$TSC_LOCKDIR" ] && [ -n "$(find "$TSC_LOCKDIR" -maxdepth 0 -mmin +5 2>/dev/null)" ]; then
    rm -rf "$TSC_LOCKDIR"
  fi

  if mkdir "$TSC_LOCKDIR" 2>/dev/null; then
    (
      # Loop rather than spawn: re-run only if edits landed while we worked,
      # so the final state is always checked without ever running two at once.
      while : ; do
        rm -f "$TSC_DIRTY"
        node scripts/generate-legal-content.mjs >/dev/null 2>&1 || true
        TSC_OUT="$(npx tsc --noEmit 2>&1 || true)"
        if [ -n "$TSC_OUT" ]; then
          {
            echo "TYPE ERRORS present after a recent edit (npx tsc --noEmit):"
            echo "$TSC_OUT" | head -25
          } >> "$PENDING" 2>/dev/null
        fi
        [ -f "$TSC_DIRTY" ] || break
      done
      rm -rf "$TSC_LOCKDIR"
      rm -f "$TSC_DIRTY"
    ) </dev/null >/dev/null 2>&1 &
    disown 2>/dev/null || true
  else
    # A check is already in flight. Mark the tree dirty and spawn nothing.
    : > "$TSC_DIRTY"
  fi

  # ESLint on the CHANGED files only — catches what tsc cannot see: unused
  # bindings, conditionally-called hooks, dead assignments, rethrows that drop
  # their cause. All eight react-hooks/rules-of-hooks violations fixed on
  # 2026-08-03 were invisible to both tsc and vite build.
  #
  # ERRORS ONLY, deliberately. As of 2026-08-03 `npx eslint .` reports 0 errors
  # and 11 warnings, so any error here is one the current edit introduced —
  # zero false positives by construction. Including the 11 standing warnings
  # would replay the same noise after every single edit, and a check that cries
  # wolf gets ignored (see 61f2e57, a guardrail reverted for being annoying).
  # If the error baseline ever stops being zero, this signal degrades — keep it
  # at zero rather than relaxing the filter.
  # Same single-flight treatment as tsc above, same reason. eslint is cheaper
  # but it is another node process per edit, and it was stacking alongside the
  # compilers during both freezes.
  ES_LOCKDIR="$REPO/.agents/.eslint-check.lock.d"
  if [ -d "$ES_LOCKDIR" ] && [ -n "$(find "$ES_LOCKDIR" -maxdepth 0 -mmin +5 2>/dev/null)" ]; then
    rm -rf "$ES_LOCKDIR"
  fi

  if mkdir "$ES_LOCKDIR" 2>/dev/null; then
    (
      ES_FILES="$(printf '%s\n' "$CHANGED" | grep -E '\.tsx?$' | grep -vE '^(android|dist|node_modules|scratch|public)/' | head -20)"
      if [ -n "$ES_FILES" ]; then
        # shellcheck disable=SC2086
        ES_OUT="$(npx eslint --quiet $ES_FILES 2>&1 || true)"
        if [ -n "$ES_OUT" ]; then
          {
            echo "LINT ERRORS introduced by a recent edit (npx eslint --quiet on the changed files):"
            echo "$ES_OUT" | head -25
            echo "The baseline is zero errors, so these are new. Fix them or say explicitly why they are acceptable — do not report the work as done while they stand."
          } >> "$PENDING" 2>/dev/null
        fi
      fi
      rm -rf "$ES_LOCKDIR"
    ) </dev/null >/dev/null 2>&1 &
    disown 2>/dev/null || true
  fi

  # Vitest on the whole suite — the only check here that can catch a WRONG
  # ANSWER rather than a malformed one. tsc and eslint both pass happily on
  # `loadCachedTemplates() ?? []`, which is the exact line that erased a paying
  # customer's templates: correct types, correct syntax, destroys user data.
  # The suite is the machine-checkable form of "never derive a write from a
  # read that failed" (src/utils/templates.test.ts).
  #
  # Measured 1.9s wall for the full run on this machine, versus ~39s for tsc.
  # Detached anyway, for the reason in this file's header — a hook blocks the
  # agent loop, and 1.9s after every single edit is a tax paid all day. Same
  # directory-lock single-flight as above; do not replace it with a bare `&`.
  TEST_LOCKDIR="$REPO/.agents/.vitest-check.lock.d"
  if [ -d "$TEST_LOCKDIR" ] && [ -n "$(find "$TEST_LOCKDIR" -maxdepth 0 -mmin +5 2>/dev/null)" ]; then
    rm -rf "$TEST_LOCKDIR"
  fi

  if mkdir "$TEST_LOCKDIR" 2>/dev/null; then
    (
      # `npm test` is `vitest run` — single run, never a watcher. A watcher
      # started from a detached hook would survive the session and never exit.
      if ! TEST_OUT="$(npm test 2>&1)"; then
        {
          echo "TESTS FAILING after a recent edit (npm test):"
          # The failure block is what matters; the pass list is noise.
          echo "$TEST_OUT" | grep -E "FAIL|AssertionError|Expected|Received|✕|×|Tests +[0-9]+ failed" | head -25
          echo "These tests encode real incidents from this repository, not style preferences. Fix the code, not the test. If you believe a test is genuinely wrong, say so explicitly and stop — do not edit it and report the work as done."
        } >> "$PENDING" 2>/dev/null
      fi
      rm -rf "$TEST_LOCKDIR"
    ) </dev/null >/dev/null 2>&1 &
    disown 2>/dev/null || true
  fi
fi

echo '{}'
exit 0
