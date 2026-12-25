/**
 * Vaelor - Premium Physique Intelligence Platform
 * TypeScript global types and interfaces.
 */
import type { ProtocolRiskAssessment, RecommendedProtocol, ProtocolType } from './utils/protocolRiskEngine';
import type { PhysiqueClassification } from './utils/physiqueClassification';

export type { RecommendedProtocol, ProtocolType, PhysiqueClassification };

export interface ActiveProtocol {
  // Persisted User Inputs (10 fields)
  currentWeight: number;
  height: number;
  age: number;
  gender: 'male' | 'female' | 'other';
  bodyFatPercentage: number;
  activityLevel: ActivityLevel;
  goal: PhysiqueGoal;
  massTargetMode: 'suggested' | 'custom';
  targetWeight: number;
  targetTimeline: string;

  // Canonical Derived Values (13 fields)
  deltaWeight: number;
  timelineWeeks: number;
  weeklyRateKg: number;
  weeklyRatePct: number;
  tdee: number;
  rawTargetCalories: number;
  targetCalories: number;
  proteinRecommendation: number;
  macros: {
    protein: { grams: number; calories: number; percentage: number };
    carbs: { grams: number; calories: number; percentage: number };
    fats: { grams: number; calories: number; percentage: number };
  };
  recommendedStrategy: string;
  bmi: number;
  ffmi: number;
  protocolRisk: ProtocolRiskAssessment;

  // Constraints & Clamping Metadata (4 fields)
  isFloorClamped: boolean;
  isMacroFloorClamped: boolean;
  isCeilingClamped: boolean;
  protocolType: ProtocolType;

  // Recommendation Object (1 field)
  recommendedProtocol: RecommendedProtocol;

  // Diagnostic fields from calculatePhysiqueCore
  bmiCategory: string;
  ffmiCategory: string;
  adjustedFfmi: number;
  classification: PhysiqueClassification;
  idealBodyFatRange: { min: number; max: number };
}

export interface OnboardingAnswers {
  firstName: string;
  goal: PhysiqueGoal;
  gender: 'male' | 'female' | 'other';
  age: number;
  height: number; // in cm
  weight: number; // in kg
  activityLevel: ActivityLevel;
  bodyFatPercentage: number;
  trainingExperience: TrainingExperience;
  biggestFrustrations: string[];
  desiredPhysiqueStyle: string;
  targetTimeline?: string;
  targetWeight?: number;
  massTargetMode?: 'suggested' | 'custom';
  weightUnit?: 'kg' | 'lbs';
  heightUnit?: 'cm' | 'ft';
}

export interface HealthDataConsentRecord {
  granted: boolean;
  version: string;
  timestamp: string;
  revokedAt?: string;
  type: 'health_data_processing';
}

export type PhysiqueGoal = 'Fat Loss' | 'Muscle Gain' | 'Recomp' | 'Athletic Performance';

export type WorkoutFrequencyDays = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type LegacyWorkoutFrequency = '1–2 DAYS/WEEK' | '3–4 DAYS/WEEK' | '5 DAYS/WEEK' | '6–7 DAYS/WEEK';
export type WorkoutFrequency = WorkoutFrequencyDays | LegacyWorkoutFrequency;

/** Legacy alias for WorkoutFrequency, kept for backward compatibility with existing profile schemas. */
export type ActivityLevel = WorkoutFrequency | 'Sedentary' | 'Lightly Active' | 'Moderately Active' | 'Very Active' | 'Extra Active';

export type TrainingExperience = '0–1 YEARS' | '1–2 YEARS' | '2–3 YEARS' | '3+ YEARS';

/**
 * Vaelor Plus entitlement model.
 *
 * `trial` is auto-granted once, at onboarding completion (see
 * startVaelorPlusTrial in src/utils/subscription.ts), for TRIAL_DURATION_DAYS.
 * `premium` is a paid Vaelor Plus subscription via RevenueCat/Play Billing.
 * Resolution (including trial-expiry fail-closed behavior) always goes through
 * the single resolver in src/utils/subscription.ts — never branch on these
 * fields directly in UI code.
 */
export type SubscriptionTier = 'free' | 'trial' | 'premium';

/** Source of a paid/trial entitlement, for auditability. */
export type EntitlementSource = 'none' | 'play_billing' | 'revenuecat' | 'promo';

/** Subscription fields stored on the user document. All optional for back-compat with pre-Plus accounts. */
export interface SubscriptionState {
  subscriptionTier?: SubscriptionTier;
  /** ISO string — set when the Vaelor Plus trial is granted. */
  trialStartedAt?: string | null;
  /** ISO string — set when the Vaelor Plus trial is granted. */
  trialEndsAt?: string | null;
  entitlementSource?: EntitlementSource;
  /**
   * True once a trial has ever been granted to this account. Distinct from
   * "currently in trial" — used to decide CTA copy ("Start free trial" vs
   * "Subscribe") so a lapsed-trial user is never offered a second trial.
   */
  hasUsedTrial?: boolean;
  /** True after the one-time trial-expiry screen has been shown. */
  hasSeenTrialExpiry?: boolean;
}

/** Vaelor Plus-gated feature surfaces. Centralised so gating checks can't typo a feature name. */
export type VaelorPlusFeature =
  | 'recoveryScore'
  | 'weeklyReport'
  | 'mealTemplates'
  | 'adaptiveTargets'
  | 'advancedAnalytics'
  | 'workoutTemplates'
  | 'recommendedSets';

/** Free-tier daily caps. Plus is unlimited for both. */
export type MeteredFeature = 'foodLog' | 'barcodeScan';

/**
 * Per-day usage counters, stored at users/{uid}/dailyUsage/{YYYY-MM-DD}
 * (local device date, not UTC — see usageLimits.ts). Firestore-backed so a
 * localStorage clear alone can't reset the count for a signed-in user.
 */
export interface DailyUsage {
  date: string; // YYYY-MM-DD, local device date — doc ID mirrors this field
  foodLogCount: number;
  barcodeScanCount: number;
}

export interface OnboardingAnalysis {
  executiveSummary: string;
  biologicalContext: string;
  scienceBasedRecommendations: string[];
  ffmiEvaluation: string;
  estimatedTimeframe: string;
  weeklyFatLossOrTargetGain: string;
}

/**
 * Nutritional Intelligence food entry.
 * All macro values are per 100 g unless noted.
 */
export interface NIFood {
  name: string;
  cal: number;          // kcal per 100 g
  pro: number;          // protein g per 100 g
  carb: number;         // carbs g per 100 g
  fat: number;          // fat g per 100 g
  category: string;
  gramsPerPiece?: number;    // grams for 1 piece/unit (falls back to 100)
  gramsPerServing?: number;  // grams for 1 serving   (falls back to 150)
}

// `adherenceDay` (all three logs below): the getAdherenceDateStr() result,
// captured ONCE at creation time in App.tsx's handleAdd*Log. Without this, every
// read recomputed "which day was this" from the raw timestamp against whatever
// timezone the device happens to be set to NOW — so a user who travels, or
// whose device crosses a DST boundary, would see past logs silently reshuffle
// between adherence-days, jumping/resetting streaks and scores with no data
// having actually changed. Optional so logs synced before this field existed
// fall back to the old recompute-from-timestamp behavior (see timeTracker.ts's
// resolveAdherenceDay helper) — never a breaking change for existing data.
export interface FoodLog {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  timestamp: number;
  adherenceDay?: string;
}

export interface SleepLog {
  id: string;
  totalMinutes: number;
  quality: 'Poor' | 'Fair' | 'Good' | 'Optimal';
  timestamp: number;
  adherenceDay?: string;
}

export interface WeightLog {
  id: string;
  weight: number;
  timestamp: number;
  adherenceDay?: string;
}

/**
 * Training exercise catalog entry (src/utils/trainingDatabase.ts), mirrors
 * NIFood's role for the food database — a static, curated reference list.
 */
export interface Exercise {
  id?: string;
  name: string;
  muscleGroup: 'Chest' | 'Back' | 'Shoulders' | 'Arms' | 'Legs' | 'Core' | 'Full Body';
  equipment: 'Barbell' | 'Dumbbell' | 'Machine' | 'Cable' | 'Bodyweight' | 'Kettlebell';
  aliases?: string[];
  secondaryMuscles?: string[];
  movementPattern?: 'Horizontal Push' | 'Vertical Push' | 'Horizontal Pull' | 'Vertical Pull' | 'Squat' | 'Hinge' | 'Lunge' | 'Isolation' | 'Carries';
}

// `adherenceDay`: same purpose as FoodLog/SleepLog/WeightLog — captured once at
// creation via getAdherenceDateStr(), never recomputed from a raw timestamp on
// read. See FoodLog's doc comment for why.
export interface WorkoutLog {
  id: string;
  exerciseName: string; // matches Exercise.name in trainingDatabase.ts
  setsPerformed: number;
  recommendedSets: number; // snapshot of what was recommended at log time, for history/progression — not re-derived later
  timestamp: number;
  adherenceDay?: string;
  setLoads?: number[]; // load in kg for each performed set (0.5 kg increments, bounded 0–500 kg in storage)
  /**
   * Qualitative effort rating: 1 (Very Light), 2 (Light), 3 (Moderate), 4 (Hard), 5 (Max Effort / Failure).
   * Missing/undefined means unknown/unrecorded (never treated as 0).
   * For single-exercise logs, represents exercise-level effort; for template sessions, represents overall session effort.
   */
  intensity?: 1 | 2 | 3 | 4 | 5;
}

export interface WeeklyTrainingSummary {
  workoutsCompleted: number;
  totalSetsPerformed: number;
  totalRecommendedSets: number;
  volumeAdherencePct: number;
  exercisesLoggedCount: number;
  muscleGroupsTrained: string[];
  hasTrainingData: boolean;
  isEligible?: boolean;
}

export interface WeeklySnapshot {
  /**
   * Version of the snapshot schema:
   * 1 = legacy journey-relative (pre-Task 43, default if absent)
   * 2 = canonical Monday-Sunday calendar week
   */
  snapshotVersion?: 1 | 2;

  /** Canonical ISO week string: "YYYY-Www" (e.g. "2026-W36"). Present for version 2. */
  weekKey?: string;

  /** Sequential week number or calendar week index. */
  weekNumber: number;

  /** Legacy journey-relative day index (e.g. 1, 8). Optional in v2. */
  weekStartDay?: number;
  /** Legacy journey-relative day index (e.g. 7, 14). Optional in v2. */
  weekEndDay?: number;

  /** ISO date string of Monday: "YYYY-MM-DD" (version 2) */
  startDate?: string;
  /** ISO date string of Sunday: "YYYY-MM-DD" (version 2) */
  endDate?: string;

  /** Epoch ms of Monday 04:30:00 local (version 2) */
  weekStartTimestamp?: number;
  /** Epoch ms of next Monday 04:30:00 local exclusive (version 2) */
  weekEndTimestampExclusive?: number;

  label: string;
  dayRange: string;
  timestamp: number;
  
  finalScore: number;
  oneSentence: string;
  coachParagraph: string;
  dataConfidencePct: number;
  
  sleepScore: number;
  nutritionScore: number;
  consistencyScore: number;
  weightTrendScore: number;

  /**
   * Which scoring formula produced the scores in this snapshot. Absent on every
   * snapshot written before 2026-08-05, which used the formula that divided
   * sleep and nutrition by a fixed 7 and excluded consistency when either log
   * type was missing. 2 is the quality/coverage split. Do not compare scores
   * across versions without saying which is which.
   */
  scoreVersion?: number;
  
  avgDailyCals: number;
  targetCals: number;
  calDelta: number;
  calAdherenceDays: number;
  
  avgDailyPro: number;
  targetPro: number;
  proDelta: number;
  proAdherenceDays: number;
  
  avgDailyCarbs: number;
  targetCarbs: number;
  avgDailyFats: number;
  targetFats: number;
  
  avgSleepHours: number;
  
  weeklyWeightDelta: number;
  recentWeight: WeightLog[];
  strategy: string;
  
  cnsStatus?: string;
  cnsSub?: string;
  cnsColor?: string;
  
  warnings: Array<{ message: string; severity: 'critical' | 'moderate' }>;
  topActions: Array<{
    title: string;
    context: string;
    action: string;
    impact: number;
  }>;
  trainingSummary?: WeeklyTrainingSummary;

  /** Whether this snapshot represents a partial initial tenure week (< 7 available days) */
  isPartialWeek?: boolean;
  /** Number of available adherence days during user tenure in this week (1-7) */
  availableDaysCount?: number;
  /** Total distinct days logged across any domain in this week */
  totalLoggedDays?: number;
  /** Number of distinct days with food logs in this week */
  foodDaysCount?: number;
  /** Number of distinct days with sleep logs in this week */
  sleepDaysCount?: number;
  /** Exact numerator and basis used by consistencyScore (cross-domain or domain-aware). */
  consistencyDaysCount?: number;
  consistencyBasisLabel?: string;
  /** True only when the snapshot's weekly weight delta met >= 3 distinct days across >= 4 days. */
  hasReliableWeightTrend?: boolean;
  /** Decoupled domain confidence levels (Task 27 aligned) */
  foodConfidence?: 'None' | 'Low' | 'Medium' | 'High';
  sleepConfidence?: 'None' | 'Low' | 'Medium' | 'High';
}


