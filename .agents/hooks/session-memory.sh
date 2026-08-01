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

# Only record sessions that actually changed tracked files or made commits.
# A pure question-and-answer conversation leaves no repo trace and does not
# belong in an engineering memory log — writing an entry for every "ok" would
# bury the real history (the file is already 135KB).
CHANGED_FILES="$(git status --porcelain 2>/dev/null | awk '{print $2}' | grep -v '^\.agents/hook-' || true)"
NEW_COMMITS="$(git log --oneline --since='6 hours ago' 2>/dev/null || true)"

if [ -z "$CHANGED_FILES" ] && [ -z "$NEW_COMMITS" ]; then
  exit 0
fi

# Extract payload fields with python (already a dependency here; avoids a jq
# requirement). Falls back to empty strings rather than failing the hook.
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
  COMMANDS="$(python -c "
import sys, json, re
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass
path = sys.argv[1]
total = 0
failed = []
bg = []
try:
    with open(path, encoding='utf-8') as f:
        for line in f:
            try:
                d = json.loads(line)
            except Exception:
                continue
            if d.get('type') != 'RUN_COMMAND':
                continue
            total += 1
            c = d.get('content') or ''
            idx = d.get('step_index')
            if 'command completed successfully' not in c:
                m = re.search(r'Task Description:\s*(.+)', c)
                if m:
                    bg.append((idx, ' '.join(m.group(1).split())[:120]))
                else:
                    first = ' '.join(c.split(chr(10))[:8])
                    failed.append((idx, ' '.join(first.split())[:160]))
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
    print('  - (background) step %s: \`%s\`' % (idx, desc))
" "$TRANSCRIPT" 2>/dev/null || true)"
fi

[ -z "$REQUEST" ] && REQUEST="(not captured — see transcript)"
[ -z "$COMMANDS" ] && COMMANDS="- None recorded"

# Session number = highest existing + 1. Never renumbers or edits past entries.
LAST_N="$(grep -oE '^### Session ([0-9]+)' "$MEMORY" 2>/dev/null | grep -oE '[0-9]+' | sort -n | tail -1)"
[ -z "$LAST_N" ] && LAST_N=0
NEXT_N=$((LAST_N + 1))

DATE="$(date -u +%Y-%m-%d)"

FILES_MD="$(printf '%s\n' "$CHANGED_FILES" | grep -v '^$' | sed 's/^/- /' || true)"
[ -z "$FILES_MD" ] && FILES_MD="- None (no uncommitted changes at session end)"

COMMITS_MD="$(printf '%s\n' "$NEW_COMMITS" | grep -v '^$' | sed 's/^/- /' || true)"
[ -z "$COMMITS_MD" ] && COMMITS_MD="- None in the last 6 hours"

{
  echo ""
  echo "### Session $NEXT_N — $DATE — Antigravity (auto-recorded)"
  echo ""
  echo "> **Auto-generated by \`.agents/hooks/session-memory.sh\` on session end.**"
  echo "> Mechanically recorded facts only — no summarized intent or reasoning."
  echo "> A shell script cannot honestly summarize *why* something was done, so it"
  echo "> doesn't try. For full context including the agent's own reasoning, read the"
  echo "> transcript linked below. Edit or expand this entry by hand if it mattered."
  echo ""
  echo "#### User Request"
  echo "$REQUEST"
  echo ""
  echo "#### Work Completed"
  echo "*Not auto-summarizable — see transcript.*"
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
  echo "#### Decisions"
  echo "*Not auto-recorded — add by hand if any were made.*"
  echo ""
  echo "#### Bugs Found"
  echo "*Not auto-recorded.*"
  echo ""
  echo "#### Bugs Fixed"
  echo "*Not auto-recorded.*"
  echo ""
  echo "#### Remaining Work"
  echo "*Not auto-recorded — see [ROADMAP.md](ROADMAP.md).*"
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
