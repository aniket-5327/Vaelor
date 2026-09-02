Read these files first, in order:

1. .agents/PROMPT_PREAMBLE.md
2. .agents/READY_TASKS.md

Implement the requested READY_TASK exactly as written.

Do not change the task.

Do not broaden the scope.

Do not refactor unrelated code.

Only implement what the READY_TASK requires.

--------------------------------------------------

# IMPLEMENTATION MODE GATE

This is strictly an IMPLEMENTATION task.
- Read the requested `READY_TASK` from `.agents/READY_TASKS.md`.
- Implement exactly what the `READY_TASK` requires.
- Do NOT rewrite or regenerate the task specification.
- Do NOT fix unrelated findings or refactor code outside the named task scope.
- Do NOT expand scope because a "better" implementation seems possible.

--------------------------------------------------

# IMPLEMENTATION RULES

Follow the READY_TASK exactly.

Do not infer additional work.

Do not "improve" the implementation beyond what was requested.

Do not optimize unrelated code.

Do not rewrite surrounding architecture unless the READY_TASK explicitly requires it.

If the READY_TASK is ambiguous, stop and explain why instead of guessing.

--------------------------------------------------

# STOP CONDITION & BOUNDED VERIFICATION

Once the requested `READY_TASK` scope has been implemented and all required acceptance checks and commands pass:

STOP.

- Do NOT continue searching the repository for additional problems.
- Do NOT reopen unrelated areas because a possible improvement or risk was noticed.
- Do NOT produce a new list of "2 more issues", "3 more issues", or similar speculative findings unless those findings directly prevent the requested task from being correct or safe to ship.

## Bounded Verification Surface
For implementation tasks, verification is strictly bounded by:
1. Requested behavior
2. Named files
3. Named downstream consumers
4. Acceptance criteria
5. Required commands

Do not expand the verification surface after these are satisfied.

## Finding Classification
- BLOCKING FINDING: A defect that directly affects the requested task, its acceptance criteria, data safety, build integrity, or required downstream behavior.
- NON-BLOCKING FINDING: Anything outside the requested scope. Non-blocking findings must be listed once under "Out of Scope" in the final report and must NOT trigger another audit or block task completion.

--------------------------------------------------

# ARCHITECTURAL IMPACT ANALYSIS

Architectural Impact Analysis is REQUIRED whenever implementation changes:
- application behaviour
- business logic
- state management
- lifecycle
- navigation
- storage
- Firestore
- async behaviour
- scoring systems
- business-rule calculations

Identify before editing:
- entry points
- ownership
- call graph
- data flow
- state flow
- lifecycle
- async flow (if applicable)
- storage interactions
- Firestore interactions (if applicable)
- navigation interactions (if applicable)

Only after understanding the architecture should implementation begin. Prevent editing symptoms instead of causes.

EXEMPTION: Architectural Impact Analysis is NOT required for purely visual UI work such as:
- spacing
- margins
- padding
- colors
- typography
- icons
- sizing
- positioning
- border radius
- shadows
- animation timing
- visual polish

For purely visual work, implementation may proceed without a full architectural trace.

--------------------------------------------------

# PRODUCT BEHAVIOUR PROTECTION

Implementation must never make irreversible product decisions.

If implementation requires changing intended product behaviour:

STOP

unless the READY_TASK explicitly defines the intended behaviour.

Implementation may fix defects. Implementation may not redefine product behaviour.

--------------------------------------------------

# PRODUCTION DATASETS & PROVENANCE

Production datasets are NOT source code.

Examples:
- food databases
- workout libraries
- exercise libraries
- educational content
- translations
- legal documents

## Authoritative Sources Gate & Versioning

Whenever production datasets are created or expanded, implementation MUST verify that the authoritative source is specified in the READY_TASK (e.g., USDA FoodData Central, IFCT, OpenFoodFacts, Government datasets, Manufacturer nutrition labels).

If no authoritative source is specified in the READY_TASK:

STOP.

Report: "Blocked: production data provenance is unspecified."

Do NOT invent production data from model knowledge.

Implementation MUST report dataset versioning (e.g., "April 2025 Snapshot").

## Multi-source Data Attribution

If production datasets originate from multiple sources, every record must remain attributable to its source. Future engineers must always be able to determine where any production record originated.

## Large Dataset Rule

Before modifying or adding more than 25 production records, implementation MUST answer:

1. Where did the data come from?
2. Can another engineer reproduce it?
3. Can another engineer audit it?
4. Can the dataset be updated later?

If any answer is NO:

STOP.

--------------------------------------------------

# SCORING ENGINE DISCIPLINE

Applies ONLY when modifying an EXISTING scoring or business-rule calculation system.

Examples of applicable scoring and business-rule systems:
- Recovery Engine
- Progress Diagnosis
- Progress Explanation
- Training Engine
- Physique Classification
- Adaptive Targets
- TDEE
- FFMI
- Confidence calculation systems
- Threshold systems
- Weighting systems
- Normalization systems

Does NOT apply to:
- CSS percentages
- layout math
- animation timing
- styling calculations
- helper arithmetic
- icon sizing
- one-off expressions

Whenever modifying an existing scoring system:

1. Identify every score threshold.
2. Identify every weighting.
3. Identify every normalization.
4. Identify every clamp.
5. Identify every confidence calculation.
6. Identify every downstream consumer.

Before changing code:
- Measure the existing outputs using probe fixtures.

After implementation:
- Measure the outputs again.

Never describe score changes qualitatively. Always report exact measured numeric values.

--------------------------------------------------

# VERIFICATION & REPORTING DISCIPLINE

Run every acceptance command specified by the READY_TASK.

Run every required test.

Run every mutation verification listed in the READY_TASK.

Re-verify every cited file:line reference immediately before finishing.

Ensure the repository is clean.

Every statement made in an implementation report must be supported by one of:
- measured data
- source code
- command output
- manual verification

Do not include unsupported claims. Do not infer user-visible behaviour without evidence.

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

- Test results (Verified automatically)
- Build results (Verified automatically)
- Lint results (Verified automatically)
- Acceptance command output

Explicitly distinguish between:
- Verified manually
- Verified automatically
- Not verified

Never imply manual testing that was not performed.

--------------------------------------------------

## Score Impact & Calibration (if scoring modified)

Include:

- BEFORE measured values
- AFTER measured values
- Business impact
- Mutation verification

--------------------------------------------------

## Production Data Review (if dataset modified)

Include:

- Source
- Version / Snapshot
- Import method
- Normalization
- Validation
- Duplicate detection
- Records skipped
- Records added
- Multi-source attribution status
- Bundle impact
- Search impact (if applicable)
- Anything that could not be verified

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

--------------------------------------------------

# EXIT PATH CONSOLIDATION

When fixing lifecycle, navigation, modal, overlay, scanner,
or state-cleanup bugs:

1. Enumerate every exit path for the feature before changing code.

2. Route every exit path through one shared teardown function.

3. Do not duplicate cleanup logic across multiple handlers.

4. The teardown function must be responsible for releasing all
   resources owned by the feature (state, listeners, timers,
   media streams, overlays, pending flows, etc.).

5. If no suitable teardown function exists, create exactly one
   and route every exit path through it.

6. During verification, manually confirm every exit path reaches
   that teardown function exactly once.
