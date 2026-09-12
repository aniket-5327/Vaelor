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

import { OnboardingAnswers, TrainingExperience, WorkoutFrequencyDays, WorkoutLog, FoodLog, SleepLog, WeightLog, WeeklyTrainingSummary, Exercise } from "../types";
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

// Lean Bulk surplus strategy tolerates slightly higher volume; a deficit-focused
// strategy keeps volume conservative to protect recovery capacity.
const STRATEGY_ADJUSTMENT: Record<string, number> = {
  'Lean Bulk': 1,
  'Cut': 0,
  'Recomp': 0,
  'Maintain': 0,
};

const ACTIVITY_ADJUSTMENT: Record<WorkoutFrequencyDays, number> = {
  0: 0,
  1: 0,
  2: 0,
  3: 0,
  4: 0,
  5: 0,
  6: 1,
  7: 1,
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
  // For Lean Bulk, surplus tolerates higher volume (+1).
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
    basis.push(`${normalizedFreq} days/week workout frequency`);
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

export interface MuscleGroupStimulus {
  muscleGroup: Exercise['muscleGroup'];
  setsPerformed: number;
  exercises: string[];
  stimulusTier: 'high' | 'moderate' | 'low' | 'none' | 'direct' | 'maintenance';
  explanation: string;
}

export interface PersonalizedTrainingIntelligence {
  hasData: boolean;
  loggedDaysCount: number;
  intendedFrequency: number;
  frequencyDisplay: string;
  isPartialWeek: boolean;
  confidence: 'High' | 'Medium' | 'Low';
  confidenceReason: string;

  totalSetsPerformed: number;
  avgSetsPerSession: number;
  avgSetsPerExercise: number;
  exercisesLoggedCount: number;

  stimulusAdequacy: 'inadequate' | 'appropriate' | 'excessive' | 'unknown';
  stimulusSummary: string;

  volumeClassification: 'too_low' | 'appropriate' | 'excessive' | 'unknown';
  volumeExplanation: string;

  progressionState: 'progressing' | 'stalled' | 'regressing' | 'inconclusive';
  progressionExplanation: string;

  recoveryLoadStatus: 'supported' | 'strained' | 'excessive_load' | 'unsupported_by_recovery';
  recoveryLoadExplanation: string;

  muscleGroupStimulus: MuscleGroupStimulus[];
  primaryStimulatedMusclesSummary: string;

  topTrainingAction: string;

  isBottleneckCandidate: boolean;
  bottleneckType?:
    | 'inadequate_exposure'
    | 'inconsistent_frequency'
    | 'insufficient_progressive_stimulus'
    | 'excessive_volume_relative_to_recovery'
    | 'stalled_progression';
  bottleneckReason?: string;
}

export interface PersonalizedTrainingInputs {
  workoutLogs: WorkoutLog[];
  answers: OnboardingAnswers;
  recoveryData?: RecoveryData | null;
  strategy?: string;
  startTime: number;
  endTimeExclusive: number;
}

/**
 * Computes personalized training stimulus, volume adherence, progression,
 * and recovery-load compatibility without misleading percentage formulas.
 */
export function computePersonalizedTrainingIntelligence(
  inputs: PersonalizedTrainingInputs
): PersonalizedTrainingIntelligence {
  const { workoutLogs = [], answers, recoveryData, startTime, endTimeExclusive } = inputs;

  const validLogs = workoutLogs.filter(
    (w) =>
      Boolean(w) &&
      typeof w.timestamp === 'number' &&
      Number.isFinite(w.timestamp) &&
      w.timestamp >= startTime &&
      w.timestamp < endTimeExclusive
  );

  const priorLogs = workoutLogs.filter(
    (w) =>
      Boolean(w) &&
      typeof w.timestamp === 'number' &&
      Number.isFinite(w.timestamp) &&
      w.timestamp < startTime
  );

  const rawIntended = normalizeWorkoutFrequency(answers?.activityLevel);
  const intendedFrequency = typeof rawIntended === 'number' && Number.isFinite(rawIntended) ? rawIntended : 3;

  const workoutDays = new Set<string>();
  const exerciseLogsMap = new Map<string, WorkoutLog[]>();
  const muscleGroupMap = new Map<Exercise['muscleGroup'], { sets: number; exercises: Set<string> }>();

  let totalSetsPerformed = 0;

  for (const log of validLogs) {
    workoutDays.add(resolveAdherenceDay(log));

    const sets = typeof log.setsPerformed === 'number' && Number.isFinite(log.setsPerformed)
      ? Math.max(0, Math.round(log.setsPerformed))
      : 0;
    totalSetsPerformed += sets;

    const rawName = typeof log.exerciseName === 'string' ? log.exerciseName.trim() : '';
    const exName = rawName.length > 0 ? rawName : 'Unknown Exercise';

    const exList = exerciseLogsMap.get(exName) ?? [];
    exList.push(log);
    exerciseLogsMap.set(exName, exList);

    const mg =
      EXERCISE_MUSCLE_GROUP_MAP.get(exName.toLowerCase()) ??
      resolveExerciseByNameOrAlias(exName)?.muscleGroup ??
      'Full Body';

    const mgData = muscleGroupMap.get(mg) ?? { sets: 0, exercises: new Set<string>() };
    mgData.sets += sets;
    mgData.exercises.add(exName);
    muscleGroupMap.set(mg, mgData);
  }

  const loggedDaysCount = workoutDays.size;
  const isPartialWeek = intendedFrequency > 0 && loggedDaysCount < intendedFrequency;
  const frequencyDisplay = intendedFrequency === 0
    ? `${loggedDaysCount} days logged (no routine planned)`
    : `${loggedDaysCount}/${intendedFrequency} days logged`;
  const exercisesLoggedCount = exerciseLogsMap.size;
  const avgSetsPerSession = loggedDaysCount > 0 ? Math.round((totalSetsPerformed / loggedDaysCount) * 10) / 10 : 0;
  const avgSetsPerExercise = exercisesLoggedCount > 0 ? Math.round((totalSetsPerformed / exercisesLoggedCount) * 10) / 10 : 0;

  // 1. Confidence Evaluation (missing logs = unknown, not zero training)
  let confidence: 'High' | 'Medium' | 'Low';
  let confidenceReason: string;

  if (validLogs.length === 0) {
    confidence = 'Low';
    confidenceReason = `No workouts logged in the rolling 7-day window. Missing logs represent unknown stimulus rather than zero training.`;
  } else if (loggedDaysCount < Math.min(2, intendedFrequency)) {
    confidence = 'Low';
    confidenceReason = `Only ${loggedDaysCount} of ${intendedFrequency} intended training days logged. Data is insufficient for a full weekly volume evaluation.`;
  } else if (isPartialWeek) {
    confidence = 'Medium';
    confidenceReason = `${loggedDaysCount} of ${intendedFrequency} planned sessions logged. Training evaluation reflects in-progress week tracking.`;
  } else {
    confidence = 'High';
    confidenceReason = `Target training frequency achieved with ${loggedDaysCount}/${intendedFrequency} planned days logged.`;
  }

  // 2. Recovery Load Compatibility
  const finalScore = recoveryData?.finalScore ?? 75;
  const hasCriticalWarning = recoveryData?.warnings?.some((w) => w.severity === 'critical') ?? false;

  let recoveryLoadStatus: 'supported' | 'strained' | 'excessive_load' | 'unsupported_by_recovery';
  let recoveryLoadExplanation: string;

  if (hasCriticalWarning || finalScore < 60) {
    if (totalSetsPerformed >= 24 || avgSetsPerSession >= 16) {
      recoveryLoadStatus = 'excessive_load';
      recoveryLoadExplanation = `High training load (${totalSetsPerformed} sets) conflicts with compromised recovery (Recovery Score: ${Math.round(finalScore)}%). Prioritize recovery to avoid non-functional fatigue.`;
    } else {
      recoveryLoadStatus = 'unsupported_by_recovery';
      recoveryLoadExplanation = `Recovery capacity is currently low (${Math.round(finalScore)}%). Training volume should be held steady rather than progressed.`;
    }
  } else if (finalScore < 70) {
    recoveryLoadStatus = 'strained';
    recoveryLoadExplanation = `Recovery capacity is moderate (${Math.round(finalScore)}%). Current training volume is tolerable but does not support aggressive progression.`;
  } else {
    recoveryLoadStatus = 'supported';
    recoveryLoadExplanation = `Recovery capacity (${Math.round(finalScore)}%) is strong, supporting current training demand and progressive overload.`;
  }

  // 3. Stimulus Adequacy & Volume Classification (Downgraded to logged exposure)
  let stimulusAdequacy: 'inadequate' | 'appropriate' | 'excessive' | 'unknown';
  let stimulusSummary: string;
  let volumeClassification: 'too_low' | 'appropriate' | 'excessive' | 'unknown';
  let volumeExplanation: string;

  if (validLogs.length === 0) {
    stimulusAdequacy = 'unknown';
    stimulusSummary = 'No workout logs recorded in the rolling 7-day window. Training exposure is currently unmeasured.';
    volumeClassification = 'unknown';
    volumeExplanation = 'Awaiting logged workout sessions to evaluate training exposure.';
  } else if (avgSetsPerExercise < 2 || (loggedDaysCount >= 2 && totalSetsPerformed < 8)) {
    stimulusAdequacy = 'inadequate';
    stimulusSummary = `You're averaging ${avgSetsPerExercise} working sets per exercise across ${loggedDaysCount} logged session${loggedDaysCount !== 1 ? 's' : ''}. Working volume is below standard exposure thresholds to establish consistent training demand.`;
    volumeClassification = 'too_low';
    volumeExplanation = `Total logged exposure (${totalSetsPerformed} sets) is below standard training volume guidelines.`;
  } else if (recoveryLoadStatus === 'excessive_load') {
    stimulusAdequacy = 'excessive';
    stimulusSummary = `Logged training volume (${totalSetsPerformed} sets across ${loggedDaysCount} logged days) conflicts with compromised systemic recovery.`;
    volumeClassification = 'excessive';
    volumeExplanation = `High training demand is compounding residual fatigue. Consider tapering session volume until recovery rebounds.`;
  } else {
    stimulusAdequacy = 'appropriate';
    stimulusSummary = `You're averaging ${avgSetsPerExercise} working sets per exercise across ${loggedDaysCount} logged session${loggedDaysCount !== 1 ? 's' : ''}. Logged training exposure is consistent across tracked sessions.`;
    volumeClassification = 'appropriate';
    volumeExplanation = `Logged volume (${totalSetsPerformed} sets) aligns with your training schedule and experience level.`;
  }

  // 4. Progression Analysis (session-to-session load and set comparison)
  let progressionState: 'progressing' | 'stalled' | 'regressing' | 'inconclusive';
  let progressionExplanation: string;

  if (validLogs.length === 0) {
    progressionState = 'inconclusive';
    progressionExplanation = 'No workout data logged this week to evaluate progression.';
  } else {
    let exercisesWithHistory = 0;
    let progressedCount = 0;
    let regressedCount = 0;
    let flatCount = 0;
    let setOnlyComparisonCount = 0;

    for (const [exName, currentExLogs] of exerciseLogsMap.entries()) {
      const priorExLogs = priorLogs.filter((p) => (p.exerciseName || '').trim().toLowerCase() === exName.toLowerCase());
      if (priorExLogs.length === 0) continue;

      exercisesWithHistory++;
      const currentSorted = [...currentExLogs].sort((a, b) => b.timestamp - a.timestamp);
      const priorSorted = [...priorExLogs].sort((a, b) => b.timestamp - a.timestamp);

      const latestCurrent = currentSorted[0];
      const latestPrior = priorSorted[0];

      const currentSets = latestCurrent?.setsPerformed || 0;
      const priorSets = latestPrior?.setsPerformed || 0;

      const currentLoads = latestCurrent?.setLoads?.filter((x) => typeof x === 'number' && Number.isFinite(x) && x > 0) ?? [];
      const priorLoads = latestPrior?.setLoads?.filter((x) => typeof x === 'number' && Number.isFinite(x) && x > 0) ?? [];

      const hasLoadComparison = currentLoads.length > 0 && priorLoads.length > 0;

      if (hasLoadComparison) {
        const currentAvgLoad = currentLoads.reduce((a, b) => a + b, 0) / currentLoads.length;
        const priorAvgLoad = priorLoads.reduce((a, b) => a + b, 0) / priorLoads.length;

        if (currentAvgLoad > priorAvgLoad && currentSets >= priorSets) {
          progressedCount++;
        } else if (currentAvgLoad < priorAvgLoad) {
          regressedCount++;
        } else if (currentSets > priorSets) {
          progressedCount++;
        } else if (currentSets < priorSets) {
          regressedCount++;
        } else {
          flatCount++;
        }
      } else {
        // Sets only: evaluate exposure consistency, not strength progression
        setOnlyComparisonCount++;
        if (currentSets > priorSets) {
          progressedCount++;
        } else if (currentSets < priorSets) {
          regressedCount++;
        } else {
          flatCount++;
        }
      }
    }

    if (exercisesWithHistory === 0) {
      progressionState = 'inconclusive';
      progressionExplanation = `Establishing baseline training volume. Prior logs for these exercises are needed to evaluate progression.`;
    } else if (setOnlyComparisonCount === exercisesWithHistory) {
      progressionState = regressedCount > flatCount && regressedCount > progressedCount
        ? 'regressing'
        : progressedCount > 0
        ? 'progressing'
        : 'inconclusive';
      progressionExplanation = regressedCount > flatCount && regressedCount > progressedCount
        ? `Logged working sets decreased across ${regressedCount} of ${exercisesWithHistory} tracked exercises compared to prior sessions.`
        : progressedCount > 0
        ? `Working set volume increased across ${progressedCount} of ${exercisesWithHistory} tracked exercises. Log resistance loads (kg) to evaluate strength progression.`
        : `Working set exposure is consistent across ${flatCount} tracked exercises. Log resistance loads (kg) to evaluate strength progression.`;
    } else if (progressedCount > 0 && progressedCount >= regressedCount) {
      progressionState = 'progressing';
      progressionExplanation = `Recent sessions are meeting or exceeding previous targets across ${progressedCount} of ${exercisesWithHistory} tracked exercise${exercisesWithHistory !== 1 ? 's' : ''}, supporting positive training progression.`;
    } else if (regressedCount > progressedCount && regressedCount >= flatCount) {
      progressionState = 'regressing';
      progressionExplanation = `Set performance or loading decreased across ${regressedCount} of ${exercisesWithHistory} tracked exercise${exercisesWithHistory !== 1 ? 's' : ''} compared to prior sessions.`;
    } else {
      progressionState = 'stalled';
      progressionExplanation = `Training volume and load remained flat across ${flatCount} tracked exercise${flatCount !== 1 ? 's' : ''} without measurable progression.`;
    }
  }

  // 5. Muscle Group Stimulus Breakdown (Grounded in logged exposure)
  const muscleGroupStimulus: MuscleGroupStimulus[] = ANATOMICAL_MUSCLE_GROUPS.map((mg) => {
    const data = muscleGroupMap.get(mg);
    const sets = data?.sets ?? 0;
    const exercises = Array.from(data?.exercises ?? []);

    let stimulusTier: 'high' | 'moderate' | 'low' | 'none';
    let explanation: string;

    if (sets >= 6) {
      stimulusTier = 'high';
      explanation = `Logged ${sets} working sets across ${exercises.slice(0, 3).join(', ')}. High logged exposure.`;
    } else if (sets >= 3) {
      stimulusTier = 'moderate';
      explanation = `Logged ${sets} working sets across ${exercises.slice(0, 2).join(', ')}. Moderate logged exposure.`;
    } else if (sets >= 1) {
      stimulusTier = 'low';
      explanation = `Logged ${sets} working set${sets !== 1 ? 's' : ''} (${exercises[0] ?? ''}). Low logged exposure.`;
    } else {
      stimulusTier = 'none';
      explanation = `No working sets logged for ${mg} in the rolling window.`;
    }

    return {
      muscleGroup: mg,
      setsPerformed: sets,
      exercises,
      stimulusTier,
      explanation,
    };
  });

  const loggedGroups = muscleGroupStimulus.filter((m) => m.stimulusTier !== 'none');
  const primaryStimulatedMusclesSummary = loggedGroups.length > 0
    ? loggedGroups
        .map((m) => `${m.muscleGroup} (${m.setsPerformed} sets)`)
        .join(' · ')
    : 'No muscle groups logged this week';

  // 6. Top Training Action
  let topTrainingAction: string;
  if (validLogs.length === 0) {
    topTrainingAction = 'Log your training sessions to unlock personalized training exposure and progression intelligence.';
  } else if (recoveryLoadStatus === 'excessive_load') {
    topTrainingAction = 'Cap working sets at 2–3 per exercise until your Recovery Score improves above 70%.';
  } else if (isPartialWeek) {
    const remaining = intendedFrequency - loggedDaysCount;
    topTrainingAction = `Complete your ${remaining} remaining planned session${remaining !== 1 ? 's' : ''} to meet your weekly frequency goal.`;
  } else if (stimulusAdequacy === 'inadequate') {
    topTrainingAction = 'Increase volume to 3–4 working sets per exercise on primary compound movements.';
  } else if (progressionState === 'stalled') {
    topTrainingAction = 'Attempt a small load increase or an additional set on your primary lifts next session.';
  } else {
    topTrainingAction = 'Maintain current progressive set targets and session loading into your next workout.';
  }

  // 7. Bottleneck Candidate Determination for Primary Limiter
  let isBottleneckCandidate = false;
  let bottleneckType: PersonalizedTrainingIntelligence['bottleneckType'];
  let bottleneckReason: string | undefined;

  // Crucial: Missing workout logs (confidence Low / 0 logs) NEVER trigger Training Stimulus Bottleneck
  if (validLogs.length > 0 && confidence !== 'Low') {
    if (recoveryLoadStatus === 'excessive_load') {
      isBottleneckCandidate = true;
      bottleneckType = 'excessive_volume_relative_to_recovery';
      bottleneckReason = `Training volume (${totalSetsPerformed} sets) is excessive relative to your compromised recovery capacity (Recovery Score: ${Math.round(finalScore)}%).`;
    } else if (stimulusAdequacy === 'inadequate') {
      isBottleneckCandidate = true;
      bottleneckType = 'inadequate_exposure';
      bottleneckReason = `Working set volume (${avgSetsPerExercise} sets/exercise) is inadequate to establish consistent training demand.`;
    } else if (!isPartialWeek && loggedDaysCount <= Math.floor(intendedFrequency / 2) && (recoveryData?.consistencyScoreRaw ?? 0) >= 60) {
      isBottleneckCandidate = true;
      bottleneckType = 'inconsistent_frequency';
      bottleneckReason = `Inconsistent training frequency (${loggedDaysCount} of ${intendedFrequency} intended days) is limiting weekly exposure.`;
    } else if (
      progressionState === 'stalled' &&
      (recoveryData?.nutritionScoreRaw ?? 0) >= 75 &&
      (recoveryData?.sleepScoreRaw ?? 0) >= 75 &&
      confidence === 'High'
    ) {
      isBottleneckCandidate = true;
      bottleneckType = 'stalled_progression';
      bottleneckReason = `Training progression has stalled despite high nutritional and sleep recovery support.`;
    } else if (progressionState === 'regressing') {
      isBottleneckCandidate = true;
      bottleneckType = 'insufficient_progressive_stimulus';
      bottleneckReason = `Recent training performance is regressing below previous volume and load targets.`;
    }
  }

  return {
    hasData: validLogs.length > 0,
    loggedDaysCount,
    intendedFrequency,
    frequencyDisplay,
    isPartialWeek,
    confidence,
    confidenceReason,
    totalSetsPerformed,
    avgSetsPerSession,
    avgSetsPerExercise,
    exercisesLoggedCount,
    stimulusAdequacy,
    stimulusSummary,
    volumeClassification,
    volumeExplanation,
    progressionState,
    progressionExplanation,
    recoveryLoadStatus,
    recoveryLoadExplanation,
    muscleGroupStimulus,
    primaryStimulatedMusclesSummary,
    topTrainingAction,
    isBottleneckCandidate,
    bottleneckType,
    bottleneckReason,
  };
}

