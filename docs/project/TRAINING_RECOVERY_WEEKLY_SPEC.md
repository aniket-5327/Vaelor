# Training → Recovery + Weekly Intelligence Integration

**Status:** SPEC READY · **Priority:** P1
**Written 2026-08-28 from current repository state.** Written following `.agents/SPEC_WRITER.md` and `.agents/SPEC_RECIPE.md`.

## OBJECTIVE

Make logged workout activity available to the Recovery and Weekly Intelligence pipelines without changing the existing Recovery Score formula or creating a Training ↔ Recovery circular dependency.

## FILES IN SCOPE

```text
src/types.ts
src/utils/recoveryEngine.ts
src/utils/trainingEngine.ts
src/utils/recoveryEngine.test.ts
src/utils/trainingEngine.test.ts
src/App.tsx
src/components/RecoveryScreen.tsx
src/components/WeeklyReportScreen.tsx
```

Nothing else. This specification is implementation-only; do not modify any other file unless the implementation task is stopped and the scope is re-specified.

## WHY

Training already consumes Recovery and Progress output, but the dependency is one-way. `computeRecommendedSets()` accepts `recoveryData` and `progressDiagnosis`, and the Training engine documentation explicitly says it reads those outputs rather than writing back into Recovery. `computeTrainingContext()` currently assembles Recovery from only food, sleep, and weight logs. (`src/utils/trainingEngine.ts:1-20, 95-190`).

The Recovery engine input contract currently contains only `foodLogs`, `sleepLogs`, and `weightLogs`. No `WorkoutLog[]` enters `computeRecoveryData()`. (`src/utils/recoveryEngine.ts:18-31`).

`WorkoutLog` already exists as a persisted domain type with `exerciseName`, `setsPerformed`, `recommendedSets`, `timestamp`, and `adherenceDay`. (`src/types.ts:155-166`).

`WeeklySnapshot` currently contains Recovery, Nutrition, Sleep, Weight, warnings, and top actions, but no training metrics. (`src/types.ts:168-220`).

The completed-week snapshot generator in `App.tsx` currently filters `weekFood`, `weekSleep`, and `weekWeight`, but does not filter `weekWorkout`; it therefore cannot record training activity in a weekly snapshot. (`src/App.tsx:2390-2397`).

The generator skips a completely empty week when all three existing log sets are empty. Workout-only activity therefore cannot make a week eligible for snapshot generation. (`src/App.tsx:2398-2401`).

The snapshot object written by `App.tsx` contains no training fields. (`src/App.tsx:2550-2583`).

The weekly-snapshot effect dependency list contains `foodLogs`, `sleepLogs`, and `weightLogs`, but not `workoutLogs`. (`src/App.tsx:2600-2602`).

The Weekly Report renderer currently exposes Nutrition and Sleep sections and generates share text from Nutrition, Sleep, Issues, and Primary Focus. It has no Training section. (`src/components/WeeklyReportScreen.tsx:39-77`).

## ENGINEERING DECISION

**Rejected option 1 — Make training a fifth weighted component of the existing Recovery Score.** Rejected for this task. The repository defines the current Recovery Score as a four-factor model: Sleep 35%, Nutrition 30%, Consistency 20%, Weight Trend 15%. (`src/utils/recoveryEngine.ts:1-14`). Changing those weights would alter the meaning of existing scores and would require a score-versioning and historical migration decision. `WeeklySnapshot.scoreVersion` already exists specifically to identify the scoring formula used to create a snapshot. (`src/types.ts:183-192`).

**Rejected option 2 — Let Recovery call Training.** Rejected. `trainingEngine.ts` already depends on `recoveryEngine.ts` and `progressDiagnosisEngine.ts`. Making Recovery depend on Training would create the circular dependency the current architecture explicitly avoids. (`src/utils/trainingEngine.ts:1-20`).

**Chosen approach — Additive training signals.** Pass `workoutLogs` into the Recovery data pipeline as an additional input and expose deterministic training-derived fields without changing the four existing Recovery factor weights. Preserve the existing score as the physiological readiness score and make training load a separate, explicit signal consumed by Recovery UI and Weekly Intelligence. This keeps the dependency direction one-way: logs → Recovery/Weekly Intelligence, while Training may continue to read Recovery.

## TRAPS

1. **Do not use workout templates as completed training.** `WorkoutTemplate` stores planned exercises and target sets; actual completed work is represented by `WorkoutLog`. (`src/utils/workoutTemplates.ts`, `src/types.ts:155-166`).

2. **Use `adherenceDay` when aggregating workout days.** The domain type documents that adherence is stamped at creation and should not be reinterpreted from the machine's current timezone. (`src/types.ts:155-166`).

3. **Do not re-derive historical recommendations.** `WorkoutLog.recommendedSets` is a snapshot of the recommendation at logging time and is stored for historical/progression use. (`src/types.ts:155-166`; `src/components/Training/WorkoutLogModal.tsx`).

4. **Do not make weekly reports live.** The current report reads permanent frozen `WeeklySnapshot` records, and the generator writes them only for completed weeks. (`src/components/WeeklyReportScreen.tsx:1-25`; `src/App.tsx:2275-2390`).

5. **Do not make training compensate for missing nutrition/sleep data.** Existing Recovery confidence and calibration rules are based on the domains they currently measure. Adding workout activity must not falsely increase Recovery confidence. (`src/utils/recoveryEngine.ts:320-410`).

6. **Do not silently change the existing Recovery Score.** Existing recovery tests assert exact values such as 93 for a perfect week and 8 for no data. (`src/utils/recoveryEngine.test.ts:20-75`). Those expectations are baseline contracts for this task.

7. **Snapshot generation must react to workout changes.** The current effect omits `workoutLogs` from its dependency list. (`src/App.tsx:2600-2602`). A correct implementation must make workout-only completion changes visible to the generator without requiring an unrelated food/sleep/weight write.

8. **Backward compatibility is required.** `WeeklySnapshot` is stored in localStorage and mirrored to Firestore. Existing snapshots have no training fields and must remain readable. (`src/utils/storageSync.ts:340-360`; `src/App.tsx:2603-2618`).

## TARGET SET

### Current repository contracts

| Target | Measured current behaviour | Source |
|---|---|---|
| Recovery input domains | Food + Sleep + Weight only | `src/utils/recoveryEngine.ts:18-31` |
| Recovery factor count | 4 factors | `src/utils/recoveryEngine.ts:1-14` |
| Recovery weights | Sleep 35%, Nutrition 30%, Consistency 20%, Weight Trend 15% | `src/utils/recoveryEngine.ts:1-14` |
| Training → Recovery | No `WorkoutLog[]` input to `computeRecoveryData()` | `src/utils/recoveryEngine.ts:18-31` |
| Training → Weekly Snapshot | No `weekWorkout` filter or training fields in snapshot | `src/App.tsx:2390-2401`, `2550-2583` |
| Weekly Snapshot fields | No training metrics | `src/types.ts:168-220` |
| Weekly Report UI | No Training section | `src/components/WeeklyReportScreen.tsx:39-77` |
| Snapshot effect dependencies | `foodLogs`, `sleepLogs`, `weightLogs`, `answers`, `aiAnalysis`, `firebaseChecked`, `snapshotRefreshTick`; `workoutLogs` absent | `src/App.tsx:2600-2602` |
| Workout log domain fields | id, exerciseName, setsPerformed, recommendedSets, timestamp, adherenceDay | `src/types.ts:155-166` |

### Recovery contract to add

Add `workoutLogs: WorkoutLog[]` to `RecoveryDataInputs` and add explicit training-output fields to `RecoveryData`.

The implementation must define and test deterministic outputs for:

| Output | Required semantics |
|---|---|
| `trainingDays7` | Number of unique adherence days with at least one workout log in the current 7-day Recovery window |
| `trainingSessions7` | Number of training sessions represented by workout logs in the current 7-day window, where a session is one adherence day; multiple exercise logs on one day count as one session |
| `trainingSets7` | Sum of `setsPerformed` across workout logs in the current 7-day window |
| `trainingRecommendedSets7` | Sum of `recommendedSets` across workout logs in the current 7-day window |
| `trainingAdherencePct7` | `trainingSets7 / trainingRecommendedSets7 * 100` when recommended sets are positive; otherwise a neutral value that is explicitly documented and tested |
| `trainingLoadStatus7` | Deterministic categorical signal derived only from the above measured values; it must not alter `finalScore` in this task |

The implementation must preserve the existing `sleepScore`, `nutritionScore`, `consistencyScore`, `weightTrendScore`, and `finalScore` outputs for the repository's current baseline fixtures.

### Weekly Snapshot contract to add

Add optional training fields to `WeeklySnapshot` so historical records written before this task remain valid.

Required fields:

```text
trainingDays
trainingSessions
trainingSets
trainingRecommendedSets
trainingAdherencePct
trainingLoadStatus
```

The completed-week generator must derive these from `weekWorkout`, using the same adherence-day semantics as the Recovery calculation.

A snapshot must be eligible for creation when the week contains workout logs even if `weekFood`, `weekSleep`, and `weekWeight` are all empty. The existing zero-data rule must remain intact for a truly empty week.

### Weekly Report contract to add

Add a Training section when snapshot training data exists. The section must display:

```text
Training
Training days: <value>
Sessions: <value>
Total sets: <value>
Set adherence: <value>%
Load status: <value>
```

The share-text generator must include the same Training values when training data exists. Existing report sections and their wording must remain unchanged.

### Test cases

The implementation must add exact-value fixtures for at least:

1. Empty workout week: all training counts are zero; existing Recovery score remains unchanged.
2. One workout day with one exercise log: `trainingDays7 = 1`, `trainingSessions7 = 1`, and the exact measured set/recommendation/adherence values from the fixture.
3. Two exercise logs on the same adherence day: `trainingDays7 = 1` and `trainingSessions7 = 1`, proving session aggregation is day-based rather than log-count-based.
4. Seven distinct workout days: `trainingDays7 = 7`, `trainingSessions7 = 7`, with exact total sets and recommended sets from the fixture.
5. Workout-only completed week: Weekly Snapshot is generated even when food, sleep, and weight are empty.
6. Existing four-factor baseline: current repository fixture outputs remain exact.
7. Legacy `WeeklySnapshot` without training fields remains valid and renders without errors.
8. Workout changes trigger snapshot generation because the effect depends on `workoutLogs`.

Every boundary or categorical threshold introduced for `trainingLoadStatus7` must have a fixture immediately on each side of the threshold. The implementer must run the baseline first, then implement the smallest deterministic rule supported by the task and record the exact fixture outputs in the tests.

### Data and product measurement notes

`WorkoutLog` storage is already localStorage-backed under `vaelor_workout_logs`, validated by `cleanWorkoutLogs`, and included in the login merge/reconciliation path. (`src/utils/storageSync.ts:1-8`, `src/utils/storageSync.ts:180-230`; `src/App.tsx:2230-2325`). No new persistence technology is required by this task.

No external production dataset is required. The workout exercise catalogue is not being expanded. Existing local workout names are the source data for this integration. (`src/components/Training/WorkoutSearchSheet.tsx`).

Implementation impact is expected to be limited to additional arithmetic over the already-loaded in-memory `workoutLogs` array, additional snapshot fields, and additional report rendering. **Bundle size, runtime cost, and memory impact were not independently measured in this specification because the repository could not be cloned into the execution environment for a local benchmark.** The implementer must report any measured impact in the implementation report if it exceeds the existing memoized calculation path.

## FINDINGS

1. The current Training page is already wired to Recovery/Progress as a consumer. `computeTrainingContext()` builds Recovery and Progress data from the current biometric, food, sleep, and weight inputs, then `MainAppScreen` passes the result to `TrainingScreen`. (`src/utils/trainingEngine.ts:95-190`; `src/components/MainAppScreen.tsx:250-330`).

2. The current Recovery engine does not consume workout logs. (`src/utils/recoveryEngine.ts:18-31`).

3. The current Weekly Snapshot generator does not consume workout logs. (`src/App.tsx:2390-2401`).

4. The current Weekly Snapshot schema does not contain training metrics. (`src/types.ts:168-220`).

5. The current Weekly Report does not display training metrics or include them in share text. (`src/components/WeeklyReportScreen.tsx:39-77`).

6. Existing workout logs are already persisted and cloud-reconciled, so this task does not require a new storage layer. (`src/utils/storageSync.ts:1-8`, `src/App.tsx:2230-2325`).

7. A local execution probe could not be completed because the execution environment cannot resolve `github.com`, so no new numeric baseline for training metrics or runtime overhead is asserted here. This is an evidence limitation, not a product finding.

## DO NOT

Do not change the four existing Recovery weights.

Do not change existing Recovery calibration rules.

Do not make workout templates count as completed sessions.

Do not count multiple exercise logs on one adherence day as multiple training sessions.

Do not recalculate historical `recommendedSets` values.

Do not change the existing Training recommendation algorithm.

Do not add AI/Gemini logic.

Do not add new Firestore collections or new persistence mechanisms.

Do not rewrite existing Weekly Snapshot records in place solely to backfill training metrics; legacy snapshots may remain without training fields.

Do not change existing Nutrition, Sleep, Weight, or Recovery Report copy except where the new Training section is inserted.

## ACCEPTANCE

Reply with these headings, in this order, real pasted output, nothing summarized:

```text
### Line-reference re-check
<re-verify every file:line reference used by the implementation task immediately before editing>

### Baseline probe
<paste the executed baseline fixture output used to lock the existing Recovery values before code changes>

### npm test
<paste>

### npm run lint
<paste>

### npm run build
<paste>

### Training → Recovery verification
<for each required fixture: Input, Expected Value, Observed Value, Business Impact>

### Training → Weekly Snapshot verification
<for each required fixture: Input, Expected Value, Observed Value, Business Impact>

### Weekly Report verification
<show the exact rendered/share-text Training section values for the fixture snapshot>

### Legacy snapshot compatibility
<show an old snapshot without training fields loading successfully>

### git status --short
<paste — only files in scope may appear>

### Disclosure
<every file modified, every temporary probe created/deleted, anything unverified, and every failed command>
```
