#!/usr/bin/env bash
# PreToolUse guard: stop typecheck processes from stacking.
#
# WHY THIS EXISTS
# On 2026-08-04 the machine hit 94 C and froze twice. The second time, the
# measured cause was seven simultaneous typechecks:
#
#     7 x node ".../typescript/bin/tsc" --noEmit    300-471 MB each
#     7 x npx-cli.js tsc --noEmit                   (parents)
#
# ~2.5 GB, all actively allocating so none of it could be paged out, on a
# machine with 7.4 GB usable. The agent runs `npx tsc --noEmit` in the
# background and starts another without waiting for or reaping the previous
# one; on a project this size each run lasts long enough that they overlap.
#
# Preamble rule 5 now tells the agent not to do this. That is persuasion.
# Rule 9 was added after the FIRST overheat and did not prevent the second,
# because the second had a different mechanism. Hence something mechanical.
#
# WHY IT DOES NOT BLOCK ANYTHING
# .agents/HOOKS_SCHEMA.md records that a PreToolUse guardrail was built and
# confirmed working on 2026-08-02 and removed the same day: "deny" is the only
# decision value that actually blocks, it has no in-app override, and the only
# way to run a legitimately-needed command was to leave the tool. A wall with
# no escape gets removed, and then you have neither the wall nor the rule.
#
# So this hook ALWAYS returns {"decision":"allow"}. It never denies, never
# prompts, and never stops the agent doing anything. Its only effect is a side
# effect: before a command runs, abandoned or stacked typechecks are killed.
# Nothing legitimate is ever refused, so no override is needed.
#
# WHAT IT KILLS
#   1. Any `tsc --noEmit` alive longer than STALE_SECONDS. A real run on this
#      project takes ~10-15s; three minutes means abandoned.
#   2. If more than one is running, every one except the newest.
# Worst case this caps concurrency at two transiently, instead of seven.
#
# tsc --noEmit writes nothing — it only reads and reports types — so killing
# one can never corrupt the working tree. That is what makes this safe to do
# without asking. Do NOT extend this to `npm run build` (writes dist/) or
# anything under android/ without rethinking that.

STALE_SECONDS=180

# Emit the allow decision FIRST. If anything below fails, times out, or the
# machine is too loaded to run PowerShell, the agent has already been allowed
# to proceed. This hook must never be the reason a command does not run.
printf '{"decision":"allow"}\n'

PS="powershell"
command -v pwsh >/dev/null 2>&1 && PS="pwsh"

"$PS" -NoProfile -NonInteractive -Command "
  \$ErrorActionPreference = 'SilentlyContinue'
  \$procs = Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" |
            Where-Object { \$_.CommandLine -like '*tsc*--noEmit*' }
  if (-not \$procs) { exit 0 }

  \$now = Get-Date
  \$kill = @()

  foreach (\$p in \$procs) {
    \$started = \$p.CreationDate
    if (\$started -and ((\$now - \$started).TotalSeconds -gt $STALE_SECONDS)) { \$kill += \$p }
  }

  # Keep only the newest when several are alive at once.
  \$live = \$procs | Where-Object { \$kill.ProcessId -notcontains \$_.ProcessId }
  if (\$live.Count -gt 1) {
    \$sorted = \$live | Sort-Object CreationDate -Descending
    \$kill += \$sorted[1..(\$sorted.Count - 1)]
  }

  foreach (\$p in \$kill) { Stop-Process -Id \$p.ProcessId -Force }
" >/dev/null 2>&1 &

exit 0
