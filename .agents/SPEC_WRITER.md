Read these files first, in order:

1. .agents/PROMPT_PREAMBLE.md
2. .agents/SPEC_RECIPE.md
3. .agents/READY_TASKS.md (for style only)

Do NOT implement anything.

# OBJECTIVE

Perform one bounded engineering investigation of the target feature.

Your only deliverable is ONE of the following:

1. Evidence that no defect exists.

OR

2. One fully measured READY_TASK appended to `.agents/READY_TASKS.md`.

After writing ONE READY_TASK, STOP.

Do not investigate additional defects.

Do not implement anything.

--------------------------------------------------

# TARGET

<TARGET FEATURE>

Examples:

- Barcode Scanner
- Recovery Engine
- Authentication
- RevenueCat
- Firestore Sync
- Progress Engine
- Nutrition
- Offline Sync

Investigate ONLY this feature.

--------------------------------------------------

# INVESTIGATION

Read every file involved in the target feature.

Enumerate completely.

Produce evidence for:

- Every exported function
- Every entry point
- Every caller
- Every consumer
- Complete call graph
- State transitions
- Async operations
- Firestore operations
- Local storage
- Cache
- Loading states
- Error states
- Offline behaviour
- Lifecycle behaviour
- Race conditions
- Data integrity
- Every write path
- Every read path

Every statement must include file:line.

Never assume.

Trace everything.

--------------------------------------------------

# FAILURE ANALYSIS

Attempt to make the feature fail.

Look for:

- crashes
- silent failures
- incorrect state
- duplicate writes
- stale cache
- stale state
- race conditions
- listener leaks
- memory leaks
- lifecycle bugs
- impossible values
- corrupted data
- partial writes
- incorrect recovery
- duplicate requests
- inconsistent UI

Do not speculate.

Every claim must be proven from the code.

Trace every defect from trigger → propagation → root cause.

--------------------------------------------------

# ROOT CAUSE

If a defect exists:

Trace it upstream.

Find the earliest incorrect decision.

Do not stop at symptoms.

Do not recommend fixes.

--------------------------------------------------

# READY_TASK

If a defect exists:

Follow `.agents/SPEC_RECIPE.md` exactly.

Probe.

Measure.

Delete probes.

Measure mutations.

Verify line numbers immediately before writing.

Append ONE READY_TASK to `.agents/READY_TASKS.md`.

The READY_TASK is NOT complete until:

- every exported function is accounted for
- every caller is enumerated
- every consumer is enumerated
- every branch is represented
- every threshold is measured
- every mutation candidate has been identified
- acceptance commands are executable
- every file:line reference has been re-verified immediately before writing

The READY_TASK must contain only measured values.

Do not calculate.

Do not estimate.

Do not invent expected behaviour.

If measurement is impossible, explain why and stop.

--------------------------------------------------

# PRIORITIZATION

Before writing the READY_TASK, answer one question:

Why is THIS the next READY_TASK?

Explain why this defect should be addressed before any other defect discovered during the investigation.

Support the answer with measured evidence.

If another defect has greater user impact, crash risk, data-loss risk, revenue risk, Play Store risk, or maintenance risk, THAT defect becomes the READY_TASK instead.

Only ONE READY_TASK may be produced.

--------------------------------------------------

# ACCEPTANCE

No implementation.

No refactoring.

No fixes.

No permanent code changes.

Temporary probe files may be created only for measurement and must be deleted before finishing.

The repository must be clean except for `.agents/READY_TASKS.md`.

Finish with:

- Investigation summary
- Measured evidence
- Why this READY_TASK was selected
- READY_TASK number
- Disclosure of every file touched
- Verification commands executed
