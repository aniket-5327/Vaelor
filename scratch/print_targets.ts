import { calculatePhysiqueCore } from "../src/utils/bioCalculators";
import { mockAnswers } from "../src/utils/mockData";

const metrics = calculatePhysiqueCore(
  mockAnswers.weight,
  mockAnswers.height,
  mockAnswers.age,
  mockAnswers.gender,
  mockAnswers.activityLevel,
  mockAnswers.bodyFatPercentage,
  mockAnswers.goal,
  mockAnswers.trainingExperience,
  mockAnswers.desiredPhysiqueStyle,
  mockAnswers.targetWeight,
  mockAnswers.targetTimeline
);

console.log("TARGETS:");
console.log("Calories:", metrics.targetCalories);
console.log("Protein:", metrics.macros.protein.grams);
console.log("Carbs:", metrics.macros.carbs.grams);
console.log("Fats:", metrics.macros.fats.grams);
console.log("Strategy:", metrics.recommendedStrategy);
