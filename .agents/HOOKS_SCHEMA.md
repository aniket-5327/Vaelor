# `.agents/hooks.json` — verified schema

Confirmed working end-to-end (both `PostToolUse` and `Stop` firing, proven via
a ground-truth log file, not inference) as of 2026-08-01. Antigravity's own
public docs page (antigravity.google/docs/hooks) describes this schema
inaccurately — likely lost fidelity in whatever summarization step generates
that page. The version below was extracted directly from Antigravity's own
in-context documentation string, embedded in `language_server.exe`, and is
the same text shown to the model itself.

## The one thing that actually matters: two different structures per event

- **`PreToolUse` / `PostToolUse`** — **Grouped.** Array of `{ matcher, hooks: [...] }`
  objects. `matcher` is a tool-name regex; `hooks` is an array of
  `{ type, command, timeout }` handler objects.
- **`PreInvocation` / `PostInvocation` / `Stop`** — **Flat.** Array of
  `{ type, command, timeout }` handler objects *directly* — no `matcher`, no
  `hooks` wrapper. These events aren't tied to a specific tool, so there's
  nothing to match against.

Mixing these up is silent and easy: putting a `Stop` handler inside a
`{ matcher, hooks: [...] }` wrapper (the mistake originally made here)
produces a parser error pointing at the *outer hook name*, not at `Stop`
specifically — e.g. `invalid hook "vaelor-verification": command hook must
specify 'command'`, which reads like a missing field rather than a structural
mismatch one level up.

## Correct example (this file's actual content)

```json
{
  "vaelor-verification": {
    "PostToolUse": [
      {
        "matcher": "write_file|replace_file_content|multi_replace_file_content",
        "hooks": [
          { "type": "command", "command": "...", "timeout": 25 }
        ]
      }
    ],
    "Stop": [
      { "type": "command", "command": "...", "timeout": 15 }
    ]
  }
}
```

## CRITICAL: hooks must print JSON to stdout, and only PreInvocation can inject

Every hook's stdout is parsed as protojson. Printing human-readable text there
causes `failed to unmarshal result from hook ... : proto: syntax error` and the
hook is logged as **failed on every single run** — while its side effects still
happen, which makes the breakage easy to miss entirely.

Required output per event:

| Event | Required stdout | Can it inject into model context? |
| :-- | :-- | :-- |
| `PreToolUse` | `{"decision": "allow"\|"deny"\|"ask"\|"force_ask"}` | No. Only `"deny"` is confirmed to actually block (2026-08-02 live test) — `"ask"` fired correctly but let the command through anyway; treat `"ask"`/`"force_ask"` as unverified |
| `PostToolUse` | `{}` | **No** |
| `PreInvocation` | `{}` or `{"injectSteps":[...]}` | **YES** |
| `PostInvocation` | `{}` or `{"injectSteps":[...]}` | **YES** |
| `Stop` | `{}` (or `{"decision":"continue"}` to block stopping) | Only via `reason` when continuing |

**`PostToolUse` cannot inject anything.** This is the single most important
constraint here: a verification hook that runs `tsc` after an edit has no way
to tell the model what it found. The working pattern is a two-part split —
`PostToolUse` does the work and writes findings to a state file, then
`PreInvocation` reads that file and injects them via `injectSteps`. That is
what `post-edit-check.sh` + `pre-invocation-context.sh` do here.

`injectSteps` supports `{"ephemeralMessage": "..."}` (transient system
message), `{"userMessage": "..."}`, and `{"toolCall": {...}}`.

### Windows encoding trap

Python on Windows defaults stdout/stdin to `cp1252`, which **cannot encode the
em-dashes and other Unicode** present in `CLAUDE_MEMORY.md` and in real user
prompts. Any `python -c` block in a hook that reads or prints file content must
call `sys.stdout.reconfigure(encoding='utf-8')` (and `sys.stdin.reconfigure`
where it reads piped text). Without it the block raises `UnicodeEncodeError`
and — if stderr is suppressed with `2>/dev/null`, as is tempting in a hook —
returns empty output with no visible error at all.

## What a hook actually receives (undocumented — found empirically)

Determined by dumping `env`, `argv`, and stdin from a real hook invocation.
None of this appears in Antigravity's public docs.

- **`argv`: empty.** No arguments are passed.
- **Environment**: mostly inherited shell vars. The only useful one is
  `ANTIGRAVITY_CONVERSATION_ID`.
- **stdin: a single JSON object** — this is where everything lives:

```json
{
  "conversationId": "6dfd681e-...",
  "artifactDirectoryPath": "C:/Users/anike/.gemini/antigravity/brain/<id>",
  "transcriptPath": ".../.system_generated/logs/transcript_full.jsonl",
  "modelName": "gemini-3.6-flash-high",
  "stepIdx": 245,
  "error": "",
  "workspacePaths": ["c:/Dev/Vaelor"],
  "toolCall": {
    "name": "replace_file_content",
    "args": { "TargetFile": "...", "Instruction": "...", "ReplacementContent": "..." }
  }
}
```

A hook must read stdin to get any of this. `toolCall` is present for
tool-scoped events; `transcriptPath` points at a full JSONL conversation log
Antigravity maintains automatically for every conversation.

## The transcript format (`transcript_full.jsonl`)

One JSON object per line. Relevant `type` values: `USER_INPUT` (the user's
prompts), `PLANNER_RESPONSE` (the agent's own text), `RUN_COMMAND`,
`CODE_ACTION`, `VIEW_FILE`, `LIST_DIRECTORY`, `MCP_TOOL`.

**Important limitation**: `RUN_COMMAND` entries store only the command's
*output* in a `content` string — the command text itself is NOT recorded for
foreground commands. Only background tasks include it, via a
`Task Description:` line. Success/failure IS recoverable: successful runs
contain `"The command completed successfully"`, failures contain
`"The command failed with exit code: N"`. `.agents/hooks/session-memory.sh`
relies on exactly this.

## PreToolUse guardrails (confirmed working 2026-08-02, removed same day)

**Status: removed.** This worked exactly as designed — verified twice,
reliably blocked `git push` both times — but the design itself was wrong:
`"deny"` has no in-app override, so the *only* way to actually push after
being blocked was to leave Antigravity and use a terminal. The user's
reaction: "just remove this feature, it's just annoying." That's a real
finding, not a rejection of the goal — a future version of this should use
something with an actual approve/deny prompt, not a wall. `"ask"` was tried
first and would have been that, but it turned out to be a no-op in this
build (see below) — so as of 2026-08-02 there is no known way to get a real
human-approval gate on `run_command` in Antigravity, only silent-allow or
hard-block. Don't rebuild the hard-block version without solving that first.
The script (`guardrail-pretooluse.sh`) was deleted; this section stays as a
record of what was tried and why it didn't stick.

`.agents/hooks/guardrail-pretooluse.sh` gated shell commands before they ran.
Two facts had to be confirmed empirically before this could be built, using
the same method as everything else in this file — a temporary hook
(`debug-pretooluse-dump.sh`, since deleted) that dumped a real `PreToolUse`
stdin payload with `decision` fixed to `"allow"` so nothing broke while
observing:

- **Tool name for shell execution is `run_command`** (not `execute_command`
  or anything guessed). The `matcher` field for a `PreToolUse` hook is this
  tool name, e.g. `"matcher": "run_command"`.
- **The actual command string is `toolCall.args.CommandLine`**, a Windows
  path lives in `toolCall.args.Cwd`. Real captured payload:
  ```json
  {"toolCall":{"name":"run_command","args":{"CommandLine":"git status","Cwd":"c:\\Dev\\Vaelor"}}}
  ```

**`"ask"` does not block anything in this build — tested and disproven.**
First version of this hook used `"decision":"ask"` on the theory (from the
table above, itself sourced from the public docs page already known to be
unreliable) that it would pause for human approval like Claude Code's `ask`.
Live test (2026-08-02): `hook-execution.log` proves the hook fired, matched
`git push`, and returned `{"decision":"ask"}` — and Antigravity ran the push
anyway. Switched to `"deny"` and retested: Antigravity's own UI showed
*"Tool call denied by pre-tool hook: Guardrail Intercepted: git push requires
explicit human confirmation before execution"* and the command did not run
(screenshot on file). **`"deny"` is the only decision value confirmed to
actually stop execution — treat `"ask"`/`"force_ask"` as unverified/no-op
until independently proven otherwise.**

`"reason"` is NOT a documented field on the `PreToolUse` decision object, and
given this repo's history of protojson unmarshal failures on undocumented
output shapes, the hook does not add one — yet Antigravity's UI still showed
a sensible explanation anyway, apparently generated from its own knowledge
of the denial rather than from anything the hook sent. The why is also
written to `.agents/.pending-verification`, which the already-verified
`PreInvocation` channel surfaces on the next turn, as a fallback that doesn't
depend on that behavior.

**Testing gotcha**: if you hand-simulate a stdin payload with `echo '...'`
containing an escaped backslash (`\\`) to smoke-test a hook locally, some
shells' `echo` builtin collapses `\\` to `\` before it reaches the script,
silently corrupting the JSON and producing a false failure. Use `printf '%s'`
instead, or avoid backslashes in the test payload entirely.

## Other things confirmed true, not assumed

- **Tool name for a single-file edit is `replace_file_content`** — not
  `write_file` (that may be a full-file create/overwrite) and not
  `multi_replace_file_content` (likely a batch-edit variant). Confirmed via a
  real screen-recorded test; the matcher here covers all three.
- **Bare `bash` is not resolvable** by whatever process actually runs hook
  commands — `bash.exe` lives at `Git\bin\bash.exe` on this machine, but only
  `Git\cmd` and `Git\mingw64\bin` are on the system PATH. Commands here use
  the full absolute path to `bash.exe`. If Git for Windows is ever reinstalled
  or moved, this path needs updating.
- **Working directory when a hook command runs is the directory containing
  `hooks.json`** (i.e. `.agents/`), confirmed via the `cwd=` value logged by
  the hook scripts themselves. The scripts each `cd` to the repo root as
  their first real step specifically because of this.
- **Diagnosing this took reading Antigravity's own log file directly**:
  `%APPDATA%\Antigravity\logs\language_server.log`. A `W...hooks.go:44]
  Failed to parse hooks file...` line means a schema error (read the message
  after the colon). A `I...jsonhook.go:191] Loaded hooks.json...: N named
  hooks, M total handlers` line means it parsed; if `M` is `0`, the file
  parsed but nothing inside it matched a recognized structure.
