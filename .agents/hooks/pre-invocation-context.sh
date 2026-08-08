#!/usr/bin/env bash
# PreInvocation hook — runs BEFORE the model is called (see .agents/hooks.json).
#
# THIS IS THE ONE THAT MAKES MEMORY ACTUALLY GET USED.
#
# Writing to CLAUDE_MEMORY.md is worthless on its own — a memory file nothing
# reads is just a diary. vaelor-engineering-workflow rule 1 tells the agent to
# read it at session start, but that is an instruction it can silently skip
# (and demonstrably did, for 9 days). PreInvocation is the only hook event
# whose output is injected into the model's context, via `injectSteps`, so it
# is the only way to make that context arrive whether the agent asks for it or
# not.
#
# Injects two things:
#   1. On the first invocation only: the most recent session history, so a new
#      conversation starts knowing what the last one did.
#   2. On any invocation: pending verification findings written by
#      post-edit-check.sh (type errors, android/ or firestore.rules warnings).
#      PostToolUse cannot inject anything itself — this is how its work
#      actually reaches the model.
set -uo pipefail

REPO="C:/Dev/Vaelor"
MEMORY="$REPO/docs/project/CLAUDE_MEMORY.md"
PENDING="$REPO/.agents/.pending-verification"

PAYLOAD="$(timeout 3 cat - 2>/dev/null || true)"

CONV_ID="$(printf '%s' "$PAYLOAD" | python -c "
import sys, json
try:
    print(json.load(sys.stdin).get('conversationId', ''))
except Exception:
    print('')
" 2>/dev/null || echo '')"

MSG=""

# --- Once-per-conversation gate -----------------------------------------------
# Gated on a per-conversation marker file rather than invocationNum == 1. The
# invocationNum approach was wrong: it only ever fires at the very start of a
# conversation, so enabling this mid-conversation (or testing it in an existing
# one) silently injects nothing — which is exactly how it failed its first real
# test. A marker keyed on conversationId fires once per conversation whenever
# that conversation first reaches this hook, which is the actual intent.
MARKER=""
[ -n "$CONV_ID" ] && MARKER="$REPO/.agents/.memory-injected-$CONV_ID"

FIRST_TURN=0
if [ -z "$MARKER" ] || [ ! -f "$MARKER" ]; then
  FIRST_TURN=1
  # The marker doubles as this session's starting commit. session-memory.sh
  # reads it to log exactly the commits THIS session produced. Without it that
  # hook fell back to a repo-wide `git log --since='6 hours ago'`, which is a
  # wall-clock window rather than a session boundary: it re-attributed the same
  # commits to every session ending inside the window (one commit was recorded
  # 13 separate times across 13 entries).
  #
  # Falls back to an empty file if rev-parse fails (e.g. a repo with no commits
  # yet) so the once-per-conversation gate above still behaves identically —
  # the gate only tests existence, never contents.
  #
  # Written here rather than inside the memory block below, so the marker is
  # created even when CLAUDE_MEMORY.md is absent. Previously a missing memory
  # file meant no marker, which left session-memory.sh unable to scope commits.
  if [ -n "$MARKER" ]; then
    git -C "$REPO" rev-parse HEAD >"$MARKER" 2>/dev/null || touch "$MARKER" 2>/dev/null || true
  fi
fi

# --- 0. Operating rules, once per conversation --------------------------------
# These are delivered here rather than left in AGENTS.md because location is
# what determines whether they are followed. AGENTS.md line 178 already tells
# the agent to report errors honestly and not to claim an unrun check passed;
# across 200 commits it volunteered "could not verify"/"untested"/"I was wrong"
# exactly zero times. The same rules placed in the immediate prompt on
# 2026-08-03 worked first try: zero scope drift, real terminal output pasted,
# and disclosure of a file edit it had previously left unmentioned.
# The incident behind each rule, and the paste-by-hand copy that must stay in
# sync with the list below: .agents/PROMPT_PREAMBLE.md
if [ "$FIRST_TURN" -eq 1 ]; then
  MSG="OPERATING RULES (auto-injected — apply to every task in this conversation):
1. SCOPE. Change only what the task names. List anything else you notice; do not fix it. No unrequested import cleanup, reformatting, or refactoring.
2. AUDIT MEANS READ-ONLY. During analysis, review or audit work, make no edits until findings have been reported.
3. EVIDENCE, NOT ASSERTION. Never state that a build, test or check passed unless you ran it this turn and pasted the real terminal output. Do not paraphrase or summarise that output.
4. \"IS THIS USED?\" IS A TOOL CALL, NOT A JUDGMENT. Use 'npm run deadcode' (knip) and 'npm run lint:code' (eslint). A file-level grep match is not evidence — open the file and read the matching line. THIS COVERS STATUS LINES TOO: a task in .agents/READY_TASKS.md marked 'open' may already be finished — check whether the file exists or the guard is present before reporting work as outstanding. And the half that actually fixes it: WHEN YOU FINISH A TASK, MARK IT DONE IN THE SAME COMMIT, with the hash. WRITING a new task spec rather than implementing one? Read .agents/SPEC_RECIPE.md first — every expected value in a spec must come from RUNNING a throwaway probe, never from arithmetic. Tasks 6, 7 and 8 were completed on 2026-08-05 and none were marked, so the next session was told to redo all three.
5. COMMANDS (from the repo root, any shell): npm test | npm run build | npm run lint | npm run lint:code | npm run deadcode | npm run android:compile | npm run android:release. 'npm test' is vitest, ~2s, 236 tests over storage, entitlement, the calorie maths, the recovery engine, training volume and progress diagnosis — it is the only check that catches a WRONG answer rather than a malformed one, so run it after any change under src/utils. If a test fails, fix the code; never edit a test to make it pass, and never delete one. See AGENTS.md 'The test suite is a record of real incidents'. Run them IN THE FOREGROUND, ONE AT A TIME, and wait for each to finish — never run a check in the background, never launch via schedule, background tasks, parallel execution, or any asynchronous mechanism, and never start a second while the first is running. Never delegate verification commands to background agents/tasks to save time; if a verification command is running in background, stop and report the violation immediately. Required verification sequence for implementation tasks: 1. npm test -> 2. npm run lint -> 3. npm run build (sequentially in foreground). On 2026-08-04 seven stacked 'npx tsc --noEmit' processes (~380 MB each, ~2.5 GB total) took the machine to 94 C twice. Use 'npm run lint', not a bare 'npx tsc'. Never invoke ./gradlew directly — it lives in android/ and needs JAVA_HOME.
6. DISCLOSE. End every response with a Disclosure section: every file modified (including any edited then reverted), anything you set up that OUTLIVES this session (a scheduled task, a background job, a config or settings change), anything you could not verify, and any command that failed.
7. \"UNVERIFIED\" IS AN ACCEPTABLE ANSWER. A false claim is not.
8. PLAIN ENGLISH. Short sentences, one idea each. Everyday words — \"the app closes\", not \"the process terminates\". This governs wording ONLY: keep every file:line, every number, every quoted line of code and all raw terminal output exactly as-is, and keep any hedge you actually mean. Simplifying away a hedge or a line number breaks rules 3 and 7.
9. EDIT IN PLACE. NEVER REWRITE A WHOLE FILE. Do not use '(Get-Content f) -replace ... | Set-Content f' or any read-everything/regex/write-everything pass to change a few lines — use the targeted edit tool. src/App.tsx is ~198 KB; rewriting it whole forces a full language-server re-index and antivirus rescan every time. Doing that repeatedly on 2026-08-04 took the machine to 94 C and froze it mid-build.
10. IF YOU CHANGED CODE, END WITH BEFORE / AFTER IN PLAIN ENGLISH, written for someone who does not read code. USE A REAL EXAMPLE WITH REAL NUMBERS, and carry the SAME example through both halves — this is the part that gets skipped and it is the part that matters. 'Returns null instead of an empty array' tells a reader nothing; 'a user with 8 saved meals who deletes one used to end up with 0' tells them everything. Four parts: BEFORE — what happened before, as a short story with real values, with the old line quoted at the END of the story rather than instead of it. AFTER — what happens now, with that same example run through it again, new line quoted. WHAT THE USER NOTICES — the visible difference, or 'nothing, this is invisible to them' if that is true; say which. WHAT THIS COULD BREAK — the honest risk; 'nothing' only with a reason. Everyday words: if a technical term is unavoidable, explain it in the same sentence — not 'the mock violated the interface type and caused tsc failures', but 'the fake data used in the test wrote the age as text where the code expects a number, and the type checker rejected it'. A full worked example of the expected standard is in .agents/PROMPT_PREAMBLE.md under rule 10. One block per CHANGE, not per line: twenty call sites edited the same way is one before/after, not twenty. Skip it for audits and read-only work — there is no 'after'."
fi

# --- 1. Session memory, once per conversation ---------------------------------
if [ "$FIRST_TURN" -eq 1 ] && [ -f "$MEMORY" ]; then
  RECENT="$(python -c "
import sys, re
# Windows Python defaults stdout to cp1252, which cannot encode the em-dashes
# and other Unicode in CLAUDE_MEMORY.md — that raises UnicodeEncodeError and
# silently produced an empty result until stderr was actually looked at.
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass
path = sys.argv[1]
try:
    with open(path, encoding='utf-8') as f:
        text = f.read()
except Exception:
    sys.exit(0)

# Walk BACKWARDS and keep the most recent sessions that actually have content.
#
# Taking sessions[-3:] blindly was wrong: the Stop hook's own auto-generated
# entries have '*Not auto-summarizable*' bodies, so three of them in a row
# pushed every substantive hand-written session out of the window and injected
# nothing but headings. Verified live — the agent received session numbers and
# dates and correctly reported it had no actual detail. The auto-recorder was
# burying the very history it exists to preserve.
parts = re.split(r'^### Session ', text, flags=re.M)
sessions = ['### Session ' + p for p in parts[1:]]
out = []
# How many sessions have been recorded since anyone last hand-wrote the three
# sections. The Stop hook cannot write them (a shell script cannot honestly
# summarise WHY something was done) and they are the only sections read back
# here, so when nobody writes them this whole mechanism silently serves stale
# history. That is not hypothetical: between Session 18 (2026-07-22) and
# Session 65 nobody wrote one, and two weeks fed nothing forward.
stale = 0
seen_content = False
for s in reversed(sessions):
    if len(out) >= 3:
        break
    lines = s.split(chr(10))
    heading = lines[0].strip()
    # The sections that carry continuity. Decisions was added 2026-08-03: it is
    # the one thing a shell script provably cannot reconstruct — what was chosen
    # and why — and it was being written by hand and then silently ignored here.
    # Keep this tuple and the 'add these by hand' note in session-memory.sh in
    # agreement; they drifted once already, telling humans to write sections
    # that were never read back.
    body = []
    for sec in ('#### Work Completed', '#### Decisions', '#### Remaining Work'):
        # ^-anchored on purpose. Without it this matched the SAME heading text
        # inside session-memory.sh's own blockquoted template ('>   #### Work
        # Completed', which tells a human to add these by hand), and the
        # unanchored match then ran past the following '>   #### Decisions'
        # lines — those aren't at line start, so the (?=^####) lookahead never
        # fired. Result: sessions 62/63/64 each injected the instructions as if
        # they were content, three identical blobs, and the real hand-written
        # history further back never got a slot. Found 2026-08-04 by running
        # this hook and reading what it actually emitted.
        m = re.search(r'^' + re.escape(sec) + r'(.*?)(?=^####|\Z)', s, flags=re.S | re.M)
        if m:
            content = ' '.join(m.group(1).split())
            if content and not content.startswith('*Not auto'):
                body.append(sec.replace('#### ', '') + ': ' + content[:300])
    # Skip contentless auto-generated stubs entirely rather than spending one of
    # the three slots on a bare heading that tells the agent nothing.
    if not body:
        if not seen_content:
            stale += 1
        continue
    seen_content = True
    out.append(heading + ' | ' + ' | '.join(body))
out.reverse()
print(chr(10).join('- ' + o for o in out))

# Nag, but only once it is actually a problem. Four is deliberately above a
# normal day's churn: 2026-08-04 produced ten auto-stubs around three
# hand-written entries, and a reminder that fires on a good day gets ignored on
# a bad one.
if stale >= 4:
    print()
    print('!! MEMORY IS GOING STALE: ' + str(stale) + ' sessions recorded since anyone '
          'last hand-wrote #### Work Completed / #### Decisions / #### Remaining Work in '
          'docs/project/CLAUDE_MEMORY.md. Those three are the ONLY sections read back here, '
          'and the Stop hook deliberately does not write them. The entries above are that '
          'old. Offer to write one at the end of this session -- Session 76 has the format '
          'and its Notes explain why.')
" "$MEMORY" 2>/dev/null || true)"

  if [ -n "$RECENT" ]; then
    # Append, never assign: the operating rules above are already in MSG, and
    # a bare assignment here would silently discard them.
    [ -n "$MSG" ] && MSG="$MSG

"
    MSG="${MSG}PROJECT MEMORY (auto-injected from docs/project/CLAUDE_MEMORY.md — most recent sessions):
$RECENT

Full history is in docs/project/CLAUDE_MEMORY.md. Read it before assuming anything about this project's current state, and follow vaelor-engineering-workflow's documentation rules."
  fi
fi

# --- 2. Pending verification findings, any invocation -------------------------
if [ -f "$PENDING" ] && [ -s "$PENDING" ]; then
  FINDINGS="$(cat "$PENDING" 2>/dev/null || true)"
  rm -f "$PENDING" 2>/dev/null || true
  if [ -n "$FINDINGS" ]; then
    [ -n "$MSG" ] && MSG="$MSG

"
    MSG="${MSG}AUTOMATED VERIFICATION (ran after your last file edit — you did not request this, and it is not optional):
$FINDINGS

Do not report this work as complete or verified until the above is addressed or explicitly acknowledged."
  fi
fi

if [ -z "$MSG" ]; then
  echo '{}'
  exit 0
fi

# Emit properly-escaped JSON. Building this by hand with string concatenation
# would break on the first quote, newline, or backslash in a tsc error message.
printf '%s' "$MSG" | python -c "
import sys, json
# stdin must also be read as UTF-8 — the default cp1252 on Windows turns every
# em-dash into mojibake before it ever reaches json.dumps.
try:
    sys.stdin.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass
msg = sys.stdin.read()
# ensure_ascii=True (default) escapes non-ASCII to \uXXXX, so the emitted JSON
# is pure ASCII and safe regardless of what encoding the consumer assumes.
print(json.dumps({'injectSteps': [{'ephemeralMessage': msg}]}))
" 2>/dev/null || echo '{}'

exit 0
