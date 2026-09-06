# Ready tasks

Fully specified work, written while the context that produced it still existed.

**How to use this file.** Paste the preamble from `PROMPT_PREAMBLE.md`, then
write one line: *"Implement task 1 from `.agents/READY_TASKS.md`. Follow it
exactly."* That is the whole workflow. Everything an agent needs — the defect,
the evidence, every call site, the per-site decision, and the acceptance
commands — is below.

**Why this file exists.** A short instruction like "implement" only works when
the ambiguity was removed in advance. It resolves against whatever context
exists; in a fresh session that is nothing, and the gap gets filled by guessing.
These specs are that context, made durable. Written 2026-08-04.

**Rules for adding a task here.** It is not ready unless every one of these is
true: the defect is quoted from real code with `file:line`; every call site is
enumerated, not described; each site has a stated decision; acceptance is a
command whose output can be pasted. If you cannot write those, the task is not
ready — investigate first.

> **Writing a new task? Read `.agents/SPEC_RECIPE.md` first.** It is the
> seven-step procedure every task below was produced by — probe, measure,
> delete the probe, build the table from measured output, a fixture either side
> of every threshold, one mutation per behaviour group with `sed`-verified line
> numbers, acceptance last. It exists because that procedure is mechanical, and
> the person who used to run it is gone.

> [!WARNING]
> **DO NOT BLINDLY TRUST "Status: open".** Tasks may have been completed in a
> previous session without this file being updated. Always verify against the
> actual codebase first before reporting that a task is outstanding.

### How to enumerate call sites without missing three of them

Every spec in this file under-counted at least once on 2026-08-04. All three
misses came from the same habit — trusting a grep pattern. Use all three checks:

1. **`grep "name("` misses function references.** `useState(loadNotificationPrefs)`
   passes the loader without calling it, so the paren never appears. Same for
   anything handed to `.then()`, `map()`, or an event handler. Task 1's spec said
   16 sites; there were 17.
2. **Do not filter out the module's own file.** Task 4's enumeration ran
   `grep -v "^src/utils/templates.ts"` to avoid noise, which hid three internal
   callers — and `markTemplateDeletedLocally` was the worst defect in the whole
   task: `cached.map(...)` over an assumed-empty list writes `[]` back, so
   deleting one template destroyed every other one. A module calling its own
   loader is still a call site.
3. **Change the signature first and let `tsc --noEmit` list them.** This catches
   both misses above, and a missed site becomes a build error instead of a silent
   gap. But it is not sufficient on its own: it only finds code that *calls* the
   loader, never code deriving from React state that was seeded by one. That gap
   is what task 3 exists for.

Use 3 as the enumerator, and 1 and 2 as the sanity check on your stated count.

---

## Getting an agent to draft a spec for you

Every task below was written by hand. That is the expensive part and the part
that does not transfer, so here is how to get most of it drafted.

Split it in two. **Never ask for the defect and the decisions in one prompt** —
you get a worse version of both.

**Prompt 1 — the survey.** An enumerable sweep (see `AGENTS.md` for the shape).
Count the target set yourself first and state the number. Ask for `file:line`,
verbatim quoted code, and what currently happens. **Explicitly forbid
recommendations.** This part is reliable: three clean runs as of 2026-08-04.

**Prompt 2 — the consequence trace.** This is the one that matters, and it is
phrased to avoid asking for a judgement at all:

```
For each site in the table below, answer one question with evidence:

  If this value is WRONG — empty when it should have data, or a default when
  the real setting was unreadable — what gets written to storage or Firestore
  as a result, and by which line?

Trace it. Give me file:line for every step, and paste the real code. If the
value cannot reach a write, say so and show me why: name what consumes it and
stop there. "Display only" is a claim about the whole downstream path, not
about this line — do not assert it without tracing it.

Do not tell me what to do about any of this. Just the traces.
```

**Why it is phrased that way.** Asking "what should this site do?" invites a
plausible answer that is expensive to check. Asking "what gets written if this
is wrong?" produces a chain of `file:line` you can verify in a minute, and the
decision usually falls straight out of it.

This is not theoretical. Task 1's spec labelled five `useState` initializers
"display only" and gave them a `?? []` fallback. That was wrong — mutation
handlers read that state back and persist it, so a failed mount read still let
one delete write [] over intact storage. The trace question above would have
caught it: writing the chain for `App.tsx:646` forces you to check whether
`foodLogs` ever reaches a write, and it does.

---

### Task 43 — Replace journey-relative week numbering with canonical Monday–Sunday calendar weeks

**Status:** OPEN — specification written 2026-09-06 after independent repository audit + Anti-Gravity audit reconciliation. No implementation performed.

### OBJECTIVE

Replace Vaelor's journey-relative `Day 1–7`, `Day 8–14`, … weekly model with one canonical **Monday–Sunday calendar-week model** for calendar-week features, while preserving the separate 04:30 adherence-day model and separate rolling 7-day analytics model. Historical weekly snapshots must never be silently relabeled as calendar weeks without an explicit migration/recomputation policy.

### FILES IN SCOPE

```text
src/App.tsx
src/types.ts
src/utils/timeTracker.ts
src/utils/recoveryEngine.ts
src/utils/trainingEngine.ts
src/utils/firebase.ts
src/utils/storageSync.ts
src/components/WeeklyReportScreen.tsx
src/components/ProgressScreen.tsx
src/components/RecoveryScreen.tsx
firestore.rules
src/utils/trainingIntelligence.test.ts
src/utils/recoveryEngine.test.ts
src/utils/storageSync.test.ts
src/components/TodayLoggedMeals.test.ts
src/components/BiomechanicalSandbox.test.ts
src/utils/bioCalculators.test.ts
```

Nothing else unless measurement proves a directly required dependency; stop and document any additional file before modifying it.

### WHY

The current repository contains multiple independent date models. The Weekly Snapshot generator in `src/App.tsx` derives `currentActiveWeek = Math.ceil(daysSinceStart / 7)` and then uses `(wNum - 1) * 7 + 1` / `wNum * 7` to construct each report window. It labels snapshots `Week ${wNum} Complete` and `Days ${weekStartDayNum}-${weekEndDayNum}`. These semantics are persisted in `WeeklySnapshot` and in Firestore documents whose IDs are `week-${weekNumber}`. The snapshot interface contains `weekNumber`, `weekStartDay`, `weekEndDay`, `label`, and `dayRange`. fileciteturn4file0L2-L2 fileciteturn13file0L2-L2 fileciteturn10file0L2-L2

The 04:30 adherence-day model is separate and must remain intact. `getAdherenceDate()` subtracts four hours and thirty minutes before deriving the adherence date, and `resolveAdherenceDay()` prefers the creation-time stamped value. fileciteturn3file0L2-L2

The Recovery engine is also a separate rolling 7-day system: `oneWeekAgoTs = currentTime - 7 * msPerDay`, followed by filtering recent logs from that timestamp. This must not be converted to Monday–Sunday merely because the calendar-week model changes. fileciteturn11file0L2-L2

Progress currently has its own modulo-7 cycles derived from the first timestamp of each log type and renders `Day 1–Day 7` for sleep/calories. Those independent cycles can be out of phase across log types, so calendar-week consumers must be brought onto one canonical week boundary instead of retaining separate modulo-7 definitions. fileciteturn12file0L2-L2

The repository process requires measurement before expected values are written into a READY_TASK and requires exactly one task, explicit engineering decisions, re-verified line references, and acceptance commands last. `.agents/SPEC_RECIPE.md` and `.agents/SPEC_WRITER.md` require this sequence and prohibit implementation during specification work. fileciteturn16file0L2-L2 fileciteturn17file0L2-L2

### ENGINEERING DECISION

**Decision boundary 1 — preserve separate time models.**

Rejected: converting every seven-day calculation to Monday–Sunday.

Reason: Recovery is explicitly a trailing seven-day physiological window, and calibration is a consecutive-day streak model. These are not calendar-week concepts. The change therefore targets calendar-week consumers only.

Selected: define one canonical Monday–Sunday week model for features that conceptually mean a calendar week, while preserving the existing 04:30 adherence-day model and rolling 7-day Recovery model.

**Decision boundary 2 — do not silently relabel existing persisted snapshots.**

Rejected: reassign existing `week-0001`, `week-0002`, … snapshots to new calendar boundaries by changing their labels/metadata only.

Reason: snapshots contain derived scores, narratives, weight trends, and training aggregates computed from their original window. Relabeling without recomputation would make the stored metadata disagree with the data underlying the metrics. The Firestore document ID is currently derived from `weekNumber`, so naïvely generating the new Week 1 under the same key can overwrite the old Week 1 document. fileciteturn13file0L2-L2 fileciteturn10file0L2-L2

Selected: the implementation must explicitly preserve, migrate/recompute, or reset historical snapshots according to the final migration policy. It must not silently mix old journey-relative snapshots and new calendar snapshots under the same semantic identity.

**Decision boundary 3 — exact Monday boundary semantics must be explicit.**

Rejected: assuming that “calendar week” automatically means “Monday 04:30 → following Monday 04:30.”

Reason: Vaelor currently has a 04:30 adherence-day concept, but “calendar week” normally denotes Monday through Sunday at calendar boundaries. The repositories' existing code does not prove that these two concepts should be merged.

Selected: the final implementation must define, test, and centralize the exact relationship between raw timestamps, stamped adherence days, and Monday–Sunday calendar-week membership. Do not infer this silently from the 04:30 model.

**Decision boundary 4 — one canonical week helper.**

Rejected: retaining independent week arithmetic in App.tsx, ProgressScreen.tsx, and future screens.

Reason: the current Progress implementation already maintains independent modulo-7 cycles. Independent definitions create semantic divergence.

Selected: introduce one canonical calendar-week calculation seam and route calendar-week consumers through it. The exact API/key format must be chosen from the measured repository architecture during implementation; this spec deliberately does not invent a signature.

### TRAPS

- `getAdherenceDate()` is not the same thing as calendar-week membership. Preserve the 04:30 rollover unless a separate explicit requirement changes it. fileciteturn3file0L2-L2
- `computeRecoveryData()` uses a rolling seven-day window. Do not replace it with Monday–Sunday. fileciteturn11file0L2-L2
- `computeWeeklyTrainingSummary()` accepts explicit `startTime` / `endTimeExclusive`; the week semantics belong to its caller, not the aggregation function itself. fileciteturn29file0L2-L2
- `WeeklySnapshot.weekNumber` currently participates in Firestore identity. A schema/identity change requires coordinated Firebase/rules/storage handling. fileciteturn10file0L2-L2
- Progress has independent modulo-7 cycles for sleep, weight, and calorie charts. Do not leave calendar-week consumers split across old and new definitions. fileciteturn12file0L2-L2
- Historical snapshot objects include scoreVersion and many derived values. Do not recompute or relabel history implicitly. fileciteturn13file0L2-L2
- `Date.prototype.getDay()` uses Sunday=0 and Monday=1; Monday-first indexing must be implemented deliberately and tested at both Monday and Sunday boundaries.
- Do not use fixed `86400000` arithmetic across local-calendar boundaries where DST can alter wall-clock time; prefer calendar-date operations or a measured timezone-safe strategy.
- Existing repository guidance requires real probe output for expected values. Do not invent numeric acceptance values from arithmetic alone. fileciteturn16file0L2-L2

### TARGET SET

The repository audits established the primary migration surface below, but **this task requires the implementer/spec reviewer to re-enumerate and verify every site before editing** because current line numbers are not durable and search results can miss indirect references.

#### Calendar-week consumers — 4 primary groups

1. `src/App.tsx` — weekly snapshot generation/backfill and its persisted metadata.
2. `src/components/WeeklyReportScreen.tsx` — weekly report presentation and any locally derived week range.
3. `src/components/ProgressScreen.tsx` — sleep/weight/calorie seven-day cycles and labels.
4. Callers of `computeWeeklyTrainingSummary()` and any downstream code that supplies or interprets weekly ranges.

#### Time models that must be explicitly preserved — 3 groups

1. `src/utils/timeTracker.ts` — 04:30 adherence-day semantics.
2. `src/utils/recoveryEngine.ts` / `src/components/RecoveryScreen.tsx` — rolling 7-day Recovery semantics and consecutive calibration semantics.
3. `src/utils/usageLimits.ts` and daily-usage consumers — calendar-midnight quota semantics. These files are not in the initial mutation surface because the audit found no dependency on calendar-week identity; verify and leave untouched unless a direct dependency is proven.

#### Persistence surfaces — 4 groups

1. `WeeklySnapshot` type/schema.
2. LocalStorage weekly snapshot loading/saving/cleaning.
3. Firestore weekly snapshot document identity and writes.
4. Firestore rules for the weeklySnapshots subcollection.

### FINDINGS

1. The current Weekly Snapshot implementation is explicitly journey-relative. fileciteturn4file0L2-L2
2. Firestore snapshot IDs are deterministic from integer weekNumber (`week-0001`, etc.). fileciteturn10file0L2-L2
3. Raw food, sleep, weight, and workout logs are not identified by a stored week number; their timestamps/adherence-day fields remain the raw source data. This means the primary migration object is derived week grouping and snapshot persistence, not rewriting raw logs.
4. Recovery's rolling 7-day semantics are independent of calendar-week semantics. fileciteturn11file0L2-L2
5. The current Progress modulo-7 cycle is independently anchored per log type. fileciteturn12file0L2-L2
6. `computeWeeklyTrainingSummary()` is already a pure bounded-window aggregator. fileciteturn29file0L2-L2
7. The June 12, 2026 commit that introduced journey-relative weeks deliberately replaced a prior Mon–Sun model. The migration therefore reverses an intentional product decision and must not assume the old implementation is still present elsewhere. fileciteturn27file0L3-L7

### DO NOT

- Do not modify `computeRecoveryData()` from rolling 7-day semantics merely to make it fit Monday–Sunday.
- Do not modify `getAdherenceDate()` or the 04:30 adherence-day rollover as collateral work.
- Do not silently rename existing historical snapshots to calendar-week labels.
- Do not overwrite Firestore `week-XXXX` documents with semantically different windows without an explicit migration decision.
- Do not rewrite raw food/sleep/weight/workout log schemas unless a directly measured dependency proves it necessary.
- Do not retain separate calendar-week arithmetic in multiple screens after the migration.
- Do not change unrelated daily usage, notification, streak, or macrocycle duration semantics merely because they contain the word “day” or “week”.
- Do not add implementation code while producing or reviewing this task.

### ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```text
### Current-tree line-reference re-check
<re-verify every file:line cited by this task against the clean tree; include the actual command output>

### Target-set enumeration
<show the command(s) used to enumerate calendar-week sites and the resulting counted set; every returned site must appear in the final migration table>

### Probe results — boundary matrix
<real probe output covering at minimum: Sunday→Monday boundary, Monday→Sunday span, current-day/in-progress week, first-day/partial-history behavior, a timestamp before/after 04:30, and a timezone/DST-sensitive case where supported>

### Historical snapshot probe
<real probe output showing what existing WeeklySnapshot data/keying would do under the candidate migration strategy; include collision/orphan behavior>

### npm test
<paste real output>

### npm run lint
<paste real output>

### npm run build
<paste real output>

### Mutation Verification
<one block per mutation selected from each behavior group, with Mutation, Expected Behaviour, Observed Behaviour, Business Impact; every mutation must be applied, measured, and reverted>

### git status --short
<paste real output — only .agents/READY_TASKS.md may be modified for this specification task>
```

Acceptance is last by repository rule. The implementation task that follows this spec must preserve these same semantic boundaries and must not substitute a rolling seven-day model for a calendar week or vice versa.

### DISCLOSURE

**Files modified:** `.agents/READY_TASKS.md` only.

**Temporary files:** None created by this writing pass.

**Implementation:** None.

**Firebase:** Not accessed or modified.

**Unverified:** Production Firestore contents were not inspected; live user snapshot distribution and any external migration tooling remain unverified. The exact product policy for historical snapshots and partial first calendar weeks is intentionally left for measured implementation/spec review rather than invented here.

**Verification:** Repository process files, current source excerpts, current package scripts, and the historical journey-week commit were read from the live `main` tree before this task was appended. No application code or production tests were changed.