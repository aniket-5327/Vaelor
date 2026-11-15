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
# Dynamically extracted from .agents/PROMPT_PREAMBLE.md (the single canonical source).
if [ "$FIRST_TURN" -eq 1 ]; then
  PREAMBLE_RULES="$(python - "$REPO/.agents/PROMPT_PREAMBLE.md" <<'PYEOF'
import sys, re
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass
path = sys.argv[1]
try:
    with open(path, encoding='utf-8') as f:
        text = f.read()
    m = re.search(r'```(?:\w+)?\s*\n(## Operating rules[\s\S]*?)```', text)
    if m:
        print(m.group(1).strip())
except Exception:
    pass
PYEOF
2>/dev/null || true)"
  if [ -n "$PREAMBLE_RULES" ]; then
    MSG="OPERATING RULES (auto-injected from .agents/PROMPT_PREAMBLE.md — apply to every task in this conversation):
$PREAMBLE_RULES"
  fi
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
