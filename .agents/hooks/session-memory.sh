#!/usr/bin/env bash
# Auto-appends a factual session record to docs/project/CLAUDE_MEMORY.md when a
# conversation ends. Wired as a Stop hook (see .agents/hooks.json).
#
# WHY THIS EXISTS: vaelor-engineering-workflow's rule 4 already instructs the
# agent to update CLAUDE_MEMORY.md after every completed task. It had not been
# updated in 9 days despite heavy daily use — including a full session of
# production security fixes. An instruction the agent can silently skip is not
# a memory system. This hook is the enforcement: it runs whether or not the
# agent remembers, cooperates, or even knows it exists.
#
# WHAT IT DELIBERATELY DOES NOT DO: it does not attempt to summarize intent,
# reasoning, or decisions — a shell script cannot do that honestly. It records
# only mechanically-verifiable FACTS (files changed, commands run, commits
# made) and links to the full transcript for everything else. Every entry is
# explicitly marked auto-generated so a future reader never mistakes a
# mechanical record for a considered hand-written one.
set -uo pipefail

REPO="C:/Dev/Vaelor"
MEMORY="$REPO/docs/project/CLAUDE_MEMORY.md"

# Antigravity passes a JSON payload on stdin (verified empirically via an env/
# stdin dump on a real hook invocation — this is not documented anywhere).
# Fields used: conversationId, transcriptPath, modelName.
PAYLOAD="$(timeout 3 cat - 2>/dev/null || true)"

cd "$REPO" 2>/dev/null || exit 0

# Extract payload fields with python (already a dependency here; avoids a jq
# requirement). Falls back to empty strings rather than failing the hook.
#
# This runs BEFORE the skip-guard below because the guard needs CONV_ID to
# resolve this session's commit range accurately. Three python invocations on
# a no-op session is a cheap price for a guard that is actually correct.
CONV_ID="$(printf '%s' "$PAYLOAD" | python -c "
import sys, json
try:
    print(json.load(sys.stdin).get('conversationId', ''))
except Exception:
    print('')
" 2>/dev/null || true)"

TRANSCRIPT="$(printf '%s' "$PAYLOAD" | python -c "
import sys, json
try:
    print(json.load(sys.stdin).get('transcriptPath', ''))
except Exception:
    print('')
" 2>/dev/null || true)"

MODEL="$(printf '%s' "$PAYLOAD" | python -c "
import sys, json
try:
    print(json.load(sys.stdin).get('modelName', ''))
except Exception:
    print('')
" 2>/dev/null || true)"

# Working-tree changes at session end.
#
# CLAUDE_MEMORY.md is excluded deliberately. This hook APPENDS to that file, so
# it is left dirty on every run — which meant the next session always saw it in
# `git status` and listed the hook's own previous output as a "file modified by
# this session" (it appeared in 22 of 25 entries). Worse, that permanently
# non-empty result made the skip-guard below unreachable: the guard exists to
# skip pure Q&A sessions, but the hook's own side effect kept it from ever
# firing, so it logged every session including ones that ran zero commands.
#
# Parsing note: `awk '{print $2}'` was wrong on two counts — it yields the OLD
# path for renames (`R  old -> new`) and truncates any path containing spaces.
# Porcelain format is a 2-char status plus a space, so the path starts at
# column 4.
CHANGED_FILES="$(git status --porcelain 2>/dev/null \
  | cut -c4- \
  | sed 's/.* -> //; s/^"\(.*\)"$/\1/' \
  | grep -v '^\.agents/hook-' \
  | grep -vxF 'docs/project/CLAUDE_MEMORY.md' \
  || true)"

# This session's commits, resolved from the HEAD that pre-invocation-context.sh
# recorded in the per-conversation marker at session start. See that hook for
# why the previous `--since='6 hours ago'` approach was wrong.
SESSION_START_HEAD=""
COMMITS_KNOWN=0
if [ -n "$CONV_ID" ] && [ -f "$REPO/.agents/.memory-injected-$CONV_ID" ]; then
  SESSION_START_HEAD="$(head -n1 "$REPO/.agents/.memory-injected-$CONV_ID" 2>/dev/null | tr -d '[:space:]')"
fi

NEW_COMMITS=""
if [ -n "$SESSION_START_HEAD" ] && git cat-file -e "${SESSION_START_HEAD}^{commit}" 2>/dev/null; then
  COMMITS_KNOWN=1
  NEW_COMMITS="$(git log --oneline "${SESSION_START_HEAD}..HEAD" 2>/dev/null || true)"
fi

# Only record sessions that actually changed tracked files or made commits.
# A pure question-and-answer conversation leaves no repo trace and does not
# belong in an engineering memory log — writing an entry for every "ok" would
# bury the real history (the file is already 192KB).
#
# The wall-clock window survives HERE ONLY, as a conservative guard: if the
# marker is missing (hook enabled mid-conversation, PreInvocation never fired)
# we must not silently drop a session that really did commit. It is a heuristic
# for "is this worth recording", never recorded as fact in the entry itself.
if [ -z "$CHANGED_FILES" ] && [ -z "$NEW_COMMITS" ]; then
  if [ "$COMMITS_KNOWN" -eq 1 ] || [ -z "$(git log --oneline --since='6 hours ago' 2>/dev/null || true)" ]; then
    exit 0
  fi
fi

# Pull the user's actual first request and every command the agent ran straight
# from the transcript. This is real recorded content, not the agent's later
# self-description of what it did — which is the entire point.
REQUEST=""
COMMANDS=""
if [ -n "$TRANSCRIPT" ] && [ -f "$TRANSCRIPT" ]; then
  REQUEST="$(python -c "
import sys, json, re
# See pre-invocation-context.sh — Windows cp1252 stdout cannot encode the
# Unicode that appears in real user prompts; without this the extraction
# fails silently.
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass
path = sys.argv[1]
try:
    with open(path, encoding='utf-8') as f:
        for line in f:
            try:
                d = json.loads(line)
            except Exception:
                continue
            if d.get('type') == 'USER_INPUT':
                c = (d.get('content') or '').strip()
                c = re.sub(r'</?USER_REQUEST>', '', c).strip()
                c = ' '.join(c.split())
                print(c[:400])
                break
except Exception:
    pass
" "$TRANSCRIPT" 2>/dev/null || true)"

  # NOTE: the transcript does NOT store the command string for foreground
  # commands — only its output (verified by inspecting real RUN_COMMAND
  # entries; only background tasks carry a "Task Description" line). So rather
  # than emit a misleadingly empty list, record what IS recoverable and
  # genuinely useful: how many commands ran and whether any FAILED. A failed
  # command that the agent then reported as success is exactly the pattern
  # this whole verification effort exists to catch.
  COMMANDS="$(python - "$TRANSCRIPT" <<'PYEOF'
import sys, json, re
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass
path = sys.argv[1]
total = 0
failed = []
bg = []
last_cmd = ""
try:
    with open(path, encoding='utf-8') as f:
        for line in f:
            try:
                d = json.loads(line)
            except Exception:
                continue
            t = d.get('type')
            idx = d.get('step_index')
            c = d.get('content') or ''

            if t == 'PLANNER_RESPONSE':
                for tc in d.get('tool_calls', []):
                    if tc.get('name') == 'run_command':
                        total += 1
                        args = tc.get('args', {})
                        last_cmd = args.get('toolSummary') or args.get('CommandLine') or ''
                        if last_cmd.startswith('"') and last_cmd.endswith('"'):
                            last_cmd = last_cmd[1:-1]

            elif t == 'RUN_COMMAND':
                total += 1
                if 'command completed successfully' not in c:
                    m = re.search(r'Task Description:\s*(.+)', c)
                    if m:
                        bg.append((idx, ' '.join(m.group(1).split())[:120]))
                    else:
                        first = ' '.join(c.split('\n')[:8])
                        failed.append((idx, ' '.join(first.split())[:160]))

            elif t in ('GENERIC', 'SYSTEM_MESSAGE'):
                if 'Tool is running as a background task' in c:
                    m = re.search(r'Task Description:\s*(.+)', c)
                    desc = m.group(1).strip() if m else last_cmd
                    if desc and desc not in [b[1] for b in bg]:
                        bg.append((idx, desc[:120]))

                fail_match = re.search(r'Command (?:exited with code|failed with exit code:?)\s*([1-9]\d*)', c)
                if fail_match:
                    code = fail_match.group(1)
                    snippet = f"Exit code {code}: {last_cmd}" if last_cmd else f"Exit code {code}"
                    out_match = re.search(r'Command output:\s*\n(.*)', c)
                    if out_match:
                        out_line = out_match.group(1).strip()
                        if out_line:
                            snippet += f" ({out_line[:80]})"
                    failed.append((idx, snippet[:160]))
except Exception:
    pass
print('- Commands executed: %d' % total)
if failed:
    print('- **Did NOT report success: %d** (verify these were actually resolved)' % len(failed))
    for idx, snippet in failed[:8]:
        print('  - step %s: %s' % (idx, snippet))
else:
    print('- All commands reported success')
for idx, desc in bg[:5]:
    print('  - (background) step %s: `%s`' % (idx, desc))
PYEOF
2>/dev/null || true)"
fi

[ -z "$REQUEST" ] && REQUEST="(not captured — see transcript)"
[ -z "$COMMANDS" ] && COMMANDS="- None recorded"

# --- Verification gap detection -----------------------------------------------
# Compares what the session CHANGED against what it actually VERIFIED, using
# recorded transcript output rather than the agent's own account of its work.
#
# WHY: across 200 commits this repo contains zero instances of an agent
# reporting "could not verify", "untested", or "I was wrong" — every such
# disclosure was written by a different agent. AGENTS.md already asks for that
# honesty in writing and it has never once been volunteered. A failed or
# skipped verification is simply never mentioned; real transcripts show three
# consecutive failed gradlew invocations followed by the session moving on.
#
# So this does not ask. It checks, and it cannot be skipped, because the agent
# is not the one reporting it.
ANDROID_TOUCHED=""
if printf '%s\n' "$CHANGED_FILES" | grep -q '^android/'; then
  ANDROID_TOUCHED=1
fi
# Committed work counts too — arguably more, since it is already in history.
if [ -z "$ANDROID_TOUCHED" ] && [ "$COMMITS_KNOWN" -eq 1 ] && [ -n "$SESSION_START_HEAD" ]; then
  if git diff --name-only "${SESSION_START_HEAD}..HEAD" 2>/dev/null | grep -q '^android/'; then
    ANDROID_TOUCHED=1
  fi
fi

# Detect a real Gradle run from its OUTPUT, not from the command string: the
# transcript does not store command text for foreground commands (see the note
# on COMMANDS above). Gradle's output is unmistakable, and scripts/gradle.mjs
# additionally prints its own `[gradle]` banner on every invocation.
GRADLE_RAN=0
TRANSCRIPT_READABLE=0
if [ -n "$TRANSCRIPT" ] && [ -f "$TRANSCRIPT" ]; then
  TRANSCRIPT_READABLE=1
  # Returns 1 = Gradle definitely ran, 0 = definitely did not, -1 = cannot tell.
  # The -1 case matters: if the transcript is unreadable or no RUN_COMMAND entry
  # parses, "found nothing" is indistinguishable from "looked at nothing", and
  # reporting that as a missing build is a false alarm. A warning that cries
  # wolf gets ignored, which would defeat the entire purpose of this check.
  GRADLE_RAN="$(python - "$TRANSCRIPT" <<'PYEOF'
import sys, json, re
path = sys.argv[1]
pat = re.compile(r'BUILD SUCCESSFUL|BUILD FAILED|^> Task :|\[gradle\] JAVA_HOME=|actionable tasks:', re.M)
found = 0
parsed = 0
try:
    with open(path, encoding='utf-8') as f:
        for line in f:
            try:
                d = json.loads(line)
            except Exception:
                continue
            t = d.get('type')
            if t == 'PLANNER_RESPONSE':
                for tc in d.get('tool_calls', []):
                    if tc.get('name') == 'run_command':
                        parsed += 1
            elif t == 'RUN_COMMAND':
                parsed += 1

            c = d.get('content') or ''
            if t in ('GENERIC', 'SYSTEM_MESSAGE', 'RUN_COMMAND') and c:
                if pat.search(c):
                    found = 1
                    break
except Exception:
    print(-1)
    raise SystemExit(0)
print(found if (found or parsed) else -1)
PYEOF
2>/dev/null || echo -1)"
fi
[ -z "$GRADLE_RAN" ] && GRADLE_RAN=-1

GAP_MD=""
if [ -n "$ANDROID_TOUCHED" ]; then
  if [ "$TRANSCRIPT_READABLE" -eq 0 ] || [ "$GRADLE_RAN" -eq -1 ]; then
    GAP_MD="- android/ was modified, but the transcript could not be read, so whether a Gradle build ran is **unknown**. Treat this change as unverified until \`npm run android:compile\` is run."
  elif [ "$GRADLE_RAN" -eq 0 ]; then
    GAP_MD="- **android/ was modified but NO Gradle build ran this session.**
  \`npm run build\` and \`tsc --noEmit\` do not validate Java, Gradle or manifest
  changes — a passing web build is not evidence here. This change is
  UNVERIFIED regardless of what the session summary claimed.
  Run: \`npm run android:compile\` (and \`npm run android:release\` if the
  change is release-gated, e.g. minifyEnabled/signing/ProGuard)."
  fi
fi

# Session number = highest existing + 1. Never renumbers or edits past entries.
LAST_N="$(grep -oE '^### Session ([0-9]+)' "$MEMORY" 2>/dev/null | grep -oE '[0-9]+' | sort -n | tail -1)"
[ -z "$LAST_N" ] && LAST_N=0
NEXT_N=$((LAST_N + 1))

DATE="$(date -u +%Y-%m-%d)"

FILES_MD="$(printf '%s\n' "$CHANGED_FILES" | grep -v '^$' | sed 's/^/- /' || true)"
[ -z "$FILES_MD" ] && FILES_MD="- None (no uncommitted changes at session end)"

COMMITS_MD="$(printf '%s\n' "$NEW_COMMITS" | grep -v '^$' | sed 's/^/- /' || true)"
if [ -z "$COMMITS_MD" ]; then
  if [ "$COMMITS_KNOWN" -eq 1 ]; then
    COMMITS_MD="- None (no commits made this session)"
  else
    # Say we don't know rather than guess. The old fallback printed a 6-hour
    # window as though it were this session's work.
    COMMITS_MD="- Not recorded (session-start commit unavailable — see transcript)"
  fi
fi

{
  echo ""
  echo "### Session $NEXT_N — $DATE — Antigravity (auto-recorded)"
  echo ""
  echo "> **Auto-generated by \`.agents/hooks/session-memory.sh\` on session end.**"
  echo "> Mechanically recorded facts only — no summarized intent or reasoning."
  echo "> A shell script cannot honestly summarize *why* something was done, so it"
  echo "> doesn't try. For full context including the agent's own reasoning, read the"
  echo "> transcript linked below."
  echo ">"
  echo "> If this session mattered, add these three sections here BY HAND:"
  echo ">   #### Work Completed"
  echo ">   #### Decisions"
  echo ">   #### Remaining Work"
  echo "> Those exact three are what pre-invocation-context.sh reads back into"
  echo "> future sessions (most recent 3 entries that have any of them). Any other"
  echo "> heading you add is for human readers only — it is never injected."
  echo ""
  # Emitted only when a gap exists, and placed FIRST so it is not buried. An
  # always-present "no gaps" line would train the eye to skip this section.
  if [ -n "$GAP_MD" ]; then
    echo "#### :warning: Verification Gap"
    echo "$GAP_MD"
    echo ""
  fi
  echo "#### User Request"
  echo "$REQUEST"
  echo ""
  echo "#### Files Modified"
  echo "*Uncommitted at session end (committed work appears under Commits):*"
  echo "$FILES_MD"
  echo ""
  echo "#### Validation"
  echo "*Commands actually executed this session, from the transcript:*"
  echo "$COMMANDS"
  echo ""
  echo "#### Commits"
  echo "$COMMITS_MD"
  echo ""
  echo "#### Notes"
  echo "- Model: \`${MODEL:-unknown}\`"
  echo "- Conversation ID: \`${CONV_ID:-unknown}\`"
  echo "- Full transcript: \`${TRANSCRIPT:-unknown}\`"
} >> "$MEMORY"

# Stop hooks must emit JSON. A `decision` of anything other than "continue"
# lets the agent stop normally; emitting plain text here caused a protojson
# unmarshal error and the hook was logged as failed on every single run.
echo '{}'
exit 0
