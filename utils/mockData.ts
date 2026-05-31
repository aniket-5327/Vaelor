import { OnboardingAnswers, GeminiAnalysisPayload } from "../types";

export const mockAnswers: OnboardingAnswers = {
  firstName: "Julian",
  goal: "Aesthetic Physique",
  gender: "male",
  age: 28,
  height: 180,
  weight: 78,
  activityLevel: "Moderately Active",
  bodyFatPercentage: 14,
  trainingExperience: "1–2 Years",
  biggestFrustrations: ["Plateaued progress", "Lack of clear structure"],
  desiredPhysiqueStyle: "Lean & Athletic with functional muscle mass"
};

export const mockAiAnalysis: GeminiAnalysisPayload = {
  executiveSummary: "Your baseline statistics indicate a solid metabolic foundation. Your training experience combined with your target to achieve an aesthetic physique necessitates an optimized strategy focused on lean tissue accretion while minimizing fat spillover.",
  biologicalContext: "Your current Body Fat Percentage of 14% at 78kg places your Lean Body Mass (LBM) at approximately 67kg. This is an excellent starting point for an intermediate lifter to engage in a slight hyper-caloric state.",
  scienceBasedRecommendations: [
    "Implement progressive overload on compound lifts.",
    "Maintain protein intake between 1.8g - 2.2g per kg of body weight.",
    "Prioritize 7-8 hours of sleep for optimal endocrine function and recovery.",
    "Cycle carbohydrates around your training window for maximum glycogen replenishment."
  ],
  ffmiEvaluation: "Your estimated FFMI is 20.4. This places you in the upper-intermediate bracket, indicating a solid foundation of muscle mass with significant room for natural growth.",
  estimatedTimeframe: "12 - 16 weeks to add sustainable lean mass.",
  weeklyFatLossOrTargetGain: "Target approximately 0.2kg - 0.3kg of total weight gain per week to maximize muscle protein synthesis while mitigating fat accumulation."
};
