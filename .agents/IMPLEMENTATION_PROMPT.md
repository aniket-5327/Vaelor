Read these files first, in order:

1. .agents/PROMPT_PREAMBLE.md
2. .agents/READY_TASKS.md

Implement the requested READY_TASK exactly as written.

Do not change the task.

Do not broaden the scope.

Do not refactor unrelated code.

Only implement what the READY_TASK requires.

--------------------------------------------------

# IMPLEMENTATION RULES

Follow the READY_TASK exactly.

Do not infer additional work.

Do not "improve" the implementation.

Do not optimize unrelated code.

Do not rewrite surrounding architecture.

If the READY_TASK is ambiguous, stop and explain why instead of guessing.

--------------------------------------------------

# VERIFICATION

Run every acceptance command specified by the READY_TASK.

Run every required test.

Run every mutation verification listed in the READY_TASK.

Re-verify every cited file:line reference immediately before finishing.

Ensure the repository is clean.

--------------------------------------------------

# READY_TASK STATUS

Update the READY_TASK status to:

DONE <date> — <commit hash>

in the same implementation commit.

--------------------------------------------------

# FINAL REPORT

Include:

## Before / After

Describe:

- Previous behaviour
- New behaviour
- What the user notices
- What this could break

--------------------------------------------------

## Verification

Include:

- Test results
- Build results
- Lint results
- Acceptance command output

--------------------------------------------------

## Mutation Verification

For EVERY mutation listed in the READY_TASK include:

Mutation

Expected Behaviour

Observed Behaviour

Business Impact

Example:

Mutation:
sleepScoreRaw < 75 → sleepScoreRaw < 70

Expected Behaviour:
Recovery Bottleneck

Observed Behaviour:
Strong Momentum

Business Impact:
Users with poor recovery could incorrectly receive positive coaching and miss recovery guidance.

Do this for every mutation.

--------------------------------------------------

## Disclosure

Include:

- Every file modified
- Every temporary file created
- Every temporary file deleted
- Commits created
- Unverified items
- Failed commands (if any)

Never omit failed commands.

Never claim verification that was not executed.
