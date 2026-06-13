# Vaelor Workflow

## Core Principles

1. Inspect the actual repository before making assumptions.
2. Use code evidence, not speculation.
3. Produce findings before implementation.
4. Prefer deleting complexity over adding complexity.
5. End investigations with a ready-to-paste implementation prompt when action is required.

## Development Workflow

1. Investigate
2. Report findings
3. Create implementation plan
4. Implement
5. Validate (lint/build/runtime)
6. Commit
7. Push

Never skip validation before committing.

## Firebase Rules

- Firebase Console state cannot be verified from code.
- Ask the user to manually verify Firebase Console settings when required.
- Firebase rules, indexes, auth settings, and deployments may require manual checks.

## Vaelor Architecture

- React + Vite SPA
- Firebase Auth
- Firestore
- Deterministic analysis engine
- No Gemini
- No backend server
- No Express
- No server-side API routes

## Design System v2 (Styling)

DS v2 migration is complete. All new UI work must utilize the canonical Design System tokens and helpers.

**Allowed tokens & exports**:
- `COLOR` (from `src/styles/colors`)
- `TEXT` (from `src/styles/colors`)
- `BORDER` (from `src/styles/colors`)
- `BACKGROUND` (from `src/styles/colors`)
- `SURFACE` (from `src/styles/colors`)
- `FONT` (from `src/styles/typography`)
- `TYPE` (from `src/styles/typography`)
- `RADIUS` (from `src/styles/radii`)
- `CARD_RADIUS` (from `src/styles/radii`)

**Banned/Deprecated items**:
- Do not introduce `TYPOGRAPHY` or `UI_ELEMENTS` (fully deprecated).
- Do not introduce alternate styling systems or raw, hardcoded Tailwind values (e.g. `bg-emerald-500` or `p-[10px]`) in user-facing components.

## Investigation Rules

- Search the repository first.
- Trace the complete code path.
- Identify root cause before proposing fixes.
- Verify whether an issue is production-only or local-only.
- Check build impact before deleting files.

## Before Every Commit

Confirm:

- npm run build passes
- No new TypeScript errors introduced
- No dead imports remain
- No duplicate implementations created
- Existing functionality remains intact

## Prompt Format

Use concise prompts:

Role
Objective
Instructions
Avoid long narrative prompts unless explicitly requested.
## Commit Policy

Before every commit:

1. Run `npm run build`
2. Run `npm run lint`
3. Report validation results
4. Summarize changed files
5. Provide the proposed commit message
6. Commit only after validation

Never commit code that has not been validated.

If lint errors exist:
- Determine whether they are pre-existing or introduced by the current changes.
- Do not claim success without explicitly reporting them.

## Repository Priorities

Priority order:

1. Stability
2. Data quality
3. Verification
4. Performance
5. New features

When making recommendations:

- Prefer fixing production issues before adding features.
- Prefer reducing complexity before introducing new systems.
- Prefer deleting dead code before adding new code.
- Verify existing implementations before creating replacements.
- Avoid duplicate code paths.

Current Vaelor priorities:

1. Verify production stability and deployment health.
2. Audit food database quality and remove duplicates/useless entries.
3. Add high-value Indian gym-food entries after audit.
4. Audit repository for duplicate files and duplicate code paths.
5. Improve crash resilience and error handling.

Do not prioritize feature expansion ahead of these items unless explicitly instructed.