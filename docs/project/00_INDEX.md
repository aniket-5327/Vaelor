# Vaelor Project Documentation

> Read this file first. Open only the documents relevant to the current request —
> don't open all seven on every session. Full guidance on when a repository re-audit
> is actually warranted (vs. trusting these docs) lives in the
> `vaelor-engineering-workflow` skill, rules 16–19.

## Memory
- [CLAUDE_MEMORY.md](CLAUDE_MEMORY.md) — session-by-session engineering log. Read when you need history of *why* something is the way it is, or before appending a new session entry after finishing work.
- [SESSION_TEMPLATE.md](SESSION_TEMPLATE.md) — the exact structure to copy when appending a new session to `CLAUDE_MEMORY.md`. Always use this template rather than improvising a structure.

## Current Roadmap
- [ROADMAP.md](ROADMAP.md) — what's done vs. outstanding toward public launch, by priority. Read when asked "what's next" or when scoping new work.

## Known Bugs
- [KNOWN_BUGS.md](KNOWN_BUGS.md) — open issues with root causes, plus repo-hygiene flags. Read before touching an area that might already have a documented issue; update when you find or fix something.

## Architecture
- [ARCHITECTURE.md](ARCHITECTURE.md) — stack, directory layout, routing, state management, Firebase data model, the deterministic engine, Design System v2 tokens, food database, Capacitor/RevenueCat bridge. Read before changing code in an unfamiliar area.

## Engineering Decisions
- [DECISIONS.md](DECISIONS.md) — architectural decisions with evidenced rationale (why Capacitor, why no AI, why no global state library, etc). Read before proposing an alternative to something that may have already been deliberately decided.

## Release
- [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) — Play Store launch checklist by stage, with ENG/OPS/LEGAL ownership and Console items marked Unknown. Read when doing release-track or compliance work.

## User Changelog
- [CHANGELOG.md](CHANGELOG.md) — user-facing summary of completed work. Update when a user-visible feature or fix ships; read when asked to summarize recent changes for a non-engineering audience.

---

**Last full repository audit:** 2026-07-07 (initial reconstruction from git history — see `CLAUDE_MEMORY.md`'s "Reconstructed Baseline"). Trust the documents above over re-scanning the repo unless one of the conditions in skill rule 16 applies.
