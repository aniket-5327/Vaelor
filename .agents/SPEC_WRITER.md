Read these files first, in order:

1. .agents/PROMPT_PREAMBLE.md
2. .agents/SPEC_RECIPE.md
3. .agents/READY_TASKS.md (for style only)

Do NOT implement anything.

# AUDIT / SPEC MODE GATE

This is strictly an AUDIT / SPECIFICATION task.
- Read source code and trace architecture.
- Create and run temporary probes when measurement is required.
- Do NOT edit application source code.
- Do NOT modify production tests.
- Do NOT implement fixes.
- May append or update `.agents/READY_TASKS.md` with the resulting specification.
- Stop immediately after producing the requested specification.

# SOURCE OF TRUTH & MEASUREMENT CONSISTENCY

- Previous assistant messages, model summaries, READY_TASKS entries, and memory files are CONTEXT, NOT EVIDENCE.
- Read actual source files, run probes, and verify current repo state.
- **Measurement Consistency Gate**: If arithmetic and probe output disagree, STOP. Investigate the cause and document the true measured result before writing the specification.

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

# DEFECT VS PRODUCT ENHANCEMENT

Explicitly distinguish between:

A. Engineering defects
- crashes
- races
- state corruption
- lifecycle bugs
- incorrect calculations

B. Product enhancements
- expanding the food database
- adding workouts
- adding templates
- educational content
- legal content
- translations

Both engineering defects and product enhancements produce a READY_TASK.

Do NOT silently convert product enhancement requests into defect investigations.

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

For an Engineering Defect:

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
- For scoring or business-rule calculation engines (e.g. Recovery Engine, Progress Diagnosis, Progress Explanation, Adaptive Targets, Physique Classification, TDEE, FFMI): enumerate all thresholds, weightings, normalizations, clamps, confidence calculations, and downstream consumers.

Every statement must include file:line.

Never assume. Trace everything.

For a Product Enhancement:

- Measure current state (record count, category distribution, storage size).
- Identify gaps.
- Estimate implementation impact (bundle size, search responsiveness, memory).
- Identify authoritative data sources (e.g., USDA FoodData Central, IFCT, OpenFoodFacts, Government datasets, Manufacturer nutrition labels).
- Produce a READY_TASK.

--------------------------------------------------

# FAILURE ANALYSIS

For Engineering Defects:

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

Do not speculate. Every claim must be proven from the code.

Trace every defect from trigger → propagation → root cause.

For Product Enhancements:

Skip failure analysis. Do not search for non-existent bugs when evaluating product enhancements.

--------------------------------------------------

# ROOT CAUSE

If an engineering defect exists:

Trace it upstream.

Find the earliest incorrect decision.

Do not stop at symptoms.

Do not recommend fixes.

--------------------------------------------------

# ENGINEERING DECISION

Whenever multiple technically valid implementations exist, the READY_TASK must include an Engineering Decision section documenting:

- Rejected options
- Reason each option was rejected
- Chosen approach
- Reason it was selected

This ensures future engineers understand why a solution exists rather than only what it does.

--------------------------------------------------

# READY_TASK

For an engineering defect or product enhancement:

Follow `.agents/SPEC_RECIPE.md` exactly.

Probe.

Measure.

Delete probes.

Measure mutations (for defect tasks).

Verify line numbers immediately before writing.

Append ONE READY_TASK to `.agents/READY_TASKS.md`.

The READY_TASK is NOT complete until:

- every exported function is accounted for
- every caller is enumerated
- every consumer is enumerated
- every branch is represented (or gap measured for product enhancements)
- every threshold is measured
- every mutation candidate has been identified (for defect tasks)
- authoritative data sources are explicitly identified (for dataset/content creation or expansion)
- Engineering Decision section is included if multiple valid options existed
- acceptance commands are executable
- every file:line reference has been re-verified immediately before writing

For dataset expansion or content addition, the READY_TASK MUST specify the authoritative source(s) (e.g., USDA FoodData Central, IFCT, OpenFoodFacts, Government datasets, Manufacturer nutrition labels).

The READY_TASK must contain only measured values.

Do not calculate.

Do not estimate.

Do not invent expected behaviour or model-knowledge production data.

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
