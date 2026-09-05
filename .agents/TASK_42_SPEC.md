# Task 42 — ActiveProtocol Strategy, Risk Invariants, Sandbox Isolation, Timeline Integrity, and Contract Cleanup

**Status:** READY FOR IMPLEMENTATION
**Scope:** protocol strategy consumers, risk-engine invariants, Biomechanical Sandbox lifecycle, timeline selector, reporting semantics, and ActiveProtocol contract cleanup.

## Objective

Make ActiveProtocol the authoritative protocol state across all named consumers, remove caller-controlled safety invariants and misleading recommendation metadata, make the Biomechanical Sandbox an explicit draft/apply/discard flow, preserve valid dynamic timelines, align narrative output with active strategy, and remove the identified contract/dead-code residue.

## Files in scope

- `src/utils/protocolRiskEngine.ts`
- `src/utils/protocolRiskEngine.test.ts`
- `src/utils/bioCalculators.ts`
- `src/utils/bioCalculators.test.ts`
- `src/utils/trainingEngine.ts`
- `src/utils/trainingEngine.test.ts`
- `src/components/MainAppScreen.tsx`
- `src/components/TrainingScreen.tsx`
- `src/components/Training/WorkoutLogModal.tsx`
- `src/components/Training/TemplateSessionModal.tsx`
- `src/components/ResultsDashboard.tsx`
- `src/components/Profile/ProfileDrawer.tsx`
- `src/types.ts`

Nothing else is in scope.

## Confirmed defects

### 1. Training volume follows nominal Goal instead of active strategy

`src/utils/trainingEngine.ts:94-98` reads `GOAL_ADJUSTMENT[answers.goal]`. The production call sites are `src/components/Training/WorkoutLogModal.tsx:49` and `src/components/Training/TemplateSessionModal.tsx:54`.

Measured failure fixture from audit:

- weight 85 kg
- goal `Muscle Gain`
- massTargetMode `custom`
- targetWeight 75 kg
- targetTimeline `12 Weeks`

`resolveActiveProtocol` produces `recommendedStrategy: "Cut"` and a caloric deficit, while `computeRecommendedSets` still adds the `Muscle Gain` volume adjustment.

Required behavior: training-volume strategy adjustment must use canonical active strategy, not nominal goal. For `Cut`, do not apply the surplus-oriented `Muscle Gain` bump. Preserve existing experience/frequency/nudge behavior.

### 2. Biomechanical Sandbox is not isolated

`src/components/ResultsDashboard.tsx:121-128` debounces `onUpdateAnswers`, and `:133-139` flushes pending drafts on unmount. The UI comment says edits are not written until Apply, but no Apply/Discard flow exists.

Required behavior: sandbox edits remain local draft state until explicit Apply. Discard/close clears draft without calling `onUpdateAnswers`. Unmount must not commit a draft. No debounce-to-production.

### 3. Timeline selector cannot represent active dynamic timelines

`src/components/ResultsDashboard.tsx:165-170` only exposes 4/8/12/16 weeks while the engine can resolve 24, 52, and arbitrary safe recommendations such as 17 weeks.

Required behavior: selector must always represent the current active timeline, must include supported standard durations 4, 8, 12, 16, 24, 52, and must include a non-standard active timeline when present so it remains selectable.

### 4. Recommended protocol inherits the input constraint type

`src/utils/protocolRiskEngine.ts:417-423` sets `recommendedProtocol.protocolType` from the input `protocolType`. A safe recommendation can therefore be mislabeled `floor_limited` or `pace_limited`.

Required behavior: recommendation metadata describes the recommendation itself. A feasible unconstrained recommendation uses `protocolType: "direct"`.

### 5. Risk engine trusts caller-supplied floor state

`src/utils/protocolRiskEngine.ts:238-240` prefers `inputs.isFloorClamped` over the mathematically derived result.

Required behavior: floor status must be derived from the engine's own raw required-calorie value. Caller-supplied `isFloorClamped` must not be able to downgrade an actual floor breach.

### 6. Redundant ActiveProtocol target field

`src/types.ts:21,25` and `src/utils/bioCalculators.ts:465-467` expose both `targetWeight` and `effectiveTargetWeight`, with identical values and no production consumer of `effectiveTargetWeight`.

Required behavior: one canonical target-weight field: `targetWeight`. Remove `effectiveTargetWeight` from `ActiveProtocol` and all now-unneeded construction/use sites.

### 7. Dead strategy fallback branches

`src/utils/bioCalculators.ts:201` takes the positive target-weight branch for production-resolved protocols, making `:222-243` unreachable in the canonical runtime path.

Required behavior: remove only dead branches made unreachable by the canonical resolver. Do not alter the behavior of the canonical target-weight path.

### 8. Remaining untyped boundaries

`src/components/Profile/ProfileDrawer.tsx:44` uses `biomechanics: any`. `src/utils/bioCalculators.ts:479` uses `(answers: any, biomechanics: any)` in `generatePhysiqueReportFallback`.

Required behavior: use `ActiveProtocol` and `OnboardingAnswers` types at those boundaries. Remove the unused `_biomechanics` prop if no caller needs it after tracing.

### 9. Narrative strategy contradiction

`src/utils/bioCalculators.ts:503-529` branches narrative text from `answers.goal`. A custom lower target with nominal `Muscle Gain` can produce a Cut protocol but prose claiming a caloric surplus.

Required behavior: fallback narrative must follow `ActiveProtocol.recommendedStrategy`. Cut language must describe deficit/cut behavior; Lean Bulk language must describe surplus/bulking behavior; Recomp and Maintain remain their existing semantics. Do not generate contradictory goal/strategy statements.

### 10. Dashboard Performance Plan contradiction

`src/components/ResultsDashboard.tsx:413` states the plan is set to `displayAnswers.goal` while the protocol label/calories come from `displayMetrics`.

Required behavior: the Performance Plan sentence must use canonical active strategy semantics and must never state a nominal goal as the reason for a contradictory active strategy.

## Engineering decisions

### Strategy authority

Chosen: `ActiveProtocol.recommendedStrategy` is authoritative for downstream protocol-dependent training/reporting behavior.

Rejected: continue using `answers.goal` and duplicate the target-resolution rules in each consumer. Rejected because it preserves split-brain semantics.

### Risk invariants

Chosen: derive floor state internally from raw required calories and classify the recommendation from its own resulting constraints.

Rejected: trust optional caller flags. Rejected because the risk engine is the authority and must not accept contradictory safety metadata.

### Sandbox lifecycle

Chosen: local draft + explicit Apply + explicit Discard/close.

Rejected: debounced auto-save. It makes a preview editor mutate live profile state and makes close semantics unsafe.

### Timeline UI

Chosen: fixed supported durations plus dynamic inclusion of the current non-standard timeline.

Rejected: replace all options with arbitrary free-form input. That expands product scope and introduces new parsing/UI state without necessity.

## Exact required changes

### A. Risk engine

1. Compute floor state from `rawRequiredCalories < 1200` inside `evaluateProtocolRisk`.
2. Do not allow `inputs.isFloorClamped` to override that calculation.
3. Construct `recommendedProtocol.protocolType` from the recommendation's own constraints. For the safe recommendation produced by the current algorithm, use `direct` unless the recommendation itself genuinely requires a floor/pace limitation.
4. Preserve existing status, reason codes, achievable rate, safe timeline, and calorie outputs unless required to make the recommendation metadata internally consistent.
5. Keep the 1200 floor and 4500 upper guardrails as product guardrails; do not relabel them as universal clinical safety limits.

### B. Training engine

1. Change the training recommendation call chain so protocol-dependent volume adjustment receives `ActiveProtocol`.
2. `computeRecommendedSets` may continue accepting `OnboardingAnswers` for fields unrelated to protocol strategy, but the volume strategy adjustment itself must read canonical `recommendedStrategy`.
3. For `Cut`, do not apply the `Muscle Gain` +1 set adjustment.
4. Preserve current experience and frequency calculations and all existing nudge behavior.
5. Update both production call sites and tests.

### C. Report and dashboard semantics

1. `generatePhysiqueReportFallback` receives typed `OnboardingAnswers` plus typed `ActiveProtocol`.
2. Narrative strategy wording derives from `biomechanics.recommendedStrategy`.
3. `ResultsDashboard` Performance Plan wording derives from canonical active strategy, not nominal goal when the two differ.
4. Add regression coverage for `goal: Muscle Gain` + lower custom target producing Cut narrative and Cut dashboard wording.

### D. Sandbox

1. Remove the debounce effect that calls `onUpdateAnswers`.
2. Remove the unmount flush.
3. Keep edits in `sandboxDraft` only.
4. Add explicit Apply action that commits the accumulated draft once.
5. Add explicit Discard action.
6. Closing the sandbox without Apply must discard the draft.
7. Reopening after discard must show live profile values, not stale draft values.
8. Do not change unrelated dashboard persistence behavior.

### E. Timeline selector

1. Define supported standard timeline options as 4, 8, 12, 16, 24, and 52 weeks.
2. Preserve any currently active non-standard timeline by injecting it into the displayed options when absent from standards.
3. The injected active option must be visibly selectable and must match active state.
4. Selecting another timeline must continue through the existing protocol update path.
5. Do not invent a second timeline parser; use the existing protocol-risk/timeline parsing authority.

### F. Contract cleanup

1. Remove `effectiveTargetWeight` from `ActiveProtocol`.
2. Update `resolveActiveProtocol` construction accordingly.
3. Replace `biomechanics: any` with `ActiveProtocol` where the prop is actually used.
4. Remove `_biomechanics` from `ProfileDrawer` if tracing confirms it is unused by all callers.
5. Replace fallback-report `any` types with `OnboardingAnswers` and `ActiveProtocol`.
6. Remove dead `calculatePhysiqueCore` strategy fallback branches only after verifying no non-canonical production caller requires them.

## Regression tests

Add tests for:

1. Custom lower target + nominal `Muscle Gain` → active strategy Cut.
2. Training set recommendation does not apply the Muscle Gain bump while active strategy is Cut.
3. `recommendedProtocol.protocolType === "direct"` for a recommendation that is itself feasible and unconstrained.
4. A contradictory `isFloorClamped: false` cannot suppress a raw-calorie floor breach.
5. 17-week/25-week/47-week active timeline remains represented in the selector.
6. 24-week and 52-week standard timelines are selectable.
7. Sandbox close/discard does not call `onUpdateAnswers`.
8. Sandbox Apply commits exactly the accumulated draft.
9. Fallback report strategy text follows `ActiveProtocol.recommendedStrategy`.
10. Performance Plan wording follows active strategy.
11. Historical snapshots remain untouched by current Sandbox Apply.

## Boundary requirements

Use measured values from probes, not hand calculations, for numeric assertions.

For the timeline/risk tests, include boundary fixtures around every changed threshold actually touched by the implementation. Keep existing threshold tests intact.

For any mutation verification, mutate one behavior group at a time, run the relevant test suite, verify the intended regression fails, then revert immediately. Do not accept a mutation that does not fire; add an isolating fixture or report the coverage hole.

## Acceptance

Run sequentially in the foreground:

1. `npm test`
2. `npm run lint`
3. `npm run build`

All must pass.

Then run:

`npm run lint:code`

The implementation is not complete unless all four commands pass.

Also run `git status --short` and confirm only the named files changed.

## STOP CONDITION

Once the named defects are implemented, regression tests pass, required commands pass, and the working tree contains only in-scope changes, stop. Do not begin another repository-wide audit and do not add unrelated fixes.
