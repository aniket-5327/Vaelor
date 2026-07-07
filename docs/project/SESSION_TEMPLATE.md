# Session Log Entry Template

> Copy this structure exactly when appending a new session to
> [CLAUDE_MEMORY.md](CLAUDE_MEMORY.md). Always append — never edit or renumber a past
> entry. If a section doesn't apply to this session, write "None" rather than deleting
> the heading, so the format stays identical across every entry. In `CLAUDE_MEMORY.md`
> itself, use this as an `###` heading (it nests under the file's `## Session Log`
> section) — the `##` shown below is just this template's own top-level heading.

---

### Session {N} — {YYYY-MM-DD}{ — optional short title}

#### User Request
*What was asked, in one or two sentences.*

#### Work Completed
*What was actually done — not what was intended or attempted.*

#### Files Modified
*Full paths, one per line. Note new vs. edited.*

#### Validation
*Build/lint/typecheck results, or "N/A — no code changed" if this session didn't touch `src/`.*

#### Commits
*Commit hashes + messages, or "None — not requested" per the skill's commit policy.*

#### Decisions
*Any architectural or product decision made this session, with the reasoning. If it's
significant enough to guide future sessions, also add it to [DECISIONS.md](DECISIONS.md)
and reference it here rather than duplicating the full rationale.*

#### Bugs Found
*New issues discovered this session. If still open at session end, add to
[KNOWN_BUGS.md](KNOWN_BUGS.md) and reference it here.*

#### Bugs Fixed
*Issues resolved this session, with root cause. Remove the corresponding entry from
[KNOWN_BUGS.md](KNOWN_BUGS.md) if one existed.*

#### Remaining Work
*What's left, handed off to the next session. Cross-reference [ROADMAP.md](ROADMAP.md)
rather than re-listing items already tracked there.*

#### Notes
*Anything else worth remembering that doesn't fit the sections above — context,
caveats, things to watch for. Keep it short; this is not a place for speculation.*
