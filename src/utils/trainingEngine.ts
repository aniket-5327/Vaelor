/**
 * trainingEngine — deterministic set-count recommendation for the Training tab.
 *
 * One-directional by design (see docs/project/CLAUDE_MEMORY.md Session 7): this
 * module READS RecoveryData/ProgressDiagnosisResult as optional inputs, it never
 * writes to or is imported by recoveryEngine.ts/progressDiagnosisEngine.ts. Do
 * not wire training data back into the Recovery Score in this pass — that is a
 * deliberately separate, later decision (Session 7 risk: circular engine deps).
 *
 * v1 scope, stated plainly (do not oversell in UI copy): the recommendation is
 * built from onboarding biometrics + this exercise's own logged history, always.
 * RecoveryData is consulted only as a safety brake (poor recovery → fewer sets,
 * never more) when a real, calibrated score is available. ProgressDiagnosis is
 * not yet mathematically incorporated — accepted as an input for forward
 * compatibility but not used in v1's math.
 */

import { OnboardingAnswers, TrainingExperience, PhysiqueGoal, ActivityLevel, WorkoutLog } from "../types";
import type { RecoveryData } from "./recoveryEngine";
import type { ProgressDiagnosisResult } from "./progressDiagnosisEngine";

const MIN_RECOMMENDED_SETS = 2;
const MAX_RECOMMENDED_SETS = 6;

const BASE_SETS_BY_EXPERIENCE: Record<TrainingExperience, number> = {
  '0–1 Years': 3,
  '1–2 Years': 3,
  '2–4 Years': 4,
  '4+ Years': 4,
};

// Hypertrophy-oriented goals tolerate slightly higher volume; a deficit-focused
// goal keeps volume conservative to protect recovery capacity.
const GOAL_ADJUSTMENT: Record<PhysiqueGoal, number> = {
  'Muscle Gain': 1,
  'Aesthetic Physique': 1,
  'Recomp': 0,
  'Athletic Performance': 0,
  'Fat Loss': 0,
};

const ACTIVITY_ADJUSTMENT: Record<ActivityLevel, number> = {
  'Sedentary': -1,
  'Lightly Active': 0,
  'Moderately Active': 0,
  'Very Active': 0,
  'Extra Active': 1,
};

export interface RecommendedSetsResult {
  recommendedSets: number;
  /** Short, human-readable reasons — surfaced verbatim in the (i) explainer. */
  basis: string[];
}

function clamp(n: number): number {
  return Math.min(MAX_RECOMMENDED_SETS, Math.max(MIN_RECOMMENDED_SETS, Math.round(n)));
}

/**
 * @param exerciseName    Exercise being logged right now.
 * @param answers         Onboarding biometrics — always available (required at signup).
 * @param recentLogsForExercise  This user's past WorkoutLog entries for this exact
 *   exercise, most-recent-first is not required — only the last 2 by timestamp are read.
 * @param recoveryData    Optional. Only applied if a real, calibrated score exists.
 * @param progressDiagnosis  Optional. Not yet used in the math — see module doc.
 */
export function computeRecommendedSets(
  exerciseName: string,
  answers: OnboardingAnswers,
  recentLogsForExercise: WorkoutLog[],
  recoveryData?: RecoveryData | null,
  _progressDiagnosis?: ProgressDiagnosisResult | null
): RecommendedSetsResult {
  const basis: string[] = [];

  let sets = BASE_SETS_BY_EXPERIENCE[answers.trainingExperience] ?? 3;
  basis.push(`${answers.trainingExperience} training experience`);

  const goalAdj = GOAL_ADJUSTMENT[answers.goal] ?? 0;
  if (goalAdj !== 0) {
    sets += goalAdj;
    basis.push(`${answers.goal} goal`);
  }

  const activityAdj = ACTIVITY_ADJUSTMENT[answers.activityLevel] ?? 0;
  if (activityAdj !== 0) {
    sets += activityAdj;
    basis.push(`${answers.activityLevel.toLowerCase()} activity level`);
  }

  // Progressive nudge from this exercise's own logged history — the closest
  // thing to "progress page" input available without recomputing the full
  // diagnosis engine (see module doc). Looks at the last 2 sessions only.
  const recent = [...recentLogsForExercise]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 2);
  if (recent.length >= 2) {
    const metOrExceeded = recent.every((log) => log.setsPerformed >= log.recommendedSets);
    const fellShort = recent.every((log) => log.setsPerformed < log.recommendedSets);
    if (metOrExceeded) {
      sets += 1;
      basis.push(`hit your last ${recent.length} sessions' targets for ${exerciseName}`);
    } else if (fellShort) {
      basis.push(`held steady — recent ${exerciseName} sessions came in under target`);
    }
  }

  // Safety brake: only ever reduces, never increases, and only when a real
  // (calibrated, unlocked, populated) Recovery Score is available.
  if (recoveryData && recoveryData.calibrationComplete && !recoveryData.isLocked && recoveryData.hasData) {
    if (recoveryData.finalScore < 60) {
      sets -= 1;
      basis.push("reduced — your Recovery Score is currently low");
    }
  }

  return { recommendedSets: clamp(sets), basis };
}
