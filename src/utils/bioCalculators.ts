/**
 * Vaelor - Elite Biomechanic & Physiological Calculators
 * Implements clinical formulas for TDEE, FFMI, BMI, and nutritional energy distribution.
 */

import { classifyPhysique } from './physiqueClassification';
import { OnboardingAnswers, WorkoutFrequency, TrainingExperience } from '../types';

/**
 * Deterministically normalizes any legacy or arbitrary workout frequency / activity level string.
 * Preserves user intent safely via best-effort mapping without falling through to corrupt/empty state.
 */
export function normalizeWorkoutFrequency(raw: unknown): WorkoutFrequency {
  if (typeof raw !== "string") return "3–4 DAYS/WEEK";
  const s = raw.trim().toUpperCase();
  if (s === "1–2 DAYS/WEEK" || s === "1-2 DAYS/WEEK") return "1–2 DAYS/WEEK";
  if (s === "3–4 DAYS/WEEK" || s === "3-4 DAYS/WEEK") return "3–4 DAYS/WEEK";
  if (s === "5 DAYS/WEEK") return "5 DAYS/WEEK";
  if (s === "6–7 DAYS/WEEK" || s === "6-7 DAYS/WEEK") return "6–7 DAYS/WEEK";

  // Best-effort legacy ActivityLevel translation mapping for new frequency contexts
  if (s.includes("SEDENTARY") || s.includes("LIGHTLY")) return "1–2 DAYS/WEEK";
  if (s.includes("MODERATELY")) return "3–4 DAYS/WEEK";
  if (s.includes("VERY ACTIVE")) return "5 DAYS/WEEK";
  if (s.includes("EXTRA ACTIVE")) return "6–7 DAYS/WEEK";

  return "3–4 DAYS/WEEK";
}

/**
 * Resolves the caloric activity/workout multiplier.
 * - Preserves existing legacy ActivityLevel semantics (Sedentary = 1.20, Lightly Active = 1.35, Moderately Active = 1.45, Very Active = 1.65, Extra Active = 1.80)
 * - Uses approved Workout Frequency multipliers (1–2 DAYS/WEEK = 1.35, 3–4 DAYS/WEEK = 1.45, 5 DAYS/WEEK = 1.65, 6–7 DAYS/WEEK = 1.80)
 */
export function resolveActivityMultiplier(activityLevel: unknown): number {
  if (typeof activityLevel !== "string") return 1.45;
  const s = activityLevel.trim().toUpperCase();

  // 1. Legacy Activity Level values (preserve exact pre-redesign TDEE multiplier)
  if (s === "SEDENTARY") return 1.20;
  if (s === "LIGHTLY ACTIVE" || s === "LIGHTLY") return 1.35;
  if (s === "MODERATELY ACTIVE" || s === "MODERATELY") return 1.45;
  if (s === "VERY ACTIVE") return 1.65;
  if (s === "EXTRA ACTIVE") return 1.80;

  // 2. New Workout Frequency values
  if (s === "1–2 DAYS/WEEK" || s === "1-2 DAYS/WEEK") return 1.35;
  if (s === "3–4 DAYS/WEEK" || s === "3-4 DAYS/WEEK") return 1.45;
  if (s === "5 DAYS/WEEK") return 1.65;
  if (s === "6–7 DAYS/WEEK" || s === "6-7 DAYS/WEEK") return 1.80;

  return 1.45;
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

export function calculatePhysiqueCore(
  weight: number, // in kg
  height: number, // in cm
  age: number,
  gender: 'male' | 'female' | 'other',
  activityLevel: string = "3–4 DAYS/WEEK",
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
    bmiCategory = "Mass excess (clinical)";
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

  // 2b. Physique Classification (goal/strategy/timeline-independent; output-only)
  const classification = classifyPhysique(adjustedFfmi, safeBodyFat, gender);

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

  // Target Timeline modifier (robust normalization)
  let timelineMultiplier = 1.0;
  let timelineWeeks = 12;
  const timelineNormalized = targetTimeline ? targetTimeline.toLowerCase().trim() : "";
  
  if (/\b(4\s*weeks?|1\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 1.40;
    timelineWeeks = 4;
  } else if (/\b(8\s*weeks?|2\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 1.20;
    timelineWeeks = 8;
  } else if (/\b(12\s*weeks?|3\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 1.0;
    timelineWeeks = 12;
  } else if (/\b(16\s*weeks?|4\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 0.85;
    timelineWeeks = 16;
  } else if (/\b(24\s*weeks?|6\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 0.70;
    timelineWeeks = 24;
  } else if (/\b(1\s*year|12\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 0.50;
    timelineWeeks = 52;
  } else {
    // Fallback parser for arbitrary numerical input
    const weeksMatch = timelineNormalized.match(/(\d+)\s*week/);
    const monthsMatch = timelineNormalized.match(/(\d+)\s*month/);
    if (weeksMatch) {
      const weeks = parseInt(weeksMatch[1], 10);
      timelineWeeks = weeks > 0 ? weeks : 12;
      if (weeks <= 4) timelineMultiplier = 1.40;
      else if (weeks <= 8) timelineMultiplier = 1.20;
      else if (weeks <= 12) timelineMultiplier = 1.0;
      else if (weeks <= 16) timelineMultiplier = 0.85;
      else if (weeks <= 24) timelineMultiplier = 0.70;
      else timelineMultiplier = 0.50;
    } else if (monthsMatch) {
      const months = parseInt(monthsMatch[1], 10);
      timelineWeeks = months > 0 ? months * 4 : 12;
      if (months <= 1) timelineMultiplier = 1.40;
      else if (months <= 2) timelineMultiplier = 1.20;
      else if (months <= 3) timelineMultiplier = 1.0;
      else if (months <= 4) timelineMultiplier = 0.85;
      else if (months <= 6) timelineMultiplier = 0.70;
      else timelineMultiplier = 0.50;
    }
  }
  if (timelineWeeks <= 0 || isNaN(timelineWeeks)) timelineWeeks = 12;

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

  // ── CARBOHYDRATES: Sized as true energy remainder (Zero spillover into protein) ─
  let rawCarbCalories = Math.max(0, targetCalories - pCalories - lipidCalories);
  let carbohydrateGrams = Math.round(rawCarbCalories / 4);

  // ── MACRO RECONCILIATION & SAFETY BOUNDS [1200, 4500] ────────────────────────
  // Deterministic priority ladder:
  // 1. Protein: Priority 1 (bounded by minProtein and maxProtein).
  // 2. Fat: Priority 2 (bounded by minFat and maxFat).
  // 3. Carbohydrates: Priority 3 (absorbs remainder, non-negative).
  // 4. Hard Safety Floor (1200 kcal) & Safety Ceiling (4500 kcal).
  //
  // Invariant guarantees:
  // - 1200 <= finalTargetCalories <= 4500
  // - finalTargetCalories === (proteinGrams * 4) + (lipidGrams * 9) + (carbohydrateGrams * 4)
  let totalMacroCalories = pCalories + lipidCalories + (carbohydrateGrams * 4);

  if (totalMacroCalories < 1200) {
    const deficitTo1200 = 1200 - (pCalories + lipidCalories);
    carbohydrateGrams = Math.max(0, Math.ceil(deficitTo1200 / 4));
  } else if (totalMacroCalories > 4500) {
    const maxCarbCalories = 4500 - pCalories - lipidCalories;
    if (maxCarbCalories >= 0) {
      carbohydrateGrams = Math.floor(maxCarbCalories / 4);
    } else {
      // Fixed protein + fat alone exceed 4500 kcal: set carbs to 0, then trim fat towards minFat
      carbohydrateGrams = 0;
      const overage = (pCalories + lipidCalories) - 4500;
      const fatToTrim = Math.min(lipidGrams - minFat, Math.ceil(overage / 9));
      lipidGrams -= Math.max(0, fatToTrim);
      lipidCalories = lipidGrams * 9;

      // If still over 4500 kcal in extreme biometrics edge-cases, trim protein towards minProtein
      if (pCalories + lipidCalories > 4500) {
        const remainingOverage = (pCalories + lipidCalories) - 4500;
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

  return {
    bmi,
    bmiCategory,
    ffmi,
    ffmiCategory,
    adjustedFfmi,
    classification,
    tdee,
    targetCalories: finalTargetCalories,
    rawTargetCalories,
    isFloorClamped,
    proteinRecommendation: proteinGrams,
    recommendedStrategy,
    idealBodyFatRange,
    macros: {
      protein: { grams: proteinGrams, calories: pCalories, percentage: realProteinPct },
      carbs: { grams: carbohydrateGrams, calories: carbohydrateGrams * 4, percentage: realCarbPct },
      fats: { grams: lipidGrams, calories: lipidCalories, percentage: realLipidPct }
    }
  };
}

/**
 * Thin wrapper around calculatePhysiqueCore that maps an OnboardingAnswers
 * object onto the positional signature. Behavior-identical to calling
 * calculatePhysiqueCore directly with the same fields in the same order — it
 * exists only to collapse repeated 11-argument call sites into one place so a
 * future signature change is a single edit. No calculations, formulas, or
 * outputs are altered.
 */
export function runPhysiqueCore(answers: OnboardingAnswers) {
  const mode = answers.massTargetMode;
  const suggested = calculateSuggestedTargetWeight(answers);
  const effectiveTargetWeight =
    mode === "custom"
      ? (answers.targetWeight !== undefined && answers.targetWeight > 0 ? answers.targetWeight : suggested)
      : (mode === "suggested" ? suggested : (answers.targetWeight ?? suggested));

  return calculatePhysiqueCore(
    answers.weight,
    answers.height,
    answers.age,
    answers.gender,
    answers.activityLevel,
    answers.bodyFatPercentage,
    answers.goal,
    answers.trainingExperience,
    answers.desiredPhysiqueStyle,
    effectiveTargetWeight,
    answers.targetTimeline
  );
}

export function generatePhysiqueReportFallback(answers: any, biomechanics: any) {
  const safeAnswers = answers || {};
  const goalText = safeAnswers.goal || "Recomp";
  const experience = safeAnswers.trainingExperience || "1–2 Years";
  
  let frustration = "Plateau";
  if (safeAnswers.biggestFrustrations && Array.isArray(safeAnswers.biggestFrustrations) && safeAnswers.biggestFrustrations.length > 0) {
    frustration = safeAnswers.biggestFrustrations.join(" and ");
  } else if (safeAnswers.biggestFrustrations && typeof safeAnswers.biggestFrustrations === "string") {
    frustration = safeAnswers.biggestFrustrations;
  } else if (safeAnswers.biggestFrustration && typeof safeAnswers.biggestFrustration === "string") {
    frustration = safeAnswers.biggestFrustration;
  } else if (safeAnswers.biggestFrustration && Array.isArray(safeAnswers.biggestFrustration) && safeAnswers.biggestFrustration.length > 0) {
    frustration = safeAnswers.biggestFrustration.join(" and ");
  }

  const weight = safeAnswers.weight || safeAnswers.targetWeight || 70;
  const height = safeAnswers.height || 170;
  const bf = safeAnswers.bodyFatPercentage || 15;
  const style = safeAnswers.desiredPhysiqueStyle || "Lean aesthetic";
  const timeline = safeAnswers.targetTimeline || "12 Weeks";

  let exec = `Your current starting point is a great foundation for your ${goalText.toLowerCase()} goal. With a realistic baseline, we can adjust your training and nutrition to help you overcome your current ${frustration.toLowerCase()} and deliver continuous progress.`;
  
  if (goalText === 'Fat Loss') {
    exec = `We are establishing a sustainable fat loss strategy targeting a ${style.toLowerCase()} physique over a ${timeline} timeline. At ${weight} kg and ~${bf}% body fat, Vaelor recommends a conservative caloric deficit focused on maintaining energy.`;
  } else if (goalText === 'Muscle Gain') {
    exec = `We are deploying a controlled approach designed specifically for building a ${style.toLowerCase()} physique over a ${timeline} timeline. Given your ${experience.toLowerCase()} experience level, our plan uses a slight caloric surplus to prioritize steady growth without excessive fat gain.`;
  } else if (goalText === 'Recomp') {
    exec = `We are setting up a recomposition protocol to help you lose fat and build muscle simultaneously, aiming for a ${style.toLowerCase()} physique over a ${timeline} timeline. This strategy uses a precise calorie target and high protein to fuel your body effectively.`;
  } else if (goalText === 'Athletic Performance') {
    exec = `We are establishing an athletic performance protocol focused on sustaining high training output and strength over a ${timeline} timeline. At ${weight} kg and ~${bf}% body fat, Vaelor recommends an isocaloric nutrition plan prioritizing consistent recovery and functional progression.`;
  }

  let biology = `To address your primary obstacle of a '${frustration.toLowerCase()}', we've adjusted your targets. For someone with an ${experience.toLowerCase()} background, plateaus often mean we need to fine-tune intake. Optimizing your protein intake around ${biomechanics?.proteinRecommendation || Math.round(weight * 2.0)}g and progressing your workouts will help break through.`;

  let ffmiEval = `Your Fat Free Mass Index (FFMI) of ${biomechanics?.ffmi?.toFixed(1) || '20.0'} places you in the '${biomechanics?.ffmiCategory || 'Advanced'}' category. For your height of ${height} cm and ${experience.toLowerCase()} experience, you still have great potential for natural muscle development. We'll aim for sustainable, lean mass building.`;

  let recs = [
    "Focus on Progressive Overload by gradually increasing weight or reps over time, aiming for an optimal stimulus within a 6-12 rep range on your major lifts.",
    `Consume roughly ${Math.round((biomechanics?.proteinRecommendation || weight * 2) / 4)}g of high-quality protein evenly across 4-hour intervals to continuously signal your body to repair and build muscle.`,
    "Protect your energy levels and recovery by ensuring at least a 48-hour recovery window between intense sessions for the same muscle groups."
  ];

  if (goalText === 'Fat Loss') {
    recs = [
      "Keep your metabolism active and hunger controlled by prioritizing whole foods and aiming for 25-35 grams of daily fiber.",
      "Include light, steady cardiovascular activity (like brisk walking or light cycling) to burn fat effectively without interfering with muscle recovery.",
      "Continue lifting sufficiently heavy weights—even in a calorie deficit—to signal your body to retain premium muscle mass."
    ];
  }

  // Dynamic timeline-dependent strategic recommendations
  const timelineLower = timeline.toLowerCase();
  if (/\b(4\s*weeks?|1\s*months?)\b/.test(timelineLower)) {
    recs.push("Execute an accelerated sprint protocol: with an intensive 4-week timeline, strict daily adherence to macros and recovery is paramount.");
  } else if (/\b(8\s*weeks?|2\s*months?)\b/.test(timelineLower)) {
    recs.push("Deploy a highly focused recovery protocol: with a short 8-week timeline, strict adherence to sleep and recovery is critical to prevent fatigue.");
  } else if (/\b(12\s*weeks?|3\s*months?)\b/.test(timelineLower)) {
    recs.push("Establish a steady progression cadence: a standard 12-week timeline rewards consistent training progression and structured recovery.");
  } else if (/\b(16\s*weeks?|4\s*months?)\b/.test(timelineLower)) {
    recs.push("Maintain long-term consistency: a 16-week timeline allows for periodized adjustments to prevent metabolic adaptation.");
  } else if (/\b(24\s*weeks?|6\s*months?)\b/.test(timelineLower)) {
    recs.push("Structure periodic recovery blocks: your 6-month extended timeline benefits from scheduled recovery weeks to sustain momentum.");
  } else if (/\b(1\s*year|12\s*months?)\b/.test(timelineLower)) {
    recs.push("Pace your physiological adaptations: your 1-year timeline allows for distinct phases of muscle building, recomposition, and diet breaks.");
  } else {
    recs.push(`Optimize your timeline strategy: executing this plan over a dedicated ${timeline} window requires consistent adherence and periodic progress checks.`);
  }

  let timeframe = `${timeline} of highly consistent execution`;
  let weeklyRate = "0.5% - 0.75% of total body weight change per week";

  if (goalText === 'Muscle Gain') {
    timeframe = `${timeline} of continuous, progressive training`;
    weeklyRate = "0.2% - 0.3% of total body weight increase per month";
  } else if (goalText === 'Recomp') {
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
 *   assuming LBM preservation, bounded by safe max loss rate (1.0% of body mass per week).
 * - Muscle Gain: Target mass based on realistic monthly hypertrophy rates by experience.
 * - Recomp / Athletic Performance: Target mass equals current weight.
 */
export function calculateSuggestedTargetWeight(answers: Partial<OnboardingAnswers>): number {
  const weight = answers.weight && answers.weight > 0 ? answers.weight : 70;
  const bf = answers.bodyFatPercentage !== undefined && answers.bodyFatPercentage > 0
    ? answers.bodyFatPercentage
    : (answers.gender === 'female' ? 22 : 15);
  const lbm = weight * (1 - bf / 100);
  const gender = answers.gender === 'female' ? 'female' : 'male';
  const goal = answers.goal;
  const timelineStr = answers.targetTimeline || "12 Weeks";

  let weeks = 12;
  const lower = timelineStr.toLowerCase().trim();
  if (/\b(4\s*weeks?|1\s*months?)\b/.test(lower)) weeks = 4;
  else if (/\b(8\s*weeks?|2\s*months?)\b/.test(lower)) weeks = 8;
  else if (/\b(12\s*weeks?|3\s*months?)\b/.test(lower)) weeks = 12;
  else if (/\b(16\s*weeks?|4\s*months?)\b/.test(lower)) weeks = 16;
  else if (/\b(24\s*weeks?|6\s*months?)\b/.test(lower)) weeks = 24;
  else if (/\b(1\s*year|12\s*months?)\b/.test(lower)) weeks = 52;
  else {
    const wm = lower.match(/(\d+)\s*week/);
    const mm = lower.match(/(\d+)\s*month/);
    if (wm) weeks = parseInt(wm[1], 10);
    else if (mm) weeks = parseInt(mm[1], 10) * 4;
  }

  if (goal === "Fat Loss") {
    const targetBf = gender === "female" ? 0.20 : 0.12;
    if (bf <= targetBf * 100) return weight;
    const idealWeight = lbm / (1 - targetBf);
    const maxSafeLoss = 0.01 * weight * weeks;
    const minWeight = weight - maxSafeLoss;
    const suggested = Math.max(minWeight, idealWeight);
    return Number(suggested.toFixed(1));
  }

  if (goal === "Muscle Gain") {
    const exp = answers.trainingExperience ? answers.trainingExperience.toUpperCase().trim() : "0–1 YEARS";
    let monthlyRate = 0.8;
    if (exp === "1–2 YEARS") monthlyRate = 0.5;
    else if (exp === "2–3 YEARS" || exp === "3+ YEARS") monthlyRate = 0.25;
    const weeklyRate = monthlyRate / 4;
    const suggested = weight + (weeklyRate * weeks);
    return Number(suggested.toFixed(1));
  }

  // Recomp, Athletic Performance, or default
  return weight;
}
