/**
 * Vaelor - Elite Biomechanic & Physiological Calculators
 * Implements clinical formulas for TDEE, FFMI, BMI, and nutritional energy distribution.
 */

export function calculatePhysiqueCore(
  weight: number, // in kg
  height: number, // in cm
  age: number,
  gender: 'male' | 'female' | 'other',
  activityLevel: string,
  bodyFat: number,
  goal: string,
  trainingExperience: string = "1–2 Years"
) {
  // 1. BMI Calculation
  const heightM = height / 100;
  const bmi = weight / (heightM * heightM);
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
  // Lean Body Mass = weight × (1 − bodyfat%)
  const lbm = weight * (1 - bodyFat / 100);
  const ffmi = lbm / (heightM * heightM);
  
  // Normalized FFMI adjusts for heights differing from 1.8m
  const adjustedFfmi = ffmi + 6.1 * (1.8 - heightM);

  let ffmiCategory = "Beginner";
  if (adjustedFfmi < 18) ffmiCategory = "Beginner";
  else if (adjustedFfmi < 20) ffmiCategory = "Average";
  else if (adjustedFfmi < 22) ffmiCategory = "Athletic";
  else if (adjustedFfmi < 25) ffmiCategory = "Advanced";
  else ffmiCategory = "Elite";

  // 3. Basal Metabolic Rate (Mifflin-St Jeor Formula)
  let bmr = 0;
  if (gender === 'male' || gender === 'other') {
    bmr = (10 * weight) + (6.25 * height) - (5 * age) + 5;
  } else {
    bmr = (10 * weight) + (6.25 * height) - (5 * age) - 161;
  }

  // 4. Total Daily Energy Expenditure (TDEE) multiplier
  let activityMultiplier = 1.2;
  switch (activityLevel) {
    case "Sedentary":
      activityMultiplier = 1.2;
      break;
    case "Moderately Active":
      // Fallback for "Lightly Active" implicitly uses something between 1.2 and 1.45 if it existed
      activityMultiplier = 1.45;
      break;
    case "Very Active":
      activityMultiplier = 1.65;
      break;
    case "Extra Active":
      activityMultiplier = 1.8;
      break;
    default:
      // Includes "Lightly Active"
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

  if (goal === "Fat Loss") {
    recommendedStrategy = "Cut";
    targetCalories = tdee * 0.85; // TDEE - 15%
  } else if (goal === "Muscle Gain") {
    recommendedStrategy = "Lean Bulk";
    const surplus = Math.min(tdee * maxSurplusFactor, maxSurplusCals);
    targetCalories = tdee + surplus;
  } else if (goal === "Recomp") {
    recommendedStrategy = "Recomp";
    targetCalories = tdee; // TDEE ± 0%
  } else if (goal === "Athletic Performance") {
    recommendedStrategy = "Maintain";
    targetCalories = tdee;
  } else {
    // Aesthetic Physique
    const currentBfLimit = gender === "female" ? 23 : 15;
    if (bodyFat > currentBfLimit) {
      recommendedStrategy = "Cut";
      targetCalories = tdee * 0.85;
    } else {
      recommendedStrategy = "Lean Bulk";
      const surplus = Math.min(tdee * maxSurplusFactor, maxSurplusCals);
      targetCalories = tdee + surplus;
    }
  }

  // Realistic Safety Caps
  if (targetCalories < 1400) targetCalories = 1400;
  if (targetCalories > 3400) targetCalories = 3400;
  
  targetCalories = Math.round(targetCalories);

  // 6. Macro breakdowns
  // Protein Logic: 1.8g to 2.2g per kg LBM
  let proteinPerKgLbm = 2.0; 
  if (recommendedStrategy === "Cut") proteinPerKgLbm = 2.2;
  else if (recommendedStrategy === "Lean Bulk") proteinPerKgLbm = 1.8;

  let proteinGrams = Math.round(lbm * proteinPerKgLbm);
  if (proteinGrams < 120) proteinGrams = 120; // Minimum 120g
  if (proteinGrams > 210) proteinGrams = 210; // Cap MAX 210g protein
  
  let pCalories = proteinGrams * 4;

  // Fat Logic: 0.7g-0.9g per kg bodyweight
  let fatPerKg = 0.8;
  if (recommendedStrategy === "Cut") fatPerKg = 0.7;
  else if (recommendedStrategy === "Lean Bulk" || recommendedStrategy === "Recomp") fatPerKg = 0.9;

  let lipidGrams = Math.round(weight * fatPerKg);
  // Target range 55g-85g, hard cap 95g
  if (lipidGrams < 55) lipidGrams = 55;
  if (lipidGrams > 95) lipidGrams = 95;
  
  let lipidCalories = lipidGrams * 9;

  // Carbohydrate Logic
  let carbohydrateCalories = targetCalories - pCalories - lipidCalories;
  if (carbohydrateCalories < 0) carbohydrateCalories = 0;
  
  let carbohydrateGrams = Math.round(carbohydrateCalories / 4);

  // Carb rules based on activity
  let minCarbs = 120;
  let maxCarbs = 320;

  switch (activityLevel) {
    case "Sedentary":
      minCarbs = 120; maxCarbs = 180; break;
    case "Moderately Active":
      minCarbs = 180; maxCarbs = 280; break;
    case "Very Active":
      minCarbs = 220; maxCarbs = 340; break;
    case "Extra Active":
      minCarbs = 260; maxCarbs = 400; break;
    default:
      minCarbs = 180; maxCarbs = 280; break;
  }

  // Do NOT exceed 380g unless bodyweight is high AND extra active
  if (activityLevel !== "Extra Active" || weight < 90) {
    if (maxCarbs > 380) maxCarbs = 380;
  }

  // Balance remaining calories
  if (carbohydrateGrams > maxCarbs) {
    let excessCarbGrams = carbohydrateGrams - maxCarbs;
    carbohydrateGrams = maxCarbs;
    
    // Distribute excess to fats and protein slightly to avoid extreme carb dominance
    if (lipidGrams < 95 && excessCarbGrams > 0) {
      const fatToAdd = Math.min(10, 95 - lipidGrams);
      lipidGrams += fatToAdd;
      lipidCalories = lipidGrams * 9;
      excessCarbGrams -= Math.round((fatToAdd * 9) / 4);
    }
    
    if (proteinGrams < 210 && excessCarbGrams > 0) {
      const proteinToAdd = Math.min(20, 210 - proteinGrams);
      proteinGrams += proteinToAdd;
      pCalories = proteinGrams * 4;
      excessCarbGrams -= proteinToAdd;
    }
  } else if (carbohydrateGrams < minCarbs) {
    carbohydrateGrams = Math.max(carbohydrateGrams, minCarbs);
  }

  // Recalculate true target calories based on rounded/capped macros
  const finalTargetCalories = pCalories + lipidCalories + (carbohydrateGrams * 4);

  // Re-verify exact percentage values summing to ~100 for tracking purposes
  const realProteinPct = Math.round((pCalories / finalTargetCalories) * 100);
  const realCarbPct = Math.round(((carbohydrateGrams * 4) / finalTargetCalories) * 100);
  const realLipidPct = Math.round((lipidCalories / finalTargetCalories) * 100);

  return {
    bmi,
    bmiCategory,
    ffmi,
    ffmiCategory,
    adjustedFfmi,
    tdee,
    targetCalories: finalTargetCalories,
    proteinRecommendation: proteinGrams,
    recommendedStrategy,
    idealBodyFatRange: gender === "male" ? { min: 9, max: 14 } : { min: 18, max: 23 },
    macros: {
      protein: { grams: proteinGrams, calories: pCalories, percentage: realProteinPct },
      carbs: { grams: carbohydrateGrams, calories: carbohydrateGrams * 4, percentage: realCarbPct },
      fats: { grams: lipidGrams, calories: lipidCalories, percentage: realLipidPct }
    }
  };
}

export function generatePhysiqueReportFallback(answers: any, biomechanics: any) {
  const goalText = answers.goal;
  const experience = answers.trainingExperience;
  const frustration = answers.biggestFrustrations && answers.biggestFrustrations.length > 0 ? answers.biggestFrustrations.join(" and ") : "Plateau";
  const weight = answers.weight;
  const height = answers.height;
  const bf = answers.bodyFatPercentage;

  let exec = `Your current starting point is a great foundation for your ${goalText.toLowerCase()} goal. With a realistic baseline, we can adjust your training and nutrition to help you overcome your current ${frustration.toLowerCase()} and deliver continuous progress.`;
  
  if (goalText === 'Fat Loss') {
    exec = `We are establishing a sustainable fat loss strategy while protecting your muscle. At ${weight} kg and ~${bf}% body fat, Vaelor recommends a conservative caloric deficit focused on maintaining energy.`;
  } else if (goalText === 'Muscle Gain') {
    exec = `We are deploying a controlled approach designed specifically for lean muscle growth. Given your ${experience.toLowerCase()} experience level, our plan uses a slight caloric surplus to prioritize steady growth without excessive fat gain.`;
  } else if (goalText === 'Recomp') {
    exec = `We are setting up a recomposition protocol to help you lose fat and build muscle simultaneously. This strategy uses a precise calorie target and high protein to fuel your body effectively.`;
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

  let timeframe = "12 - 16 weeks of highly consistent execution";
  let weeklyRate = "0.5% - 0.75% of total body weight change per week";

  if (goalText === 'Muscle Gain') {
    timeframe = "16 - 24 weeks of continuous, progressive training";
    weeklyRate = "0.2% - 0.3% of total body weight increase per month";
  } else if (goalText === 'Recomp') {
    timeframe = "16 weeks of dedicated body recomposition";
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
