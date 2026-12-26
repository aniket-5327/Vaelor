/**
 * Vaelor - Elite Biomechanic & Physiological Calculators
 * Implements clinical formulas for TDEE, FFMI, BMI, and nutritional energy distribution.
 */

import { classifyPhysique } from './physiqueClassification';
import { OnboardingAnswers, WorkoutFrequencyDays, ActivityLevel, TrainingExperience, ActiveProtocol } from '../types';
import { parseTimelineWeeks, evaluateProtocolRisk } from './protocolRiskEngine';

/** Maximum user age accepted across onboarding and profile editing. */
export const MAX_USER_AGE = 100;

export const CADENCE_CAPTIONS: Record<WorkoutFrequencyDays, string> = {
  0: "Rest & recovery / sedentary focus",
  1: "Introductory cadence · 1 session/week",
  2: "Light cadence · 2 sessions/week",
  3: "Standard cadence · 3 sessions/week",
  4: "Progressive split · 4 sessions/week",
  5: "Dedicated split · 5 sessions/week",
  6: "High volume split · 6 sessions/week",
  7: "Daily training schedule · 7 sessions/week",
};

/**
 * Deterministically normalizes any legacy or arbitrary workout frequency / activity level.
 * Returns strictly a WorkoutFrequencyDays integer (0..7).
 */
export function normalizeWorkoutFrequency(raw: unknown): WorkoutFrequencyDays {
  if (typeof raw === "number") {
    if (isNaN(raw)) return 3;
    const rounded = Math.round(raw);
    if (rounded < 0) return 0;
    if (rounded > 7) return 7;
    return rounded as WorkoutFrequencyDays;
  }

  if (typeof raw !== "string") return 3;
  const s = raw.trim().toUpperCase();

  // Exact numeric values or "{d} DAYS/WEEK"
  if (s === "0" || s === "0 DAYS/WEEK" || s === "SEDENTARY") return 0;
  if (s === "1" || s === "1 DAYS/WEEK") return 1;
  if (s === "2" || s === "2 DAYS/WEEK" || s === "1–2 DAYS/WEEK" || s === "1-2 DAYS/WEEK" || s === "LIGHTLY ACTIVE" || s === "LIGHTLY") return 2;
  if (s === "3" || s === "3 DAYS/WEEK" || s === "3–4 DAYS/WEEK" || s === "3-4 DAYS/WEEK" || s === "MODERATELY ACTIVE" || s === "MODERATELY") return 3;
  if (s === "4" || s === "4 DAYS/WEEK") return 4;
  if (s === "5" || s === "5 DAYS/WEEK" || s === "VERY ACTIVE") return 5;
  if (s === "6" || s === "6 DAYS/WEEK" || s === "6–7 DAYS/WEEK" || s === "6-7 DAYS/WEEK" || s === "EXTRA ACTIVE") return 6;
  if (s === "7" || s === "7 DAYS/WEEK") return 7;

  // Partial match for legacy descriptive ActivityLevel strings
  if (s.includes("SEDENTARY")) return 0;
  if (s.includes("LIGHTLY")) return 2;
  if (s.includes("MODERATELY")) return 3;
  if (s.includes("VERY ACTIVE")) return 5;
  if (s.includes("EXTRA ACTIVE")) return 6;

  const parsed = parseInt(s, 10);
  if (!isNaN(parsed)) {
    if (parsed < 0) return 0;
    if (parsed > 7) return 7;
    return parsed as WorkoutFrequencyDays;
  }

  return 3;
}

/**
 * Resolves the caloric activity/workout multiplier using Model 2:
 * M(d) = 1.250 + 0.065 * d
 * Evaluated with 4-decimal precision: Number((1.250 + 0.065 * d).toFixed(4)).
 */
export function resolveActivityMultiplier(activityLevel: unknown): number {
  const d = normalizeWorkoutFrequency(activityLevel);
  return Number((1.250 + 0.065 * d).toFixed(4));
}

/**
 * Deterministically normalizes any legacy or arbitrary training experience string.
 */
export function normalizeTrainingExperience(raw: unknown): TrainingExperience {
  if (typeof raw !== "string") return "1–2 YEARS";
  const s = raw.trim().toUpperCase();
  if (s.includes("0–1") || s.includes("0-1")) return "0–1 YEARS";
  if (s.includes("1–2") || s.includes("1-2")) return "1–2 YEARS";
  if (s.includes("2–3") || s.includes("2-3") || s.includes("2–4") || s.includes("2-4")) return "2–3 YEARS";
  if (s.includes("3+") || s.includes("4+")) return "3+ YEARS";

  return "1–2 YEARS";
}

/**
 * Stage 1 of the 1-way physique pipeline:
 * Inputs -> Core Biometrics, Energy Targets & Reconciled Macros.
 * Pure calculation with no calls into downstream classification or risk modules.
 */
function computeCoreBiometricsAndTargets(
  weight: number, // in kg
  height: number, // in cm
  age: number,
  gender: 'male' | 'female' | 'other',
  activityLevel: ActivityLevel | string = 3,
  bodyFat: number,
  goal: string,
  trainingExperience: string = "1–2 YEARS",
  desiredPhysiqueStyle: string = "Lean aesthetic",
  targetWeight?: number,
  targetTimeline: string = "12 Weeks"
) {
  // Defensive clamping and fallbacks to prevent division-by-zero, NaN, or Infinity
  const safeWeight = Math.max(30, Math.min(300, isNaN(weight) || weight <= 0 ? 70 : weight));
  const safeHeight = Math.max(100, Math.min(250, isNaN(height) || height <= 0 ? 170 : height));
  const safeAge = Math.max(13, Math.min(100, isNaN(age) || age <= 0 ? 25 : age));
  const safeBodyFat = isNaN(bodyFat) || bodyFat <= 0 ? 15 : Math.max(2, Math.min(60, bodyFat));

  // Normalized experience string
  const normalizedExperience = normalizeTrainingExperience(trainingExperience);

  // Whether the caller actually supplied a body-fat measurement. safeBodyFat is floored
  // at 2, so it can never itself signal "unknown" — track it from the raw input so the
  // BMR fallback (Mifflin-St Jeor, which needs no body fat) is actually reachable.
  const hasBodyFatInput = !isNaN(bodyFat) && bodyFat > 0;

  // 1. BMI Calculation
  const heightM = safeHeight / 100;
  const bmi = safeWeight / (heightM * heightM);
  let bmiCategory: string;
  
  if (bmi < 18.5) {
    bmiCategory = "Underweight";
  } else if (bmi < 25) {
    bmiCategory = "Optimal weight";
  } else if (bmi < 30) {
    bmiCategory = "Above optimal";
  } else {
    bmiCategory = "Elevated body-fat range";
  }

  // 2. FFMI (Fat Free Mass Index) & Normalized FFMI
  // Current Lean Body Mass is anchored strictly to CURRENT weight (never targetWeight)
  const currentLbm = safeWeight * (1 - safeBodyFat / 100);
  const ffmi = currentLbm / (heightM * heightM);
  
  // Normalized FFMI adjusts for heights differing from 1.8m
  const adjustedFfmi = ffmi + 6.1 * (1.8 - heightM);

  let ffmiCategory: string;
  if (gender === "female") {
    if (adjustedFfmi < 14) ffmiCategory = "Beginner";
    else if (adjustedFfmi < 16) ffmiCategory = "Average";
    else if (adjustedFfmi < 18) ffmiCategory = "Athletic";
    else if (adjustedFfmi < 21) ffmiCategory = "Advanced";
    else ffmiCategory = "Elite";
  } else {
    if (adjustedFfmi < 18) ffmiCategory = "Beginner";
    else if (adjustedFfmi < 20) ffmiCategory = "Average";
    else if (adjustedFfmi < 22) ffmiCategory = "Athletic";
    else if (adjustedFfmi < 25) ffmiCategory = "Advanced";
    else ffmiCategory = "Elite";
  }

  // 3. Basal Metabolic Rate — Katch-McArdle when body fat is known (uses CURRENT lean
  // mass, never a hypothetical target-weight LBM, since BMR reflects the body's mass
  // today), else Mifflin-St Jeor off current weight (needs no body-fat estimate).
  let bmr: number;
  if (hasBodyFatInput) {
    bmr = 370 + (21.6 * currentLbm);
  } else {
    if (gender === 'male' || gender === 'other') {
      bmr = (10 * safeWeight) + (6.25 * safeHeight) - (5 * safeAge) + 5;
    } else {
      bmr = (10 * safeWeight) + (6.25 * safeHeight) - (5 * safeAge) - 161;
    }
  }

  // 4. Total Daily Energy Expenditure (TDEE) multiplier
  // Resolves workout frequency (1.35, 1.45, 1.65, 1.80) while preserving legacy activity levels (1.20, 1.35, 1.45, 1.65, 1.80).
  const activityMultiplier = resolveActivityMultiplier(activityLevel);
  const tdee = Math.round(bmr * activityMultiplier);

  // 5. Strategy adjustments
  let recommendedStrategy: 'Cut' | 'Lean Bulk' | 'Recomp' | 'Maintain';
  let targetCalories: number;

  // Potential for muscle gain reduces as training experience increases
  let maxSurplusFactor = 0.08;
  let maxSurplusCals = 300;

  if (normalizedExperience === "0–1 YEARS") {
    maxSurplusFactor = 0.12;
    maxSurplusCals = 450;
  } else if (normalizedExperience === "1–2 YEARS") {
    maxSurplusFactor = 0.08;
    maxSurplusCals = 300;
  } else if (normalizedExperience === "2–3 YEARS") {
    maxSurplusFactor = 0.05;
    maxSurplusCals = 200;
  } else if (normalizedExperience === "3+ YEARS") {
    maxSurplusFactor = 0.03;
    maxSurplusCals = 100;
  }

  // Deficit aggressive level scales with training experience and body fat
  let deficitFactor = 0.85; // baseline 15% deficit
  if (normalizedExperience === "0–1 YEARS") deficitFactor = 0.80;
  else if (normalizedExperience === "1–2 YEARS") deficitFactor = 0.85;
  else if (normalizedExperience === "2–3 YEARS") deficitFactor = 0.88;
  else if (normalizedExperience === "3+ YEARS") deficitFactor = 0.90;

  // Scale deficit based on body fat (higher BF -> larger deficit capacity)
  const avgBf = gender === 'female' ? 22 : 15;
  const bodyFatDeficitBonus = Math.max(0, (safeBodyFat - avgBf) * 0.002);
  deficitFactor = Math.max(0.75, deficitFactor - bodyFatDeficitBonus);

  // Target Timeline modifier (canonical parser)
  const timelineWeeks = parseTimelineWeeks(targetTimeline);
  let timelineMultiplier: number;
  if (timelineWeeks <= 4) timelineMultiplier = 1.40;
  else if (timelineWeeks <= 8) timelineMultiplier = 1.20;
  else if (timelineWeeks <= 12) timelineMultiplier = 1.0;
  else if (timelineWeeks <= 16) timelineMultiplier = 0.85;
  else if (timelineWeeks <= 24) timelineMultiplier = 0.70;
  else timelineMultiplier = 0.50;

  if (targetWeight !== undefined && !isNaN(targetWeight) && targetWeight > 0) {
    const deltaWeight = targetWeight - safeWeight;
    const weeklyPace = deltaWeight / timelineWeeks;
    // 7700 kcal per kg body tissue / 7 days = 1100 kcal/day per kg/wk rate
    const dailyAdjustment = Math.round(weeklyPace * 1100);

    if (deltaWeight < -0.2) {
      recommendedStrategy = "Cut";
      targetCalories = tdee + dailyAdjustment;
    } else if (deltaWeight > 0.2) {
      recommendedStrategy = "Lean Bulk";
      targetCalories = tdee + dailyAdjustment;
    } else {
      if (goal === "Athletic Performance") {
        recommendedStrategy = "Maintain";
        targetCalories = tdee;
      } else {
        recommendedStrategy = "Recomp";
        targetCalories = tdee - 100;
      }
    }
  } else if (goal === "Fat Loss") {
    recommendedStrategy = "Cut";
    const baseDeficit = 1 - deficitFactor;
    const finalDeficit = Math.max(0.10, baseDeficit * timelineMultiplier);
    targetCalories = tdee * (1 - finalDeficit);
  } else if (goal === "Muscle Gain") {
    recommendedStrategy = "Lean Bulk";
    const isAdvanced = normalizedExperience === "2–3 YEARS" || normalizedExperience === "3+ YEARS";
    const minSurplus = isAdvanced ? 100 : 150;
    const surplus = Math.max(minSurplus, Math.min(tdee * maxSurplusFactor * timelineMultiplier, maxSurplusCals));
    targetCalories = tdee + surplus;
  } else if (goal === "Recomp") {
    recommendedStrategy = "Recomp";
    targetCalories = tdee - 100 - Math.round(150 * (timelineMultiplier - 1.0));
  } else if (goal === "Athletic Performance") {
    recommendedStrategy = "Maintain";
    targetCalories = tdee + Math.round(100 * (timelineMultiplier - 1.0));
  } else {
    // Defensive fallback for any unexpected/corrupt goal string: defaults safely to Recomp
    recommendedStrategy = "Recomp";
    targetCalories = tdee - 100 - Math.round(150 * (timelineMultiplier - 1.0));
  }

  // Preserve raw un-clamped target calories for risk and feasibility evaluation
  const rawTargetCalories = Math.round(targetCalories);
  const isFloorClamped = rawTargetCalories < 1200;

  // Apply experience-based surplus ceiling for target-weight Lean Bulk
  if (recommendedStrategy === "Lean Bulk" && targetWeight !== undefined && !isNaN(targetWeight) && targetWeight > 0) {
    const maxSurplus =
      normalizedExperience === "0–1 YEARS" ? 300 :
      normalizedExperience === "1–2 YEARS" ? 200 : 150;
    const surplus = targetCalories - tdee;
    if (surplus > maxSurplus) {
      targetCalories = tdee + maxSurplus;
    }
  }

  // Realistic Safety Caps on Pre-Macro Target
  if (targetCalories < 1200) targetCalories = 1200;
  if (targetCalories > 4500) targetCalories = 4500;
  targetCalories = Math.round(targetCalories);

  // 6. Macro breakdowns
  // ── PROTEIN: Scaled strictly off CURRENT Lean Body Mass (currentLbm) ───────────
  let baseProteinRate = 2.0; // g/kg LBM
  switch (normalizedExperience) {
    case "0–1 YEARS": baseProteinRate = 1.8; break;
    case "1–2 YEARS": baseProteinRate = 2.0; break;
    case "2–3 YEARS": baseProteinRate = 2.1; break;
    case "3+ YEARS":  baseProteinRate = 2.2; break;
  }

  if (recommendedStrategy === "Cut" || recommendedStrategy === "Recomp") {
    baseProteinRate += 0.2; // Deficits require elevated protein to protect lean mass
  } else if (recommendedStrategy === "Lean Bulk") {
    baseProteinRate -= 0.1; // Energy surplus is protein-sparing
  }

  if (gender === "female") {
    baseProteinRate -= 0.1;
  }

  let proteinGrams = Math.round(currentLbm * baseProteinRate);
  // Hard engineering safety bounds (floor prevents undernutrition; ceiling prevents macro crowding)
  const maxProtein = Math.min(220, Math.round(safeWeight * 2.4));
  const minProtein = Math.min(maxProtein, Math.max(70, Math.round(currentLbm * 1.5)));
  proteinGrams = Math.max(minProtein, Math.min(proteinGrams, maxProtein));
  let pCalories = proteinGrams * 4;

  // ── FAT: Scaled proportionally by strategy off current bodyweight ────────────
  let fatPerKg = 0.80;
  if (recommendedStrategy === "Cut") fatPerKg = 0.70;
  else if (recommendedStrategy === "Recomp") fatPerKg = 0.75;
  else if (recommendedStrategy === "Lean Bulk") fatPerKg = 0.85;

  let lipidGrams = Math.round(safeWeight * fatPerKg);
  const maxFat = Math.round(safeWeight * 1.20);
  const minFat = Math.min(maxFat, Math.max(35, Math.round(safeWeight * 0.50)));
  lipidGrams = Math.max(minFat, Math.min(lipidGrams, maxFat));
  let lipidCalories = lipidGrams * 9;

  // ── CARBOHYDRATES: Sized as true energy remainder with a 20g (80 kcal) metabolic floor ─
  const MIN_CARB_GRAMS = 20;
  const minCarbCalories = MIN_CARB_GRAMS * 4;

  // Minimum feasible macro calories: protein + fat + 20g carbohydrate floor
  const minFeasibleMacroCalories = pCalories + lipidCalories + minCarbCalories;
  const isMacroFloorClamped = minFeasibleMacroCalories > targetCalories;

  if (isMacroFloorClamped) {
    targetCalories = minFeasibleMacroCalories;
  }

  let rawCarbCalories = Math.max(minCarbCalories, targetCalories - pCalories - lipidCalories);
  let carbohydrateGrams = Math.round(rawCarbCalories / 4);

  // ── MACRO RECONCILIATION & SAFETY BOUNDS [1200, 4500] ────────────────────────
  // Deterministic priority ladder:
  // 1. Protein: Priority 1 (bounded by minProtein and maxProtein).
  // 2. Fat: Priority 2 (bounded by minFat and maxFat).
  // 3. Carbohydrates: Priority 3 (bounded by MIN_CARB_GRAMS floor, absorbs remainder).
  // 4. Hard Safety Floor (1200 kcal) & Safety Ceiling (4500 kcal).
  //
  // Invariant guarantees:
  // - finalTargetCalories === (proteinGrams * 4) + (lipidGrams * 9) + (carbohydrateGrams * 4)
  // - Unconstrained finalTargetCalories matches targetCalories within ±2 kcal (integer rounding margin).
  // - carbohydrateGrams >= 20
  let totalMacroCalories = pCalories + lipidCalories + (carbohydrateGrams * 4);

  if (totalMacroCalories < 1200) {
    const deficitTo1200 = 1200 - (pCalories + lipidCalories);
    carbohydrateGrams = Math.max(MIN_CARB_GRAMS, Math.ceil(deficitTo1200 / 4));
  } else if (totalMacroCalories > 4500) {
    const maxCarbCalories = 4500 - pCalories - lipidCalories;
    if (maxCarbCalories >= minCarbCalories) {
      carbohydrateGrams = Math.floor(maxCarbCalories / 4);
    } else {
      // Fixed protein + fat leave less than MIN_CARB_GRAMS below 4500:
      carbohydrateGrams = MIN_CARB_GRAMS;
      const overage = (pCalories + lipidCalories + minCarbCalories) - 4500;
      const fatToTrim = Math.min(lipidGrams - minFat, Math.ceil(overage / 9));
      lipidGrams -= Math.max(0, fatToTrim);
      lipidCalories = lipidGrams * 9;

      // If still over 4500 kcal in extreme biometrics edge-cases, trim protein towards minProtein
      if (pCalories + lipidCalories + minCarbCalories > 4500) {
        const remainingOverage = (pCalories + lipidCalories + minCarbCalories) - 4500;
        const proteinToTrim = Math.min(proteinGrams - minProtein, Math.ceil(remainingOverage / 4));
        proteinGrams -= Math.max(0, proteinToTrim);
        pCalories = proteinGrams * 4;
      }
    }
  }

  // Exact Single-Source-of-Truth Caloric Identity: Target Calories === Sum of Macro Calories
  const finalTargetCalories = pCalories + lipidCalories + (carbohydrateGrams * 4);

  // Re-verify exact percentage values summing to ~100
  const realProteinPct = Math.round((pCalories / finalTargetCalories) * 100);
  const realLipidPct = Math.round((lipidCalories / finalTargetCalories) * 100);
  const realCarbPct = Math.round(((carbohydrateGrams * 4) / finalTargetCalories) * 100);

  // Determine ideal BF range dynamically based on style and gender
  let idealBodyFatRange: { min: number; max: number };
  if (gender === "female") {
    if (desiredPhysiqueStyle === "Shredded") idealBodyFatRange = { min: 14, max: 17 };
    else if (desiredPhysiqueStyle === "Lean aesthetic") idealBodyFatRange = { min: 17, max: 20 };
    else if (desiredPhysiqueStyle === "Athletic") idealBodyFatRange = { min: 19, max: 22 };
    else if (desiredPhysiqueStyle === "Muscular") idealBodyFatRange = { min: 21, max: 24 };
    else idealBodyFatRange = { min: 22, max: 26 }; // Balanced / default
  } else {
    // male / other
    if (desiredPhysiqueStyle === "Shredded") idealBodyFatRange = { min: 6, max: 9 };
    else if (desiredPhysiqueStyle === "Lean aesthetic") idealBodyFatRange = { min: 9, max: 12 };
    else if (desiredPhysiqueStyle === "Athletic") idealBodyFatRange = { min: 11, max: 14 };
    else if (desiredPhysiqueStyle === "Muscular") idealBodyFatRange = { min: 13, max: 16 };
    else idealBodyFatRange = { min: 14, max: 18 }; // Balanced / default
  }

  const effectiveTargetWeight = targetWeight !== undefined && !isNaN(targetWeight) && targetWeight > 0 ? targetWeight : safeWeight;
  const deltaWeight = Number((effectiveTargetWeight - safeWeight).toFixed(2));

  return {
    currentWeight: safeWeight,
    height: safeHeight,
    age: safeAge,
    gender,
    bodyFatPercentage: safeBodyFat,
    activityLevel: activityLevel as any,
    goal: goal as any,
    massTargetMode: (targetWeight !== undefined && !isNaN(targetWeight) && targetWeight > 0 ? 'custom' : 'suggested') as 'suggested' | 'custom',
    targetWeight: effectiveTargetWeight,
    targetTimeline,
    deltaWeight,
    timelineWeeks,
    bmi,
    bmiCategory,
    ffmi,
    ffmiCategory,
    adjustedFfmi,
    tdee,
    targetCalories: finalTargetCalories,
    rawTargetCalories,
    proteinRecommendation: proteinGrams,
    recommendedStrategy,
    idealBodyFatRange,
    macros: {
      protein: { grams: proteinGrams, calories: pCalories, percentage: realProteinPct },
      carbs: { grams: carbohydrateGrams, calories: carbohydrateGrams * 4, percentage: realCarbPct },
      fats: { grams: lipidGrams, calories: lipidCalories, percentage: realLipidPct },
    },
    isFloorClamped,
    isMacroFloorClamped,
  };
}

/**
 * Explicit 1-way physique calculation pipeline:
 *   Stage 1: computeCoreBiometricsAndTargets (inputs -> biometrics & macro targets)
 *   Stage 2: classifyPhysique & evaluateProtocolRisk (pure downstream consumers)
 *   Stage 3: assemble ActiveProtocol output
 *
 * Keeps bioCalculators -> {physiqueClassification, protocolRiskEngine} strictly acyclic.
 */
export function calculatePhysiqueCore(
  weight: number, // in kg
  height: number, // in cm
  age: number,
  gender: 'male' | 'female' | 'other',
  activityLevel: ActivityLevel | string = 3,
  bodyFat: number,
  goal: string,
  trainingExperience: string = "1–2 YEARS",
  desiredPhysiqueStyle: string = "Lean aesthetic",
  targetWeight?: number,
  targetTimeline: string = "12 Weeks"
): ActiveProtocol {
  const core = computeCoreBiometricsAndTargets(
    weight,
    height,
    age,
    gender,
    activityLevel,
    bodyFat,
    goal,
    trainingExperience,
    desiredPhysiqueStyle,
    targetWeight,
    targetTimeline
  );

  const classification = classifyPhysique(core.adjustedFfmi, core.bodyFatPercentage, core.gender);
  const protocolRisk = evaluateProtocolRisk({
    currentWeight: core.currentWeight,
    targetWeight,
    timelineWeeks: core.timelineWeeks,
    tdee: core.tdee,
    calculatedTargetCalories: core.targetCalories,
    rawTargetCalories: core.rawTargetCalories,
    isFloorClamped: core.isFloorClamped,
  });

  return {
    // Persisted User Inputs & Derived Pacing
    currentWeight: core.currentWeight,
    height: core.height,
    age: core.age,
    gender: core.gender,
    bodyFatPercentage: core.bodyFatPercentage,
    activityLevel: core.activityLevel,
    goal: core.goal,
    massTargetMode: core.massTargetMode,
    targetWeight: core.targetWeight,
    targetTimeline: core.targetTimeline,
    deltaWeight: core.deltaWeight,
    timelineWeeks: core.timelineWeeks,
    weeklyRateKg: protocolRisk.weeklyRateKg,
    weeklyRatePct: protocolRisk.weeklyRatePct,

    // Core Derived Biometrics
    bmi: core.bmi,
    bmiCategory: core.bmiCategory,
    ffmi: core.ffmi,
    ffmiCategory: core.ffmiCategory,
    adjustedFfmi: core.adjustedFfmi,
    classification,
    tdee: core.tdee,
    targetCalories: core.targetCalories,
    rawTargetCalories: core.rawTargetCalories,
    proteinRecommendation: core.proteinRecommendation,
    recommendedStrategy: core.recommendedStrategy,
    idealBodyFatRange: core.idealBodyFatRange,
    macros: core.macros,

    // Risk, Clamping & Recommendations
    protocolRisk,
    isFloorClamped: core.isFloorClamped,
    isMacroFloorClamped: core.isMacroFloorClamped,
    isCeilingClamped: protocolRisk.isCeilingClamped,
    protocolType: protocolRisk.protocolType,
    recommendedProtocol: protocolRisk.recommendedProtocol,
  };
}

/**
 * Canonical Active Protocol Runtime Resolver.
 * Single source of truth across all Vaelor features for active protocol derivation.
 */
export function resolveActiveProtocol(answers: OnboardingAnswers): ActiveProtocol {
  const mode: 'suggested' | 'custom' =
    answers.massTargetMode ?? (answers.targetWeight !== undefined && answers.targetWeight > 0 ? 'custom' : 'suggested');

  const suggested = calculateSuggestedTargetWeight(answers);
  const effectiveTargetWeight =
    mode === 'custom'
      ? (answers.targetWeight !== undefined && answers.targetWeight > 0 ? answers.targetWeight : suggested)
      : suggested;

  const currentWeight = answers.weight && answers.weight > 0 ? answers.weight : 70;
  const height = answers.height && answers.height > 0 ? answers.height : 170;
  const age = answers.age && answers.age > 0 ? answers.age : 25;
  const gender = answers.gender === "female" ? "female" : (answers.gender === "other" ? "other" : "male");
  const bodyFat = answers.bodyFatPercentage !== undefined && answers.bodyFatPercentage > 0 ? answers.bodyFatPercentage : 15;
  const activityLevel = answers.activityLevel != null ? answers.activityLevel : 3;
  const goal = answers.goal || "Recomp";
  const targetTimeline = answers.targetTimeline || "12 Weeks";

  const core = calculatePhysiqueCore(
    currentWeight,
    height,
    age,
    gender,
    activityLevel,
    bodyFat,
    goal,
    answers.trainingExperience,
    answers.desiredPhysiqueStyle,
    effectiveTargetWeight,
    targetTimeline
  );

  return {
    ...core,
    currentWeight,
    height,
    age,
    gender,
    bodyFatPercentage: bodyFat,
    activityLevel,
    goal,
    massTargetMode: mode,
    targetWeight: effectiveTargetWeight,
    targetTimeline,
  };
}

/**
 * Backward-compatible wrapper around resolveActiveProtocol.
 * Returns the complete ActiveProtocol object.
 */
export function runPhysiqueCore(answers: OnboardingAnswers): ActiveProtocol {
  return resolveActiveProtocol(answers);
}

export function generatePhysiqueReportFallback(answers: OnboardingAnswers, biomechanics: ActiveProtocol) {
  const safeAnswers = answers || ({} as OnboardingAnswers);
  const activeStrategy = biomechanics?.recommendedStrategy || "Recomp";
  const experience = safeAnswers.trainingExperience || "1–2 Years";
  
  let frustration = "Plateau";
  if (safeAnswers.biggestFrustrations && Array.isArray(safeAnswers.biggestFrustrations) && safeAnswers.biggestFrustrations.length > 0) {
    frustration = safeAnswers.biggestFrustrations.join(" and ");
  } else if (safeAnswers.biggestFrustrations && typeof safeAnswers.biggestFrustrations === "string") {
    frustration = safeAnswers.biggestFrustrations;
  } else if ((safeAnswers as any).biggestFrustration && typeof (safeAnswers as any).biggestFrustration === "string") {
    frustration = (safeAnswers as any).biggestFrustration;
  } else if ((safeAnswers as any).biggestFrustration && Array.isArray((safeAnswers as any).biggestFrustration) && (safeAnswers as any).biggestFrustration.length > 0) {
    frustration = (safeAnswers as any).biggestFrustration.join(" and ");
  }

  const weight = safeAnswers.weight || safeAnswers.targetWeight || 70;
  const height = safeAnswers.height || 170;
  const bf = safeAnswers.bodyFatPercentage || 15;
  const style = safeAnswers.desiredPhysiqueStyle || "Lean aesthetic";
  const timeline = safeAnswers.targetTimeline || "12 Weeks";

  let exec: string;
  if (activeStrategy === 'Cut') {
    exec = `We are establishing a sustainable fat loss strategy targeting a ${style.toLowerCase()} physique over a ${timeline} timeline. At ${weight} kg and ~${bf}% body fat, Vaelor recommends a conservative caloric deficit focused on maintaining energy.`;
  } else if (activeStrategy === 'Lean Bulk') {
    exec = `We are deploying a controlled approach designed specifically for building a ${style.toLowerCase()} physique over a ${timeline} timeline. Given your ${experience.toLowerCase()} experience level, our plan uses a slight caloric surplus to prioritize steady growth without excessive fat gain.`;
  } else if (activeStrategy === 'Athletic Performance' || activeStrategy === 'Maintain') {
    exec = `We are establishing an athletic performance protocol focused on sustaining high training output and strength over a ${timeline} timeline. At ${weight} kg and ~${bf}% body fat, Vaelor recommends an isocaloric nutrition plan prioritizing consistent recovery and functional progression.`;
  } else {
    exec = `We are setting up a recomposition protocol to help you lose fat and build muscle simultaneously, aiming for a ${style.toLowerCase()} physique over a ${timeline} timeline. This strategy uses a precise calorie target and high protein to fuel your body effectively.`;
  }

  let biology = `To address your primary obstacle of a '${frustration.toLowerCase()}', we've adjusted your targets. For someone with an ${experience.toLowerCase()} background, plateaus often mean we need to fine-tune intake. Optimizing your protein intake around ${biomechanics?.proteinRecommendation || Math.round(weight * 2.0)}g and progressing your workouts will help break through.`;

  let ffmiEval = `Your Fat Free Mass Index (FFMI) of ${biomechanics?.ffmi?.toFixed(1) || '20.0'} places you in the '${biomechanics?.ffmiCategory || 'Advanced'}' category. For your height of ${height} cm and ${experience.toLowerCase()} experience, you still have great potential for natural muscle development. We'll aim for sustainable, lean mass building.`;

  let recs = [
    "Focus on Progressive Overload by gradually increasing weight or reps over time, aiming for an optimal stimulus within a 6-12 rep range on your major lifts.",
    `Consume roughly ${Math.round((biomechanics?.proteinRecommendation || weight * 2) / 4)}g of high-quality protein evenly across 4-hour intervals to continuously signal your body to repair and build muscle.`,
    "Protect your energy levels and recovery by ensuring at least a 48-hour recovery window between intense sessions for the same muscle groups."
  ];

  if (activeStrategy === 'Cut') {
    recs = [
      "Keep your metabolism active and hunger controlled by prioritizing whole foods and aiming for 25-35 grams of daily fiber.",
      "Include light, steady cardiovascular activity (like brisk walking or light cycling) to burn fat effectively without interfering with muscle recovery.",
      "Continue lifting sufficiently heavy weights—even in a calorie deficit—to signal your body to retain premium muscle mass."
    ];
  }

  // Dynamic timeline-dependent strategic recommendations
  const timelineWeeks = parseTimelineWeeks(timeline);
  if (timelineWeeks <= 4) {
    recs.push("Execute an accelerated sprint protocol: with an intensive 4-week timeline, strict daily adherence to macros and recovery is paramount.");
  } else if (timelineWeeks <= 8) {
    recs.push("Deploy a highly focused recovery protocol: with a short 8-week timeline, strict adherence to sleep and recovery is critical to prevent fatigue.");
  } else if (timelineWeeks <= 12) {
    recs.push("Establish a steady progression cadence: a standard 12-week timeline rewards consistent training progression and structured recovery.");
  } else if (timelineWeeks <= 16) {
    recs.push("Maintain long-term consistency: a 16-week timeline allows for periodized adjustments to prevent metabolic adaptation.");
  } else if (timelineWeeks <= 24) {
    recs.push("Structure periodic recovery blocks: your 6-month extended timeline benefits from scheduled recovery weeks to sustain momentum.");
  } else if (timelineWeeks >= 52) {
    recs.push("Pace your physiological adaptations: your 1-year timeline allows for distinct phases of muscle building, recomposition, and diet breaks.");
  } else {
    recs.push(`Optimize your timeline strategy: executing this plan over a dedicated ${timeline} window requires consistent adherence and periodic progress checks.`);
  }

  let timeframe = `${timeline} of highly consistent execution`;
  let weeklyRate = "0.5% - 0.75% of total body weight change per week";

  if (activeStrategy === 'Lean Bulk') {
    timeframe = `${timeline} of continuous, progressive training`;
    weeklyRate = "0.2% - 0.3% of total body weight increase per month";
  } else if (activeStrategy === 'Recomp') {
    timeframe = `${timeline} of dedicated body recomposition`;
    weeklyRate = "Net weight maintenance (+/- 0.1 kg per week)";
  }

  return {
    executiveSummary: exec,
    biologicalContext: biology,
    scienceBasedRecommendations: recs,
    ffmiEvaluation: ffmiEval,
    estimatedTimeframe: timeframe,
    weeklyFatLossOrTargetGain: weeklyRate
  };
}

/**
 * Computes a suggested target weight based strictly on user biometrics, goal,
 * training experience, and timeline, without modifying canonical physiological outputs.
 *
 * - Fat Loss: Target mass based on goal-specific body fat (12% male, 20% female)
 *   assuming LBM preservation, bounded by optimal max loss rate (0.75% of body mass per week)
 *   and the 1,200 kcal/day safety floor capacity. Rounded upward to ensure rate <= 0.75%.
 * - Muscle Gain: Target mass bounded by optimal hypertrophy pacing (<= 0.25% of body mass per week).
 *   Rounded downward to ensure rate <= 0.25%.
 * - Recomp / Athletic Performance: Target mass equals current weight.
 *
 * Invariant guarantee: evaluateProtocolRisk(calculateSuggestedTargetWeight(profile)) === 'optimal'.
 */
export function calculateSuggestedTargetWeight(answers: Partial<OnboardingAnswers>): number {
  const weight = answers.weight && answers.weight > 0 ? answers.weight : 70;
  const safeHeight = answers.height && answers.height > 0 ? answers.height : 175;
  const safeAge = answers.age && answers.age > 0 ? answers.age : 25;
  const gender = answers.gender === "female" ? "female" : "male";
  const hasBodyFatInput = answers.bodyFatPercentage !== undefined && answers.bodyFatPercentage > 0;
  const bf = hasBodyFatInput
    ? answers.bodyFatPercentage!
    : (gender === "female" ? 22 : 15);
  const lbm = weight * (1 - bf / 100);
  const goal = answers.goal;
  const weeks = parseTimelineWeeks(answers.targetTimeline);

  if (goal === "Fat Loss") {
    const targetBf = gender === "female" ? 0.20 : 0.12;
    if (bf <= targetBf * 100) return weight;
    const idealWeight = lbm / (1 - targetBf);

    // 1. Optimal pacing constraint (<= 0.75% BW/week for fat loss)
    const maxOptimalLoss = 0.0075 * weight * weeks;
    const minWeightPacing = weight - maxOptimalLoss;

    // 2. Caloric floor constraint (1,200 kcal/day floor capacity)
    let bmr: number;
    if (hasBodyFatInput) {
      bmr = 370 + (21.6 * lbm);
    } else {
      bmr = (10 * weight) + (6.25 * safeHeight) - (5 * safeAge) + (gender === "male" ? 5 : -161);
    }
    const activityMultiplier = resolveActivityMultiplier(answers.activityLevel);
    const tdee = Math.round(bmr * activityMultiplier);
    const maxDailyDeficit = Math.max(0, tdee - 1200);
    const maxFloorLoss = ((maxDailyDeficit * 7) / 7700) * weeks;
    const minWeightFloor = weight - maxFloorLoss;

    // 3. Combined bounding & safe upward rounding (ceil ensures rate <= 0.75% and intake >= 1200)
    const minFeasibleWeight = Math.max(minWeightPacing, minWeightFloor);
    const rawSuggested = Math.max(minFeasibleWeight, idealWeight);
    return Number((Math.ceil(Number((rawSuggested - 1e-9).toFixed(6)) * 10) / 10).toFixed(1));
  }

  if (goal === "Muscle Gain") {
    const exp = answers.trainingExperience ? answers.trainingExperience.toUpperCase().trim() : "0–1 YEARS";
    let monthlyRate = 0.8;
    if (exp === "1–2 YEARS") monthlyRate = 0.5;
    else if (exp === "2–3 YEARS" || exp === "3+ YEARS") monthlyRate = 0.25;
    const weeklyRate = monthlyRate / 4;

    // Bound pacing at <= 0.25% BW/week for optimal hypertrophy
    const maxOptimalGain = 0.0025 * weight * weeks;
    const rawGain = Math.min(weeklyRate * weeks, maxOptimalGain);
    const suggested = weight + rawGain;
    const rounded = Math.round(suggested * 10) / 10;
    const rateWithRounding = (rounded - weight) / (weeks * weight);
    const finalWeight = rateWithRounding > 0.0025 + 1e-6 ? Math.floor(suggested * 10) / 10 : rounded;
    return Number(finalWeight.toFixed(1));
  }

  // Recomp, Athletic Performance, or default
  return weight;
}

export interface NavyBodyFatInput {
  gender: 'male' | 'female' | 'other';
  waistInches: number;
  neckInches: number;
  heightInches: number;
  hipInches?: number;
}

export interface NavyBodyFatResult {
  isValid: boolean;
  bodyFatPercentage: number | null;
  errorReason?: 'INVALID_MEASUREMENTS' | 'WAIST_LESS_THAN_OR_EQUAL_NECK' | 'FEMALE_CIRCUMFERENCE_INVALID';
}

export function calculateNavyBodyFat(input: NavyBodyFatInput): NavyBodyFatResult {
  const { gender, waistInches, neckInches, heightInches, hipInches } = input;

  if (
    !Number.isFinite(waistInches) || waistInches <= 0 ||
    !Number.isFinite(neckInches) || neckInches <= 0 ||
    !Number.isFinite(heightInches) || heightInches <= 0
  ) {
    return { isValid: false, bodyFatPercentage: null, errorReason: 'INVALID_MEASUREMENTS' };
  }

  if (gender === 'female') {
    if (!Number.isFinite(hipInches) || (hipInches ?? 0) <= 0) {
      return { isValid: false, bodyFatPercentage: null, errorReason: 'INVALID_MEASUREMENTS' };
    }
    const circumDiff = waistInches + (hipInches ?? 0) - neckInches;
    if (circumDiff <= 0) {
      return { isValid: false, bodyFatPercentage: null, errorReason: 'FEMALE_CIRCUMFERENCE_INVALID' };
    }
    const bfpVal = 495 / (1.29579 - 0.35004 * Math.log10(circumDiff) + 0.22100 * Math.log10(heightInches)) - 450;
    const finalBFP = Math.max(12, Math.min(55, Math.round(bfpVal)));
    return { isValid: true, bodyFatPercentage: finalBFP };
  } else {
    // male or other
    const circumDiff = waistInches - neckInches;
    if (circumDiff <= 0) {
      return { isValid: false, bodyFatPercentage: null, errorReason: 'WAIST_LESS_THAN_OR_EQUAL_NECK' };
    }
    const bfpVal = 495 / (1.0324 - 0.19077 * Math.log10(circumDiff) + 0.15456 * Math.log10(heightInches)) - 450;
    const finalBFP = Math.max(5, Math.min(50, Math.round(bfpVal)));
    return { isValid: true, bodyFatPercentage: finalBFP };
  }
}
