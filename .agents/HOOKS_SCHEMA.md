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
