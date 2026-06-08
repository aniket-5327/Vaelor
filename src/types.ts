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

export interface MacroTarget {
  protein: { grams: number; calories: number; percentage: number };
  carbs: { grams: number; calories: number; percentage: number };
  fats: { grams: number; calories: number; percentage: number };
}

export interface FormulaResults {
  bmi: number;
  bmiCategory: string;
  ffmi: number;
  ffmiCategory: string;
  adjustedFfmi: number;
  tdee: number;
  targetCalories: number;
  proteinRecommendation: number; // grams
  recommendedStrategy: 'Cut' | 'Lean Bulk' | 'Recomp' | 'Maintain';
  idealBodyFatRange: { min: number; max: number };
}

export interface GeminiAnalysisPayload {
  executiveSummary: string;
  biologicalContext: string;
  scienceBasedRecommendations: string[];
  ffmiEvaluation: string;
  estimatedTimeframe: string;
  weeklyFatLossOrTargetGain: string;
}

export interface VaelorUser {
  id: string;
  name: string;
  email: string;
  profileData: OnboardingAnswers;
  assessmentData: GeminiAnalysisPayload;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  recoveryMetrics: Record<string, any>;
  preferences: {
    theme: string;
    notificationsEnabled: boolean;
    dailyResetTime: string;
  };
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

export interface RecoveryMetric {
  id: string;
  userId: string;
  timestamp: number;
  recoveryScore: number;
  notes: string;
}

export interface UserState {
  answers: OnboardingAnswers | null;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
}
