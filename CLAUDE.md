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