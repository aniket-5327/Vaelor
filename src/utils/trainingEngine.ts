/**
 * trainingEngine — deterministic set-count recommendation for the Training tab.
 *
 * One-directional by design (see docs/project/CLAUDE_MEMORY.md Session 7): this
 * module READS RecoveryData/ProgressDiagnosisResult, it never writes to or is
 * imported by recoveryEngine.ts/progressDiagnosisEngine.ts (which is also why
 * the assembly helper below can safely import from both — nothing imports this
 * file except UI, so there is no circular edge). Do not wire training data back
 * into the Recovery Score — that is a deliberately separate, later decision
 * (Session 7 risk: circular engine deps).
 *
 * How the recommendation is built (deterministic, no AI — keep UI copy honest):
 *   1. Base volume from onboarding biometrics (experience, goal, activity level).
 *   2. A progressive-overload nudge from this exercise's own logged history.
 *   3. Recovery Score as a downward-only safety brake (low recovery → fewer sets,
 *      never more) once a real, calibrated score exists.
 *   4. Progress diagnosis gates the step-2 nudge: it won't pile volume on top of
 *      an intake problem ('Intake Off Target') even if the lift history says to.
 * Steps 3–4 only fire when real Recovery/Progress data is supplied (wired via
 * computeTrainingContext + MainAppScreen); with no data the engine degrades to
 * the biometrics + own-history baseline.
 */

import { OnboardingAnswers, TrainingExperience, WorkoutFrequency, WorkoutLog, FoodLog, SleepLog, WeightLog, WeeklyTrainingSummary, Exercise } from "../types";
import type { ActiveProtocol } from "../types";
import { normalizeWorkoutFrequency, normalizeTrainingExperience, resolveActiveProtocol } from "./bioCalculators";
import { resolveAdherenceDay } from "./timeTracker";
import { TRAINING_DATABASE } from "./trainingDatabase";
import { resolveExerciseByNameOrAlias } from "./exerciseSearch";
import { computeRecoveryData, computeAdaptiveTargetReview } from "./recoveryEngine";
import type { RecoveryData } from "./recoveryEngine";
import { computeProgressDiagnosis } from "./progressDiagnosisEngine";
import type { ProgressDiagnosisResult } from "./progressDiagnosisEngine";

const MIN_RECOMMENDED_SETS = 2;
const MAX_RECOMMENDED_SETS = 6;

const BASE_SETS_BY_EXPERIENCE: Record<TrainingExperience, number> = {
  '0–1 YEARS': 3,
  '1–2 YEARS': 3,
  '2–3 YEARS': 4,
  '3+ YEARS': 4,
};

// Hypertrophy-oriented strategy tolerates slightly higher volume; a deficit-focused
// strategy keeps volume conservative to protect recovery capacity.
const STRATEGY_ADJUSTMENT: Record<string, number> = {
  'Lean Bulk': 1,
  'Cut': 0,
  'Recomp': 0,
  'Maintain': 0,
};

const ACTIVITY_ADJUSTMENT: Record<WorkoutFrequency, number> = {
  '1–2 DAYS/WEEK': 0,
  '3–4 DAYS/WEEK': 0,
  '5 DAYS/WEEK': 0,
  '6–7 DAYS/WEEK': 1,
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
 * Computes recommended set count for a given exercise, user profile, and recent history.
 *
 * Implements the Recovery Score safety brake: if the user's 7-day Recovery Score
 * is under 60 AND is backed by High confidence, recommendations are reduced by 1 set
 * (never below 2 sets). Incomplete data / Low confidence NEVER reduces sets.
 *
 * Task 42: Volume strategy adjustment derives from canonical active strategy
 * (ActiveProtocol.recommendedStrategy), not nominal onboarding goal.
 */
export function computeRecommendedSets(
  exerciseName: string,
  answers: OnboardingAnswers,
  recentLogsForExercise: WorkoutLog[],
  recoveryData?: RecoveryData | null,
  progressDiagnosis?: ProgressDiagnosisResult | null,
  activeProtocol?: ActiveProtocol | null
): RecommendedSetsResult {
  const basis: string[] = [];

  const normalizedExp = normalizeTrainingExperience(answers.trainingExperience);
  let sets = BASE_SETS_BY_EXPERIENCE[normalizedExp] ?? 3;
  basis.push(`${normalizedExp} training experience`);

  // Task 42: Volume strategy adjustment derives from canonical active strategy.
  // When ActiveProtocol is provided, read its recommendedStrategy; otherwise resolve from answers.
  // For Cut, volume is kept conservative (+0) to protect recovery capacity during a caloric deficit.
  // For Lean Bulk, hypertrophy-oriented surplus tolerates higher volume (+1).
  const activeStrategy = activeProtocol?.recommendedStrategy ?? resolveActiveProtocol(answers).recommendedStrategy;
  const strategyAdj = STRATEGY_ADJUSTMENT[activeStrategy] ?? 0;
  if (strategyAdj !== 0) {
    sets += strategyAdj;
    basis.push(`${activeStrategy} strategy`);
  }

  const normalizedFreq = normalizeWorkoutFrequency(answers.activityLevel);
  const activityAdj = ACTIVITY_ADJUSTMENT[normalizedFreq] ?? 0;
  if (activityAdj !== 0) {
    sets += activityAdj;
    basis.push(`${normalizedFreq.toLowerCase()} workout frequency`);
  }

  // Progressive nudge from this exercise's own logged history. Looks at the
  // last 2 sessions only.
  const recent = [...recentLogsForExercise]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 2);
  if (recent.length >= 2) {
    const metOrExceeded = recent.every((log) => log.setsPerformed >= log.recommendedSets);
    const fellShort = recent.every((log) => log.setsPerformed < log.recommendedSets);
    // Progress diagnosis gates the increase: if overall intake is off-plan,
    // logging mismatch exists, or critical recovery warnings are active,
    // don't add training volume on top of a fueling/recovery problem — hold steady even
    // though the lift history alone would say to progress.
    const intakeOffPlan = progressDiagnosis?.diagnosis === "Intake Off Target";
    const loggingMismatch = progressDiagnosis?.diagnosis === "Logging Mismatch";
    const hasCriticalWarning = recoveryData?.warnings?.some((w) => w.severity === 'critical') ?? false;

    if (metOrExceeded && !intakeOffPlan && !loggingMismatch && !hasCriticalWarning) {
      sets += 1;
      basis.push(`hit your last ${recent.length} sessions' targets for ${exerciseName}`);
    } else if (metOrExceeded && hasCriticalWarning) {
      basis.push(`held steady — you're hitting ${exerciseName} targets, but critical recovery warnings require holding volume steady`);
    } else if (metOrExceeded && loggingMismatch) {
      basis.push(`held steady — you're hitting ${exerciseName} targets, but logging mismatch must be resolved before progressing volume`);
    } else if (metOrExceeded && intakeOffPlan) {
      basis.push(`held steady — you're hitting ${exerciseName} targets, but Progress shows your intake is off-plan`);
    } else if (fellShort) {
      basis.push(`held steady — recent ${exerciseName} sessions came in under target`);
    }
  }

  // Safety brake: only ever reduces, never increases, and only when a real
  // (calibrated, unlocked, populated, CONFIDENT) Recovery Score is available.
  //
  // The confidence gate was added 2026-08-05 because the brake was firing on a
  // score that mostly measured how much the user had logged, not how recovered
  // they were. Measured on an established user who sleeps 8 hours every night:
  //
  //   food days logged this week    0     1     2     3     7
  //   Recovery Score               85    50    57    64    93
  //
  // Every one of those food days is perfectly on target. Logging the FIRST one
  // dropped the score 35 points, under the 60 cutoff, and this brake then took
  // a set away and told them "your Recovery Score is currently low". It was
  // not low — they had simply started telling the app what they ate. The 0-day
  // user, who logged nothing at all, sailed through at 85.
  //
  // `confidence` is already computed for exactly this question: it is 'Low'
  // when fewer than 3 days of sleep OR food exist in the window (see
  // recoveryEngine.ts:325-329). Gating on it removes the false brake at 1 and 2
  // food days and changes nothing for a genuinely low score built on real data
  // — at 3+ days confidence is Medium or High and the brake applies as before.
  //
  // This treats the symptom. The score itself still misreports missing data as
  // poor recovery; that fix is tracked separately and is pinned by
  // recoveryEngine.test.ts "Group 9". `hasData` is kept as well: it is a
  // different check (any logged day at all) and it is what excludes a stale
  // score, whose 7-day window is empty.
  if (
    recoveryData &&
    recoveryData.calibrationComplete &&
    !recoveryData.isLocked &&
    recoveryData.hasData &&
    recoveryData.confidence !== 'Low'
  ) {
    const hasCriticalWarning = recoveryData.warnings?.some((w) => w.severity === 'critical') ?? false;
    if (recoveryData.finalScore < 60) {
      sets -= 1;
      basis.push("reduced — your Recovery Score is currently low");
    } else if (hasCriticalWarning) {
      sets -= 1;
      basis.push("reduced — critical recovery warning requires volume reduction");
    }
  }

  return { recommendedSets: clamp(sets), basis };
}

/** The Recovery + Progress context the recommendation engine consumes. */
export interface TrainingContext {
  recoveryData: RecoveryData;
  progressDiagnosis: ProgressDiagnosisResult;
}

/**
 * Assembles the Recovery/Progress context for the Training tab from the same
 * inputs RecoveryScreen uses (biomechanics-derived targets + strategy +
 * classification + the three log types). Replicates RecoveryScreen's exact
 * assembly deliberately rather than sharing state with it — both are pure and
 * deterministic (same inputs → same output), so there is no consistency risk,
 * and this avoids refactoring the much-iterated RecoveryScreen. This is the
 * "clean way to read Recovery data outside RecoveryScreen" flagged as the hard
 * part in Session 7.
 *
 * `biomechanics` is the runPhysiqueCore(answers) output (typed `any` at every
 * existing call site — RecoveryScreen included). Callers should guard the call
 * (try/catch) since a malformed biomechanics object would throw.
 */
export function computeTrainingContext(
  answers: OnboardingAnswers,
  biomechanics: ActiveProtocol,
  foodLogs: FoodLog[],
  sleepLogs: SleepLog[],
  weightLogs: WeightLog[],
  currentTime: number = Date.now()
): TrainingContext {
  const targetCals = biomechanics.targetCalories;
  const targetPro = biomechanics.macros.protein.grams;
  const targetCarbs = biomechanics.macros.carbs.grams;
  const targetFats = biomechanics.macros.fats.grams;
  const strategy: string = biomechanics.recommendedStrategy;

  const recoveryData = computeRecoveryData({
    foodLogs, sleepLogs, weightLogs, currentTime,
    targetCals, targetPro, targetCarbs, targetFats, strategy,
    bodyweightFallback: answers.weight,
  });

  const review = computeAdaptiveTargetReview(recoveryData, strategy, targetCals);
  const progressDiagnosis = computeProgressDiagnosis({
    recoveryData,
    adaptiveTargetReview: review,
    recommendedStrategy: strategy,
    targetCalories: targetCals,
    targetProteinGrams: targetPro,
    classification: biomechanics.classification,
  });

  return { recoveryData, progressDiagnosis };
}

const EXERCISE_MUSCLE_GROUP_MAP: Map<string, Exercise['muscleGroup']> = new Map();
TRAINING_DATABASE.forEach((ex) => {
  EXERCISE_MUSCLE_GROUP_MAP.set(ex.name.trim().toLowerCase(), ex.muscleGroup);
  if (Array.isArray(ex.aliases)) {
    ex.aliases.forEach((alias) => {
      EXERCISE_MUSCLE_GROUP_MAP.set(alias.trim().toLowerCase(), ex.muscleGroup);
    });
  }
});

const ANATOMICAL_MUSCLE_GROUPS: Exercise['muscleGroup'][] = [
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Legs',
  'Core',
  'Full Body',
];

/**
 * Computes deterministic weekly training volume, session counts, adherence,
 * and muscle group coverage from WorkoutLog records within a specific time window.
 *
 * @param workoutLogs All available workout logs for the user.
 * @param startTime Inclusive start timestamp of the window (Unix epoch ms).
 * @param endTimeExclusive Exclusive end timestamp of the window (Unix epoch ms).
 */
export function computeWeeklyTrainingSummary(
  workoutLogs: WorkoutLog[],
  startTime: number,
  endTimeExclusive: number
): WeeklyTrainingSummary {
  const validLogs = workoutLogs.filter(
    (w) => Boolean(w) && typeof w.timestamp === 'number' && Number.isFinite(w.timestamp) && w.timestamp >= startTime && w.timestamp < endTimeExclusive
  );

  if (validLogs.length === 0) {
    return {
      workoutsCompleted: 0,
      totalSetsPerformed: 0,
      totalRecommendedSets: 0,
      volumeAdherencePct: 0,
      exercisesLoggedCount: 0,
      muscleGroupsTrained: [],
      hasTrainingData: false,
      isEligible: false,
    };
  }

  const workoutDays = new Set<string>();
  const exerciseNames = new Set<string>();
  const muscleGroupsFound = new Set<Exercise['muscleGroup']>();

  let totalSetsPerformed = 0;
  let totalRecommendedSets = 0;

  for (const log of validLogs) {
    workoutDays.add(resolveAdherenceDay(log));
    if (typeof log.exerciseName === 'string' && log.exerciseName.trim().length > 0) {
      const trimmedName = log.exerciseName.trim();
      exerciseNames.add(trimmedName);
      const mg = EXERCISE_MUSCLE_GROUP_MAP.get(trimmedName.toLowerCase()) ?? resolveExerciseByNameOrAlias(trimmedName)?.muscleGroup;
      if (mg) {
        muscleGroupsFound.add(mg);
      }
    }

    const setsPerf = typeof log.setsPerformed === 'number' && Number.isFinite(log.setsPerformed)
      ? Math.max(0, Math.round(log.setsPerformed))
      : 0;
    const recSets = typeof log.recommendedSets === 'number' && Number.isFinite(log.recommendedSets)
      ? Math.max(0, Math.round(log.recommendedSets))
      : 0;

    totalSetsPerformed += setsPerf;
    totalRecommendedSets += recSets;
  }

  const workoutsCompleted = workoutDays.size;
  const isEligible = workoutsCompleted >= 3;
  const exercisesLoggedCount = exerciseNames.size;
  const volumeAdherencePct = isEligible && totalRecommendedSets > 0
    ? Math.round((totalSetsPerformed / totalRecommendedSets) * 100)
    : 0;

  const muscleGroupsTrained = ANATOMICAL_MUSCLE_GROUPS.filter((mg) => muscleGroupsFound.has(mg));

  return {
    workoutsCompleted,
    totalSetsPerformed,
    totalRecommendedSets,
    volumeAdherencePct,
    exercisesLoggedCount,
    muscleGroupsTrained,
    hasTrainingData: totalSetsPerformed > 0 || workoutsCompleted > 0,
    isEligible,
  };
}

/**
 * Canonical volume adherence thresholds.
 * Adherence on-target range is 80% to 150% of recommended sets.
 * Below 80% is under target.
 * Above 150% is excessive volume (overtraining risk).
 */
export const VOLUME_ADHERENCE_ON_TARGET_MIN_PCT = 80;
export const VOLUME_ADHERENCE_EXCESSIVE_THRESHOLD_PCT = 150;

export type VolumeAdherenceClassification = 'calibrating' | 'under_target' | 'on_target' | 'excessive';

export interface VolumeAdherenceStatus {
  classification: VolumeAdherenceClassification;
  badgeVariant: 'success' | 'warning';
  label: string;
  isExcessive: boolean;
  isOnTarget: boolean;
}

/**
 * Deterministically classifies volume adherence percentage against safety bounds.
 * - Under 3 workout days or 0 recommended sets: Calibrating (no on-target claim)
 * - > 150%: Excessive Volume (warning badge, overtraining risk)
 * - 80%–150%: On Target (success badge, adhering to recommendations)
 * - < 80%: Under Target (warning badge, volume deficit)
 */
export function classifyVolumeAdherence(
  summaryOrPct: WeeklyTrainingSummary | number,
  isEligibleParam?: boolean,
  totalRecommendedSetsParam?: number
): VolumeAdherenceStatus {
  let pct: number;
  let isEligible: boolean;
  let totalRecSets: number;

  if (typeof summaryOrPct === 'object' && summaryOrPct !== null) {
    pct = summaryOrPct.volumeAdherencePct ?? 0;
    isEligible = summaryOrPct.isEligible ?? (summaryOrPct.workoutsCompleted >= 3);
    totalRecSets = summaryOrPct.totalRecommendedSets ?? 0;
  } else {
    pct = typeof summaryOrPct === 'number' && Number.isFinite(summaryOrPct) ? summaryOrPct : 0;
    isEligible = isEligibleParam ?? true;
    totalRecSets = totalRecommendedSetsParam ?? (isEligible ? 1 : 0);
  }

  if (!isEligible || totalRecSets <= 0) {
    return {
      classification: 'calibrating',
      badgeVariant: 'warning',
      label: 'Calibrating',
      isExcessive: false,
      isOnTarget: false,
    };
  }

  if (pct > VOLUME_ADHERENCE_EXCESSIVE_THRESHOLD_PCT) {
    return {
      classification: 'excessive',
      badgeVariant: 'warning',
      label: 'Excessive Volume',
      isExcessive: true,
      isOnTarget: false,
    };
  }

  if (pct >= VOLUME_ADHERENCE_ON_TARGET_MIN_PCT) {
    return {
      classification: 'on_target',
      badgeVariant: 'success',
      label: 'On Target',
      isExcessive: false,
      isOnTarget: true,
    };
  }

  return {
    classification: 'under_target',
    badgeVariant: 'warning',
    label: 'Under Target',
    isExcessive: false,
    isOnTarget: false,
  };
}
