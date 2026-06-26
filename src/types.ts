/**
 * Vaelor - Premium Physique Intelligence Platform
 * TypeScript global types and interfaces.
 */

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
  weightUnit?: 'kg' | 'lbs';
  heightUnit?: 'cm' | 'ft';
}

export type PhysiqueGoal = 'Fat Loss' | 'Muscle Gain' | 'Recomp' | 'Athletic Performance' | 'Aesthetic Physique';

export type ActivityLevel = 'Sedentary' | 'Lightly Active' | 'Moderately Active' | 'Very Active' | 'Extra Active';

export type TrainingExperience = '0–1 Years' | '1–2 Years' | '2–4 Years' | '4+ Years';

/**
 * Subscription entitlement model.
 *
 * v1 ships NO billing — every account resolves to `free`. These types exist so a
 * future Google Play Billing / RevenueCat integration can populate the user doc
 * without a schema change. `trial` is a supported state but is never auto-granted
 * in v1 (nothing converts a trial to paid yet, and nothing enforces its expiry on
 * the server), so assigning it would misrepresent a paid relationship that does
 * not exist. See src/utils/subscription.ts for the single resolver.
 */
export type SubscriptionTier = 'free' | 'trial' | 'premium';

/**
 * Source of a paid/trial entitlement. v1 only ever stores `none`. Reserved for the
 * future billing layer so the origin of an entitlement is auditable.
 */
export type EntitlementSource = 'none' | 'play_billing' | 'revenuecat' | 'promo';

/** Subscription fields stored on the user document. All optional in v1. */
export interface SubscriptionState {
  subscriptionTier?: SubscriptionTier;
  /** ISO string — set only when a real trial is granted by the billing layer. */
  trialStartedAt?: string | null;
  /** ISO string — set only when a real trial is granted by the billing layer. */
  trialEndsAt?: string | null;
  entitlementSource?: EntitlementSource;
}

export interface GeminiAnalysisPayload {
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

export interface FoodLog {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  timestamp: number;
}

export interface SleepLog {
  id: string;
  totalMinutes: number;
  quality: 'Poor' | 'Fair' | 'Good' | 'Optimal';
  timestamp: number;
}

export interface WeightLog {
  id: string;
  weight: number;
  timestamp: number;
}

export interface WeeklySnapshot {
  weekNumber: number;
  weekStartDay: number;
  weekEndDay: number;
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
  
  cnsStatus: string;
  cnsSub: string;
  cnsColor: string;
  
  warnings: Array<{ message: string; severity: 'critical' | 'moderate' }>;
  topActions: Array<{
    title: string;
    context: string;
    action: string;
    impact: number;
  }>;
}


