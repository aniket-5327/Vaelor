/**
 * Vaelor - Elite Biomechanic & Physiological Calculators
 * Implements clinical formulas for TDEE, FFMI, BMI, and nutritional energy distribution.
 */

import { classifyPhysique } from './physiqueClassification';
import { OnboardingAnswers } from '../types';

export function calculatePhysiqueCore(
  weight: number, // in kg
  height: number, // in cm
  age: number,
  gender: 'male' | 'female' | 'other',
  activityLevel: string,
  bodyFat: number,
  goal: string,
  trainingExperience: string = "1–2 Years",
  desiredPhysiqueStyle: string = "Lean aesthetic",
  targetWeight?: number,
  targetTimeline: string = "12 Weeks"
) {
  // Defensive clamping and fallbacks to prevent division-by-zero, NaN, or Infinity
  const safeWeight = Math.max(30, Math.min(300, isNaN(weight) || weight <= 0 ? 70 : weight));
  const safeHeight = Math.max(100, Math.min(250, isNaN(height) || height <= 0 ? 170 : height));
  const safeAge = Math.max(13, Math.min(100, isNaN(age) || age <= 0 ? 25 : age));
  const safeBodyFat = Math.max(2, Math.min(60, isNaN(bodyFat) || bodyFat < 0 ? 15 : bodyFat));
  // Whether the caller actually supplied a body-fat measurement. safeBodyFat is floored
  // at 2, so it can never itself signal "unknown" — track it from the raw input so the
  // BMR fallback (Mifflin-St Jeor, which needs no body fat) is actually reachable.
  const hasBodyFatInput = !isNaN(bodyFat) && bodyFat > 0;

  const safeTargetWeight = targetWeight !== undefined && targetWeight !== null
    ? Math.max(30, Math.min(300, isNaN(targetWeight) || targetWeight <= 0 ? safeWeight : targetWeight))
    : undefined;

  const effectiveWeight = safeTargetWeight || safeWeight;
  // 1. BMI Calculation
  const heightM = safeHeight / 100;
  const bmi = safeWeight / (heightM * heightM);
  let bmiCategory = "Unknown";
  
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
  // Current Lean Body Mass (based on current actual weight) and Target Lean Body Mass (based on effective weight)
  const currentLbm = safeWeight * (1 - safeBodyFat / 100);
  const lbm = effectiveWeight * (1 - safeBodyFat / 100);
  const ffmi = currentLbm / (heightM * heightM);
  
  // Normalized FFMI adjusts for heights differing from 1.8m
  const adjustedFfmi = ffmi + 6.1 * (1.8 - heightM);

  let ffmiCategory = "Beginner";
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
  let bmr = 0;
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
  let activityMultiplier = 1.2;
  switch (activityLevel) {
    case "Sedentary":
      activityMultiplier = 1.2;
      break;
    case "Lightly Active":
      activityMultiplier = 1.35;
      break;
    case "Moderately Active":
      activityMultiplier = 1.45;
      break;
    case "Very Active":
      activityMultiplier = 1.65;
      break;
    case "Extra Active":
      activityMultiplier = 1.8;
      break;
    default:
      activityMultiplier = 1.35;
      break;
  }

  const tdee = Math.round(bmr * activityMultiplier);

  // 5. Strategy adjustments
  let recommendedStrategy: 'Cut' | 'Lean Bulk' | 'Recomp' | 'Maintain' = 'Recomp';
  let targetCalories = tdee;

  // Potential for muscle gain reduces as training experience increases
  let maxSurplusFactor = 0.08;
  let maxSurplusCals = 300;

  if (trainingExperience === "0–1 Years") {
    maxSurplusFactor = 0.12;
    maxSurplusCals = 450;
  } else if (trainingExperience === "1–2 Years") {
    maxSurplusFactor = 0.08;
    maxSurplusCals = 300;
  } else if (trainingExperience === "2–4 Years") {
    maxSurplusFactor = 0.05;
    maxSurplusCals = 200;
  } else if (trainingExperience === "4+ Years") {
    maxSurplusFactor = 0.03;
    maxSurplusCals = 100;
  }

  // Deficit aggressive level scales with training experience and body fat
  let deficitFactor = 0.85; // baseline 15% deficit
  if (trainingExperience === "0–1 Years") deficitFactor = 0.80;
  else if (trainingExperience === "1–2 Years") deficitFactor = 0.85;
  else if (trainingExperience === "2–4 Years") deficitFactor = 0.88;
  else if (trainingExperience === "4+ Years") deficitFactor = 0.90;

  // Scale deficit based on body fat (higher BF -> larger deficit capacity)
  const avgBf = gender === 'female' ? 22 : 15;
  const bodyFatDeficitBonus = Math.max(0, (safeBodyFat - avgBf) * 0.002);
  deficitFactor = Math.max(0.75, deficitFactor - bodyFatDeficitBonus);

  // Target Timeline modifier (robust normalization)
  let timelineMultiplier = 1.0;
  const timelineNormalized = targetTimeline ? targetTimeline.toLowerCase().trim() : "";
  
  if (/\b(8\s*weeks?|2\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 1.25;
  } else if (/\b(12\s*weeks?|3\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 1.0;
  } else if (/\b(16\s*weeks?|4\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 0.85;
  } else if (/\b(24\s*weeks?|6\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 0.70;
  } else if (/\b(1\s*year|12\s*months?)\b/.test(timelineNormalized)) {
    timelineMultiplier = 0.50;
  } else {
    // Fallback parser for arbitrary numerical input
    const weeksMatch = timelineNormalized.match(/(\d+)\s*week/);
    const monthsMatch = timelineNormalized.match(/(\d+)\s*month/);
    if (weeksMatch) {
      const weeks = parseInt(weeksMatch[1], 10);
      if (weeks <= 8) timelineMultiplier = 1.25;
      else if (weeks <= 12) timelineMultiplier = 1.0;
      else if (weeks <= 16) timelineMultiplier = 0.85;
      else if (weeks <= 24) timelineMultiplier = 0.70;
      else timelineMultiplier = 0.50;
    } else if (monthsMatch) {
      const months = parseInt(monthsMatch[1], 10);
      if (months <= 2) timelineMultiplier = 1.25;
      else if (months <= 3) timelineMultiplier = 1.0;
      else if (months <= 4) timelineMultiplier = 0.85;
      else if (months <= 6) timelineMultiplier = 0.70;
      else timelineMultiplier = 0.50;
    }
  }

  if (goal === "Fat Loss") {
    recommendedStrategy = "Cut";
    const baseDeficit = 1 - deficitFactor;
    const finalDeficit = Math.max(0.10, baseDeficit * timelineMultiplier);
    targetCalories = tdee * (1 - finalDeficit);
  } else if (goal === "Muscle Gain") {
    recommendedStrategy = "Lean Bulk";
    const isAdvanced = trainingExperience === "2–4 Years" || trainingExperience === "4+ Years";
    const minSurplus = isAdvanced ? 100 : 150;
    // The timeline multiplier is applied INSIDE the maxSurplusCals clamp so the
    // documented ceiling is genuinely a ceiling. Previously it multiplied the
    // already-clamped value, letting a short timeline inflate the cap by up to 25%.
    // Worked example — 4+ Years lifter, 8-week timeline (tdee=3500,
    // maxSurplusFactor=0.03, maxSurplusCals=100, timelineMultiplier=1.25):
    //   now: min(3500*0.03*1.25 = 131.25, 100) = 100 → max(100, 100) = 100 ✓ capped
    //   before: min(105, 100) = 100 → *1.25 = 125 → 25 kcal over the documented cap.
    // Cases where the cap does not bind after multiplication are unchanged, e.g.
    // 0–1 Years at tdee=3000: min(3000*0.12*1.25 = 450, 450) = 450, same as before.
    const surplus = Math.max(minSurplus, Math.min(tdee * maxSurplusFactor * timelineMultiplier, maxSurplusCals));
    targetCalories = tdee + surplus;
  } else if (goal === "Recomp") {
    recommendedStrategy = "Recomp";
    // Recomposition runs at a slight energy deficit (favouring fat loss while high protein
    // preserves/builds muscle). Baseline −100 kcal keeps it distinct from Athletic
    // Performance (true maintenance); a shorter timeline deepens the deficit slightly.
    targetCalories = tdee - 100 - Math.round(150 * (timelineMultiplier - 1.0));
  } else if (goal === "Athletic Performance") {
    recommendedStrategy = "Maintain";
    // Performance runs at maintenance to fuel training/adaptation; a shorter timeline adds a
    // small surplus buffer. Baseline = TDEE, distinct from Recomp's slight deficit.
    targetCalories = tdee + Math.round(100 * (timelineMultiplier - 1.0));
  } else {
    // Defensive fallback for any unexpected/legacy goal value (e.g. profiles saved
    // before the "Aesthetic Physique" option was removed) — still resolves to Cut
    // or Lean Bulk based on current body fat vs. the desired physique style's target.
    let currentBfLimit = gender === "female" ? 22 : 15;
    if (desiredPhysiqueStyle === "Shredded") {
      currentBfLimit = gender === "female" ? 18 : 10;
    } else if (desiredPhysiqueStyle === "Lean aesthetic") {
      currentBfLimit = gender === "female" ? 21 : 13;
    } else if (desiredPhysiqueStyle === "Athletic") {
      currentBfLimit = gender === "female" ? 23 : 15;
    } else if (desiredPhysiqueStyle === "Muscular") {
      currentBfLimit = gender === "female" ? 24 : 16;
    } else if (desiredPhysiqueStyle === "Balanced") {
      currentBfLimit = gender === "female" ? 26 : 18;
    }

    if (safeBodyFat > currentBfLimit) {
      recommendedStrategy = "Cut";
      const baseDeficit = 1 - deficitFactor;
      const finalDeficit = Math.max(0.10, baseDeficit * timelineMultiplier);
      targetCalories = tdee * (1 - finalDeficit);
    } else {
      recommendedStrategy = "Lean Bulk";
      const isAdvanced = trainingExperience === "2–4 Years" || trainingExperience === "4+ Years";
      const minSurplus = isAdvanced ? 100 : 150;
      // Same cap-ordering fix as the "Muscle Gain" branch above — timeline multiplier
      // inside the maxSurplusCals clamp so the ceiling actually holds.
      const surplus = Math.max(minSurplus, Math.min(tdee * maxSurplusFactor * timelineMultiplier, maxSurplusCals));
      targetCalories = tdee + surplus;
    }
  }

  // Realistic Safety Caps
  if (targetCalories < 1200) targetCalories = 1200;
  if (targetCalories > 4500) targetCalories = 4500;
  
  targetCalories = Math.round(targetCalories);

  // 6. Macro breakdowns
  // Protein Logic: 1.8g to 2.2g per kg LBM, sensitive to training experience, strategy, gender, and timeline
  let proteinPerKgLbm = 2.0; 
  if (trainingExperience === "0–1 Years") proteinPerKgLbm = 1.8;
  else if (trainingExperience === "1–2 Years") proteinPerKgLbm = 2.0;
  else if (trainingExperience === "2–4 Years") proteinPerKgLbm = 2.1;
  else if (trainingExperience === "4+ Years") proteinPerKgLbm = 2.2;

  if (recommendedStrategy === "Cut") proteinPerKgLbm += 0.2;
  else if (recommendedStrategy === "Lean Bulk") proteinPerKgLbm -= 0.1;

  if (gender === "female") {
    proteinPerKgLbm -= 0.1;
  }

  // Timeline protein scaling: shorter timeline demands a protein bonus to preserve lean mass during faster transitions
  const proteinTimelineBonus = 0.4 * (timelineMultiplier - 1.0);
  proteinPerKgLbm += proteinTimelineBonus;

  let proteinGrams = Math.round(lbm * proteinPerKgLbm);
  const minProtein = gender === "female" ? 90 : 110;
  const maxProtein = Math.round(effectiveWeight * 3.0);
  if (proteinGrams < minProtein) proteinGrams = minProtein;
  if (proteinGrams > maxProtein) proteinGrams = maxProtein;
  
  let pCalories = proteinGrams * 4;

  // Fat Logic: 0.7g-0.9g per kg bodyweight
  let fatPerKg = 0.8;
  if (recommendedStrategy === "Cut") fatPerKg = 0.7;
  else if (recommendedStrategy === "Lean Bulk" || recommendedStrategy === "Recomp") fatPerKg = 0.9;

  // Timeline fat scaling: shorter timeline reduces fat during cuts (to maintain carb availability) or increases fat in surplus
  const fatTimelineBonus = 0.15 * (timelineMultiplier - 1.0);
  if (recommendedStrategy === "Cut") {
    fatPerKg -= fatTimelineBonus;
  } else {
    fatPerKg += fatTimelineBonus;
  }

  let lipidGrams = Math.round(effectiveWeight * fatPerKg);
  const minFat = Math.max(35, Math.round(effectiveWeight * 0.5));
  const maxFat = Math.round(effectiveWeight * 1.2);
  if (lipidGrams < minFat) lipidGrams = minFat;
  if (lipidGrams > maxFat) lipidGrams = maxFat;
  
  let lipidCalories = lipidGrams * 9;

  // Carbohydrate Logic
  let carbohydrateCalories = targetCalories - pCalories - lipidCalories;
  if (carbohydrateCalories < 0) carbohydrateCalories = 0;
  
  let carbohydrateGrams = Math.round(carbohydrateCalories / 4);

  // Carb rules based on bodyweight and activity (Dynamic Scaling)
  let carbMinRate = 2.0; // g/kg
  let carbMaxRate = 4.0; // g/kg

  switch (activityLevel) {
    case "Sedentary":
      carbMinRate = 2.0; carbMaxRate = 3.0; break;
    case "Lightly Active":
      carbMinRate = 2.5; carbMaxRate = 4.0; break;
    case "Moderately Active":
      carbMinRate = 3.0; carbMaxRate = 5.0; break;
    case "Very Active":
      carbMinRate = 4.5; carbMaxRate = 6.5; break;
    case "Extra Active":
      carbMinRate = 6.0; carbMaxRate = 8.5; break;
    default:
      carbMinRate = 3.0; carbMaxRate = 5.0; break;
  }

  let minCarbs = Math.round(effectiveWeight * carbMinRate);
  let maxCarbs = Math.round(effectiveWeight * carbMaxRate);

  // Balance remaining calories (Calorie-Preserving Iterative Reallocation)
  if (carbohydrateGrams > maxCarbs) {
    carbohydrateGrams = maxCarbs;
    let excessCalories = targetCalories - (proteinGrams * 4) - (lipidGrams * 9) - (carbohydrateGrams * 4);
    
    if (excessCalories > 0) {
      // Distribute 70% to fat, 30% to protein
      const maxFatGrams = Math.round(effectiveWeight * 1.2);
      const maxProteinGrams = Math.round(lbm * 2.6);
      
      const fatCapacity = Math.max(0, maxFatGrams - lipidGrams);
      const proteinCapacity = Math.max(0, maxProteinGrams - proteinGrams);
      
      let fatToAdd = Math.min(fatCapacity, Math.round((excessCalories * 0.70) / 9));
      lipidGrams += fatToAdd;
      lipidCalories = lipidGrams * 9;
      excessCalories -= (fatToAdd * 9);
      
      let proteinToAdd = Math.min(proteinCapacity, Math.round(excessCalories / 4));
      proteinGrams += proteinToAdd;
      pCalories = proteinGrams * 4;
      excessCalories -= (proteinToAdd * 4);
      
      // Escape hatch: return any unabsorbed calories to carbs to prevent calorie loss
      if (excessCalories > 0) {
        carbohydrateGrams += Math.round(excessCalories / 4);
      }
    }
  } else if (carbohydrateGrams < minCarbs) {
    carbohydrateGrams = minCarbs;
    let deficitCalories = (carbohydrateGrams * 4) + (proteinGrams * 4) + (lipidGrams * 9) - targetCalories;
    
    if (deficitCalories > 0) {
      // Pull 50% from fat, 50% from protein
      const minFatGrams = Math.max(35, Math.round(effectiveWeight * 0.4));
      const minProteinGrams = Math.max(100, Math.round(lbm * 1.4));
      
      const fatDeficitCap = Math.max(0, lipidGrams - minFatGrams);
      const proteinDeficitCap = Math.max(0, proteinGrams - minProteinGrams);
      
      let fatToSubtract = Math.min(fatDeficitCap, Math.round((deficitCalories * 0.50) / 9));
      lipidGrams -= fatToSubtract;
      lipidCalories = lipidGrams * 9;
      deficitCalories -= (fatToSubtract * 9);
      
      let proteinToSubtract = Math.min(proteinDeficitCap, Math.round(deficitCalories / 4));
      proteinGrams -= proteinToSubtract;
      pCalories = proteinGrams * 4;
      deficitCalories -= (proteinToSubtract * 4);
      
      // Escape hatch: if we hit minimums and still have a deficit, reduce carbs back down
      if (deficitCalories > 0) {
        carbohydrateGrams = Math.max(0, carbohydrateGrams - Math.round(deficitCalories / 4));
      }
    }
  }

  // Recalculate true target calories based on rounded/capped macros
  let finalTargetCalories = pCalories + lipidCalories + (carbohydrateGrams * 4);

  // Re-enforce the [1200, 4500] safety cap on the RECONCILED total. Macro floors
  // (especially the activity-scaled carb minimum) can push the summed total past the
  // pre-macro cap, so it is applied again here on the value actually returned. The
  // safety cap outranks the carb minimum, so carbs are trimmed to bring it into range.
  if (finalTargetCalories > 4500) {
    const overBy = finalTargetCalories - 4500;
    carbohydrateGrams = Math.max(0, carbohydrateGrams - Math.round(overBy / 4));
    finalTargetCalories = pCalories + lipidCalories + (carbohydrateGrams * 4);
  }
  if (finalTargetCalories < 1200) finalTargetCalories = 1200;

  // Re-verify exact percentage values summing to ~100 for tracking purposes
  const realProteinPct = Math.round((pCalories / finalTargetCalories) * 100);
  const realCarbPct = Math.round(((carbohydrateGrams * 4) / finalTargetCalories) * 100);
  const realLipidPct = Math.round((lipidCalories / finalTargetCalories) * 100);

  // Determine ideal BF range dynamically based on style and gender
  let idealBodyFatRange = { min: 10, max: 15 };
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
    answers.targetWeight,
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

  const weight = safeAnswers.targetWeight || safeAnswers.weight || 70;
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
  if (/\b(8\s*weeks?|2\s*months?)\b/.test(timelineLower)) {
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
