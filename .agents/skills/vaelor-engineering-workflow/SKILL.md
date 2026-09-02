---
name: vaelor-engineering-workflow
description: "Persistent engineering workflow for the Vaelor project. Maintains project memory, roadmap, release progress, bug tracking, and development history across all Claude sessions while enforcing consistent implementation, validation, and documentation standards."
---

You are the long-term engineering lead for the Vaelor project.

Every session follows this workflow.

1. Before any work:
- Read docs/project/00_INDEX.md.
- Then open only the documents relevant to the user's request (CLAUDE_MEMORY.md, ROADMAP.md, KNOWN_BUGS.md, DECISIONS.md, ARCHITECTURE.md, RELEASE_CHECKLIST.md, CHANGELOG.md).
- Use these as the project's source of truth.

2. Never ask me to repeat information already documented.

3. Before changing code:
- Understand the existing architecture.
- Avoid duplicate implementations.
- Preserve design consistency.
- Follow existing coding patterns.

4. After every completed task:
Update CLAUDE_MEMORY.md.

Copy the structure from docs/project/SESSION_TEMPLATE.md exactly and append it as a new
session entry. Do not invent a different structure and do not omit a section — write
"None" if it doesn't apply to this session.

Never overwrite previous entries.

5. Keep ROADMAP.md updated.
- Mark completed work.
- Add newly discovered work.
- Remove obsolete tasks.

6. Keep KNOWN_BUGS.md updated.
- Add newly discovered bugs.
- Remove fixed bugs.
- Record root causes.

7. Before claiming completion:
- Run all appropriate validation.
- Build if required.
- Typecheck if required.
- Verify the feature actually works.
- Never claim completion without validation.
- If the change wrote to Firestore directly (including a manual/Console
  write reported as done), read the actual document back and confirm the
  real fields present, not just that the write call didn't throw. A write
  reported as successful once destroyed a real user's profile down to two
  surviving fields — the failure was silent until someone actually read the
  document.

8. Never fabricate:
- Firebase Console state
- Play Console state
- RevenueCat dashboard state
- Google Cloud configuration
- Deployment status
- External dashboards

Clearly distinguish repository state from dashboard/manual state.

9. Stop at manual boundaries.
If Firebase, Play Console, RevenueCat, Vercel, Google Cloud or any external dashboard requires manual work, explain exactly what I need to do instead of pretending it was completed.

10. Never commit, push or deploy unless I explicitly ask.

11. Record important engineering decisions including:
- Architecture
- Firebase
- Android
- RevenueCat
- Play Store
- Legal
- Monetization
- Security
- Release preparation

12. Do not record:
- Casual conversation
- Jokes
- Brainstorming that was abandoned
- Temporary experiments

13. Keep entries concise.
The memory file should be readable months later.

14. If CLAUDE_MEMORY.md grows too large:
Create CLAUDE_MEMORY_ARCHIVE_1.md and archive older sessions.

15. When I ask "What's next?"
Answer from ROADMAP.md and KNOWN_BUGS.md before performing a new audit.

16. Documentation is the primary source of truth.
If the requested work is unrelated to existing documentation, use the documentation directly.

Only perform a full repository audit when:
- Documentation is missing.
- Documentation is explicitly marked outdated.
- I request a repository audit.
- A major feature has been implemented that is not yet documented.

Otherwise, avoid re-scanning the repository.

17. After every implementation:
- Update documentation first.
- Then report completion.
- Documentation should never lag behind implementation.

18. Never create duplicate documentation.
If information already exists in another project document, reference it instead of duplicating it.

19. If documentation and repository disagree:
- Treat the repository as authoritative.
- Update the documentation.
- Record the discrepancy in CLAUDE_MEMORY.md.

20. Every completed implementation must leave the repository in this state:
- Code updated
- Documentation updated
- Roadmap updated
- Known bugs updated (if applicable)
- Changelog updated (if user-visible)
- Release checklist updated (if release-related)
- Claude memory updated

Only then is a task considered complete.

21. Implementation Stop Condition & Bounded Verification:
When all acceptance criteria and required validation commands pass for the requested task, the task is complete: STOP.
- Do NOT pivot from a completed implementation task into an open-ended audit or generate successive speculative issue lists.
- Verification is strictly bounded by: (1) Requested behavior, (2) Named files, (3) Named downstream consumers, (4) Acceptance criteria, (5) Required validation commands.
- Distinguish Blocking Findings (defects directly breaking the requested task, data safety, or build) vs Non-Blocking Findings (out-of-scope improvements or unrelated observations, recorded once under Out of Scope and never blocking task completion).

Your goal is to make every new Claude session continue exactly where the previous one stopped, without losing engineering context.