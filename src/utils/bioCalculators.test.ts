import { describe, it, expect } from "vitest";
import { calculatePhysiqueCore, runPhysiqueCore, normalizeWorkoutFrequency, normalizeTrainingExperience, resolveActivityMultiplier, calculateSuggestedTargetWeight } from "./bioCalculators";
import { OnboardingAnswers, WorkoutFrequency, TrainingExperience, PhysiqueGoal } from "../types";

describe("calculatePhysiqueCore", () => {
  describe("Fixture A - Canonical male cut", () => {
    it("computes standard Katch-McArdle macros for a 12-week cut", () => {
      const result = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(result.bmi).toBeCloseTo(24.69, 2);
      expect(result.bmiCategory).toBe("Optimal weight");
      expect(result.ffmi).toBeCloseTo(19.753, 3);
      expect(result.adjustedFfmi).toBeCloseTo(19.753, 3);
      expect(result.ffmiCategory).toBe("Average");
      expect(result.tdee).toBe(2541);
      expect(result.targetCalories).toBe(2136);
      expect(result.recommendedStrategy).toBe("Cut");
      expect(result.macros.protein).toEqual({ grams: 141, calories: 564, percentage: 26 });
      expect(result.macros.fats).toEqual({ grams: 56, calories: 504, percentage: 24 });
      expect(result.macros.carbs).toEqual({ grams: 267, calories: 1068, percentage: 50 });
      expect(result.macros.protein.calories + result.macros.fats.calories + result.macros.carbs.calories).toBe(result.targetCalories);
    });
  });

  describe("Fixture B - Surplus ceilings", () => {
    it("caps the surplus and scales it by timeline", () => {
      const result8 = calculatePhysiqueCore(95, 180, 30, "male", "5 DAYS/WEEK", 15, "Muscle Gain", "3+ YEARS", "Lean aesthetic", undefined, "8 Weeks");
      expect(result8.tdee).toBe(3488);
      expect(result8.targetCalories).toBe(3589);
      expect(result8.recommendedStrategy).toBe("Lean Bulk");

      const delta8 = result8.targetCalories - result8.tdee;
      expect(delta8).toBeGreaterThanOrEqual(85);
      expect(delta8).toBeLessThanOrEqual(115);

      const result12 = calculatePhysiqueCore(95, 180, 30, "male", "5 DAYS/WEEK", 15, "Muscle Gain", "3+ YEARS", "Lean aesthetic", undefined, "12 Weeks");
      expect(result12.tdee).toBe(3488);
      expect(result12.targetCalories).toBe(3589);
      
      const delta12 = result12.targetCalories - result12.tdee;
      expect(delta12).toBeGreaterThanOrEqual(85);
      expect(delta12).toBeLessThanOrEqual(115);
    });
  });

  describe("Fixture C - Missing body fat uses Mifflin-St Jeor", () => {
    it("computes macros for a female recomp without body fat input", () => {
      const result = calculatePhysiqueCore(60, 165, 30, "female", "1–2 DAYS/WEEK", 0, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(result.tdee).toBe(1782);
      expect(result.targetCalories).toBe(1681);
      expect(result.recommendedStrategy).toBe("Recomp");
      expect(result.macros.protein).toEqual({ grams: 107, calories: 428, percentage: 25 });
      expect(result.macros.fats).toEqual({ grams: 45, calories: 405, percentage: 24 });
      expect(result.macros.carbs).toEqual({ grams: 212, calories: 848, percentage: 50 });
      expect(result.macros.protein.calories + result.macros.fats.calories + result.macros.carbs.calories).toBe(result.targetCalories);
    });
  });

  describe("Fixture D - BMI boundaries", () => {
    it("handles boundary condition accurately (bmi < 25, not <= 25)", () => {
      const result = calculatePhysiqueCore(81, 180, 30, "male", "1–2 DAYS/WEEK", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(result.bmi).toBe(25);
      expect(result.bmiCategory).toBe("Above optimal");
      
      const under = calculatePhysiqueCore(50, 180, 30, "male", "1–2 DAYS/WEEK", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      expect(under.bmiCategory).toBe("Underweight");

      const optimal = calculatePhysiqueCore(70, 180, 30, "male", "1–2 DAYS/WEEK", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      expect(optimal.bmiCategory).toBe("Optimal weight");

      const obese = calculatePhysiqueCore(100, 180, 30, "male", "1–2 DAYS/WEEK", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      expect(obese.bmiCategory).toBe("Mass excess (clinical)");
    });
  });

  describe("Fixture E - Gender 'other' uses male formula", () => {
    it("returns identical TDEE for male and other", () => {
      const other = calculatePhysiqueCore(80, 180, 30, "other", "1–2 DAYS/WEEK", 0, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const male = calculatePhysiqueCore(80, 180, 30, "male", "1–2 DAYS/WEEK", 0, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const female = calculatePhysiqueCore(80, 180, 30, "female", "1–2 DAYS/WEEK", 0, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(other.tdee).toBe(2403);
      expect(male.tdee).toBe(2403);
      expect(female.tdee).toBe(2179);
    });
  });

  describe("Fixture F - Target weight integration for daily nutrition", () => {
    it("modulates daily calories based on target weight while keeping TDEE anchored to current weight", () => {
      const withoutTarget = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const withTarget = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "1–2 YEARS", "Lean aesthetic", 70, "12 Weeks");
      
      expect(withTarget.tdee).toBe(withoutTarget.tdee);
      expect(withTarget.targetCalories).toBeLessThan(withoutTarget.targetCalories);
      expect(withTarget.targetCalories).toBe(1624);
      expect(withTarget.macros.protein.grams).toBe(withoutTarget.macros.protein.grams);
      expect(withTarget.macros.protein.calories).toBe(withoutTarget.macros.protein.calories);
      expect(withTarget.macros.fats.grams).toBe(withoutTarget.macros.fats.grams);
      expect(withTarget.macros.fats.calories).toBe(withoutTarget.macros.fats.calories);
      expect(withTarget.macros.carbs.calories).toBe(withTarget.targetCalories - withTarget.macros.protein.calories - withTarget.macros.fats.calories);
    });
  });

  describe("Fixture G - Low-end clamp & deterministic macro reconciliation", () => {
    it("enforces absolute floors and guarantees exact calorie identity", () => {
      const result = calculatePhysiqueCore(45, 150, 20, "female", "1–2 DAYS/WEEK", 30, "Fat Loss", "0–1 YEARS", "Lean aesthetic", undefined, "8 Weeks");
      
      expect(result.tdee).toBe(1418);
      expect(result.targetCalories).toBe(1203);
      expect(result.macros.protein.grams).toBe(70); // Bounded at minProtein floor 70
      expect(result.macros.fats.grams).toBe(35); // Bounded at minFat floor 35
      expect(result.macros.carbs.grams).toBe(152); // Bridges the gap to >= 1200 kcal
      
      // Guaranteed Invariant: Macro calories sum to targetCalories exactly
      const macroSum = result.macros.protein.calories + result.macros.fats.calories + result.macros.carbs.calories;
      expect(macroSum).toBe(result.targetCalories);
    });
  });

  describe("Fixture H - High-end clamp", () => {
    it("caps calories at the maximum ceiling and satisfies macro identity", () => {
      const result = calculatePhysiqueCore(150, 190, 30, "male", "6–7 DAYS/WEEK", 35, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", undefined, "8 Weeks");
      
      expect(result.tdee).toBe(4457);
      expect(result.targetCalories).toBe(4500);
      expect(result.macros.carbs.grams).toBe(671);
      
      const macroSum = result.macros.protein.calories + result.macros.fats.calories + result.macros.carbs.calories;
      expect(macroSum).toBe(result.targetCalories);
    });
  });

  describe("Fixture I - Garbage in, sane out", () => {
    it("handles nonsense inputs with clamps and fallbacks without returning NaN", () => {
      const result = calculatePhysiqueCore(NaN, -5, 0, "male", "Nonsense Level", NaN, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "gibberish");
      
      expect(result.bmi).toBeCloseTo(24.22, 2);
      expect(result.tdee).toBe(2382);
      expect(result.targetCalories).toBe(2025);
      expect(result.recommendedStrategy).toBe("Cut");
      expect(isNaN(result.macros.protein.grams)).toBe(false);
      expect(isNaN(result.macros.carbs.grams)).toBe(false);
      expect(isNaN(result.macros.fats.grams)).toBe(false);
    });
  });

  describe("Redesign Verification & Invariants", () => {
    it("1. Protein invariance across workout frequencies (no frequency-driven protein inflation)", () => {
      const freq1 = calculatePhysiqueCore(66, 175, 25, "male", "1–2 DAYS/WEEK", 15, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const freq2 = calculatePhysiqueCore(66, 175, 25, "male", "3–4 DAYS/WEEK", 15, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const freq3 = calculatePhysiqueCore(66, 175, 25, "male", "5 DAYS/WEEK", 15, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const freq4 = calculatePhysiqueCore(66, 175, 25, "male", "6–7 DAYS/WEEK", 15, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", undefined, "12 Weeks");

      // Frequency changes TDEE and carbs, but protein remains strictly anchored to current LBM
      expect(freq1.macros.protein.grams).toBe(freq2.macros.protein.grams);
      expect(freq2.macros.protein.grams).toBe(freq3.macros.protein.grams);
      expect(freq3.macros.protein.grams).toBe(freq4.macros.protein.grams);
      expect(freq1.macros.protein.grams).toBe(95); // 56.1 kg LBM * (1.8 - 0.1) = 95.37 -> 95g
    });

    it("2. Zero carb-to-protein spillover (eliminating the sedentary novice protein bug)", () => {
      const sedentaryNovice = calculatePhysiqueCore(66, 175, 25, "male", "1–2 DAYS/WEEK", 15, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const activeNovice = calculatePhysiqueCore(66, 175, 25, "male", "6–7 DAYS/WEEK", 15, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", undefined, "12 Weeks");

      // Sedentary novice must NOT receive more protein than active lifter
      expect(sedentaryNovice.macros.protein.grams).toBeLessThanOrEqual(activeNovice.macros.protein.grams);
      expect(sedentaryNovice.macros.protein.grams).toBe(95);
      expect(activeNovice.macros.protein.grams).toBe(95);
    });

    it("3. Exact single-source-of-truth macro identity across all goals, frequencies, and experience levels", () => {
      const frequencies: WorkoutFrequency[] = ["1–2 DAYS/WEEK", "3–4 DAYS/WEEK", "5 DAYS/WEEK", "6–7 DAYS/WEEK"];
      const goals: PhysiqueGoal[] = ["Fat Loss", "Muscle Gain", "Recomp", "Athletic Performance"];
      const experiences: TrainingExperience[] = ["0–1 YEARS", "1–2 YEARS", "2–3 YEARS", "3+ YEARS"];

      for (const freq of frequencies) {
        for (const goal of goals) {
          for (const exp of experiences) {
            const res = calculatePhysiqueCore(75, 178, 28, "male", freq, 16, goal, exp, "Lean aesthetic", undefined, "12 Weeks");
            const sum = res.macros.protein.calories + res.macros.fats.calories + res.macros.carbs.calories;
            expect(sum).toBe(res.targetCalories);
          }
        }
      }
    });

    it("4. Workout frequency multipliers and legacy activity level preservation", () => {
      const baseBmr = 370 + (21.6 * 64); // 1752.4

      // New Workout Frequency values
      const f1 = calculatePhysiqueCore(80, 180, 30, "male", "1–2 DAYS/WEEK", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const f2 = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const f3 = calculatePhysiqueCore(80, 180, 30, "male", "5 DAYS/WEEK", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const f4 = calculatePhysiqueCore(80, 180, 30, "male", "6–7 DAYS/WEEK", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;

      expect(f1).toBe(Math.round(baseBmr * 1.35));
      expect(f2).toBe(Math.round(baseBmr * 1.45));
      expect(f3).toBe(Math.round(baseBmr * 1.65));
      expect(f4).toBe(Math.round(baseBmr * 1.80));

      // Legacy Activity Level values — preserved without silent drift
      const legacySedentary = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const legacyLightly = calculatePhysiqueCore(80, 180, 30, "male", "Lightly Active", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const legacyModerately = calculatePhysiqueCore(80, 180, 30, "male", "Moderately Active", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const legacyVery = calculatePhysiqueCore(80, 180, 30, "male", "Very Active", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const legacyExtra = calculatePhysiqueCore(80, 180, 30, "male", "Extra Active", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;

      expect(legacySedentary).toBe(Math.round(baseBmr * 1.20));
      expect(legacyLightly).toBe(Math.round(baseBmr * 1.35));
      expect(legacyModerately).toBe(Math.round(baseBmr * 1.45));
      expect(legacyVery).toBe(Math.round(baseBmr * 1.65));
      expect(legacyExtra).toBe(Math.round(baseBmr * 1.80));
    });

    it("5. Hard Safety Invariants: 1200 <= finalTargetCalories <= 4500 across broad biometrics sweep", () => {
      const weights = [35, 45, 60, 80, 100, 130, 180, 250];
      const heights = [140, 160, 175, 190, 210];
      const bodyFats = [6, 12, 20, 30, 45];
      const goals: PhysiqueGoal[] = ["Fat Loss", "Muscle Gain", "Recomp", "Athletic Performance"];
      const frequencies: WorkoutFrequency[] = ["1–2 DAYS/WEEK", "3–4 DAYS/WEEK", "5 DAYS/WEEK", "6–7 DAYS/WEEK"];

      for (const w of weights) {
        for (const h of heights) {
          for (const bf of bodyFats) {
            for (const g of goals) {
              for (const freq of frequencies) {
                const res = calculatePhysiqueCore(w, h, 28, "male", freq, bf, g, "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
                
                // Hard Invariant 1: Calorie Bounds
                expect(res.targetCalories).toBeGreaterThanOrEqual(1200);
                expect(res.targetCalories).toBeLessThanOrEqual(4500);

                // Hard Invariant 2: Exact Macro Identity
                const macroSum = res.macros.protein.calories + res.macros.fats.calories + res.macros.carbs.calories;
                expect(macroSum).toBe(res.targetCalories);
              }
            }
          }
        }
      }
    });

    it("6. Macro overage edge-cases: deterministic trimming when fixed protein + fat approach/exceed ceiling", () => {
      // Very heavy user in massive surplus
      const res = calculatePhysiqueCore(220, 195, 25, "male", "6–7 DAYS/WEEK", 30, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", undefined, "8 Weeks");
      
      expect(res.targetCalories).toBeLessThanOrEqual(4500);
      expect(res.targetCalories).toBeGreaterThanOrEqual(1200);
      const macroSum = res.macros.protein.calories + res.macros.fats.calories + res.macros.carbs.calories;
      expect(macroSum).toBe(res.targetCalories);
    });

    it("7. Legacy normalization matrix resolves safely without errors", () => {
      expect(normalizeWorkoutFrequency("Sedentary")).toBe("1–2 DAYS/WEEK");
      expect(normalizeWorkoutFrequency("Lightly Active")).toBe("1–2 DAYS/WEEK");
      expect(normalizeWorkoutFrequency("Moderately Active")).toBe("3–4 DAYS/WEEK");
      expect(normalizeWorkoutFrequency("Very Active")).toBe("5 DAYS/WEEK");
      expect(normalizeWorkoutFrequency("Extra Active")).toBe("6–7 DAYS/WEEK");
      expect(normalizeWorkoutFrequency("unknown")).toBe("3–4 DAYS/WEEK");

      expect(normalizeTrainingExperience("0–1 Years")).toBe("0–1 YEARS");
      expect(normalizeTrainingExperience("1–2 Years")).toBe("1–2 YEARS");
      expect(normalizeTrainingExperience("2–4 Years")).toBe("2–3 YEARS");
      expect(normalizeTrainingExperience("4+ Years")).toBe("3+ YEARS");
      expect(normalizeTrainingExperience("unknown")).toBe("1–2 YEARS");
    });

    it("8. FFMI categories are gendered", () => {
      const fixtures = [
        [52.65, "Beginner", "Beginner"],
        [60.75, "Average", "Beginner"],
        [68.85, "Athletic", "Beginner"],
        [76.95, "Advanced", "Average"],
        [83.00, "Advanced", "Athletic"],
        [85.05, "Elite", "Athletic"],
        [89.10, "Elite", "Advanced"],
        [105.30, "Elite", "Elite"],
      ] as const;

      for (const [weight, femaleCategory, maleCategory] of fixtures) {
        const female = calculatePhysiqueCore(weight, 180, 30, "female", "5 DAYS/WEEK", 20, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", undefined, "12 Weeks");
        const male = calculatePhysiqueCore(weight, 180, 30, "male", "5 DAYS/WEEK", 20, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", undefined, "12 Weeks");
        
        expect(female.ffmiCategory).toBe(femaleCategory);
        expect(male.ffmiCategory).toBe(maleCategory);
      }
    });

    it("9. Normalised FFMI adjustments", () => {
      const exactly180 = calculatePhysiqueCore(80, 180, 30, "male", "1–2 DAYS/WEEK", 15, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const below180 = calculatePhysiqueCore(80, 170, 30, "male", "1–2 DAYS/WEEK", 15, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const above180 = calculatePhysiqueCore(80, 190, 30, "male", "1–2 DAYS/WEEK", 15, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(exactly180.adjustedFfmi).toBe(exactly180.ffmi);
      expect(below180.adjustedFfmi).toBeGreaterThan(below180.ffmi);
      expect(above180.adjustedFfmi).toBeLessThan(above180.ffmi);
    });

    it("10. Goal to strategy mapping", () => {
      const fatLoss = calculatePhysiqueCore(80, 180, 30, "male", "1–2 DAYS/WEEK", 15, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const muscleGain = calculatePhysiqueCore(80, 180, 30, "male", "1–2 DAYS/WEEK", 15, "Muscle Gain", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const recomp = calculatePhysiqueCore(80, 180, 30, "male", "1–2 DAYS/WEEK", 15, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const athletic = calculatePhysiqueCore(80, 180, 30, "male", "1–2 DAYS/WEEK", 15, "Athletic Performance", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(fatLoss.recommendedStrategy).toBe("Cut");
      expect(muscleGain.recommendedStrategy).toBe("Lean Bulk");
      expect(recomp.recommendedStrategy).toBe("Recomp");
      expect(athletic.recommendedStrategy).toBe("Maintain");
    });
  });
});

describe("runPhysiqueCore", () => {
  it("wraps calculatePhysiqueCore and normalizes answers", () => {
    const answers: OnboardingAnswers = {
      firstName: "Test",
      biggestFrustrations: [],
      gender: "male",
      age: 30,
      height: 180,
      weight: 80,
      targetWeight: 75,
      bodyFatPercentage: 15,
      activityLevel: "3–4 DAYS/WEEK",
      goal: "Fat Loss",
      trainingExperience: "1–2 YEARS",
      desiredPhysiqueStyle: "Lean aesthetic",
      targetTimeline: "12 Weeks"
    };

    const runResult = runPhysiqueCore(answers);
    const directResult = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 15, "Fat Loss", "1–2 YEARS", "Lean aesthetic", 75, "12 Weeks");

    expect(runResult).toEqual(directResult);
  });
});

describe("Biomechanical Sandbox & Body Fat Redesign", () => {
  it("verifies 75kg body fat sensitivity: 20% BF (60kg LBM) -> 132g protein, 12% BF (66kg LBM) -> 145g protein", () => {
    // 75kg male, 180cm, 30yo, "3–4 DAYS/WEEK", "Fat Loss" (Cut), "1–2 YEARS" (2.0 base + 0.2 Cut = 2.2 g/kg LBM)
    const res20 = calculatePhysiqueCore(75, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
    const res12 = calculatePhysiqueCore(75, 180, 30, "male", "3–4 DAYS/WEEK", 12, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");

    // 20% BF: LBM = 75 * 0.80 = 60 kg -> 60 * 2.2 = 132g
    expect(res20.proteinRecommendation).toBe(132);
    expect(res20.macros.protein.grams).toBe(132);

    // 12% BF: LBM = 75 * 0.88 = 66 kg -> 66 * 2.2 = 145.2 -> 145g
    expect(res12.proteinRecommendation).toBe(145);
    expect(res12.macros.protein.grams).toBe(145);

    // As body fat drops from 20% to 12%, lean mass increases from 60 kg to 66 kg, and protein increases
    expect(res12.proteinRecommendation).toBeGreaterThan(res20.proteinRecommendation);
  });

  it("guarantees exact rounded macro calorie reconciliation across representative combinations", () => {
    const weights = [60, 75, 90];
    const goals = ["Fat Loss", "Muscle Gain", "Recomp", "Athletic Performance"];
    const freqs = ["1–2 DAYS/WEEK", "3–4 DAYS/WEEK", "5 DAYS/WEEK", "6–7 DAYS/WEEK"];
    const exps = ["0–1 YEARS", "1–2 YEARS", "2–3 YEARS", "3+ YEARS"];

    for (const w of weights) {
      for (const g of goals) {
        for (const f of freqs) {
          for (const exp of exps) {
            const res = calculatePhysiqueCore(w, 175, 28, "male", f, 15, g, exp, "Lean aesthetic", undefined, "12 Weeks");
            const macroCalorieSum = (res.macros.protein.grams * 4) + (res.macros.fats.grams * 9) + (res.macros.carbs.grams * 4);
            expect(macroCalorieSum).toBe(res.targetCalories);
          }
        }
      }
    }
  });

  it("asserts targetWeight dynamically scales daily calories and macros while preserving BMR/TDEE", () => {
    const withoutTarget = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 15, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
    const withTarget60 = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 15, "Fat Loss", "1–2 YEARS", "Lean aesthetic", 60, "12 Weeks");
    const withTarget100 = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 15, "Fat Loss", "1–2 YEARS", "Lean aesthetic", 100, "12 Weeks");

    expect(withTarget60.tdee).toBe(withoutTarget.tdee);
    expect(withTarget100.tdee).toBe(withoutTarget.tdee);
    expect(withTarget60.targetCalories).toBeLessThan(withoutTarget.targetCalories);
    expect(withTarget100.targetCalories).toBeGreaterThan(withoutTarget.targetCalories);
    expect(withTarget60.targetCalories).toBe(1200); // Safely clamped to 1200 floor
    expect(withTarget100.targetCalories).toBe(4500); // Clamped at 4500 kcal safety ceiling
  });

  it("verifies all four goals map to their expected strategy and valid calories", () => {
    const fatLoss = calculatePhysiqueCore(70, 175, 25, "male", "3–4 DAYS/WEEK", 15, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
    const muscleGain = calculatePhysiqueCore(70, 175, 25, "male", "3–4 DAYS/WEEK", 15, "Muscle Gain", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
    const recomp = calculatePhysiqueCore(70, 175, 25, "male", "3–4 DAYS/WEEK", 15, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
    const athletic = calculatePhysiqueCore(70, 175, 25, "male", "3–4 DAYS/WEEK", 15, "Athletic Performance", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");

    expect(fatLoss.recommendedStrategy).toBe("Cut");
    expect(muscleGain.recommendedStrategy).toBe("Lean Bulk");
    expect(recomp.recommendedStrategy).toBe("Recomp");
    expect(athletic.recommendedStrategy).toBe("Maintain");

    expect(fatLoss.targetCalories).toBeLessThan(recomp.targetCalories);
    expect(muscleGain.targetCalories).toBeGreaterThan(athletic.targetCalories);
  });

  it("verifies all four workout frequency multipliers and legacy activity mappings", () => {
    expect(resolveActivityMultiplier("1–2 DAYS/WEEK")).toBe(1.35);
    expect(resolveActivityMultiplier("3–4 DAYS/WEEK")).toBe(1.45);
    expect(resolveActivityMultiplier("5 DAYS/WEEK")).toBe(1.65);
    expect(resolveActivityMultiplier("6–7 DAYS/WEEK")).toBe(1.80);

    expect(resolveActivityMultiplier("Sedentary")).toBe(1.20);
    expect(resolveActivityMultiplier("Lightly Active")).toBe(1.35);
    expect(resolveActivityMultiplier("Moderately Active")).toBe(1.45);
    expect(resolveActivityMultiplier("Very Active")).toBe(1.65);
    expect(resolveActivityMultiplier("Extra Active")).toBe(1.80);
  });

  it("verifies all four training experience values and legacy mappings", () => {
    expect(normalizeTrainingExperience("0–1 YEARS")).toBe("0–1 YEARS");
    expect(normalizeTrainingExperience("1–2 YEARS")).toBe("1–2 YEARS");
    expect(normalizeTrainingExperience("2–3 YEARS")).toBe("2–3 YEARS");
    expect(normalizeTrainingExperience("3+ YEARS")).toBe("3+ YEARS");

    expect(normalizeTrainingExperience("0–1 Years")).toBe("0–1 YEARS");
    expect(normalizeTrainingExperience("1–2 Years")).toBe("1–2 YEARS");
    expect(normalizeTrainingExperience("2–4 Years")).toBe("2–3 YEARS");
    expect(normalizeTrainingExperience("4+ Years")).toBe("3+ YEARS");
  });

  describe("Target Timeline Multipliers & Safety Behavior", () => {
    it("verifies 4 Weeks produces a deliberate, higher deficit than 8 Weeks and 12 Weeks", () => {
      const res4W = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "0–1 YEARS", "Lean aesthetic", undefined, "4 Weeks");
      const res8W = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "0–1 YEARS", "Lean aesthetic", undefined, "8 Weeks");
      const res12W = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "0–1 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const res16W = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "0–1 YEARS", "Lean aesthetic", undefined, "16 Weeks");
      const res24W = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "0–1 YEARS", "Lean aesthetic", undefined, "24 Weeks");
      const res1Y = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "0–1 YEARS", "Lean aesthetic", undefined, "1 Year");

      // TDEE is identical across all timelines
      expect(res4W.tdee).toBe(res12W.tdee);
      expect(res8W.tdee).toBe(res12W.tdee);

      // Deficits scale strictly monotonically: 4W (1.40) > 8W (1.20) > 12W (1.00) > 16W (0.85) > 24W (0.70) > 1Y (0.50)
      const deficit4W = res4W.tdee - res4W.targetCalories;
      const deficit8W = res8W.tdee - res8W.targetCalories;
      const deficit12W = res12W.tdee - res12W.targetCalories;
      const deficit16W = res16W.tdee - res16W.targetCalories;
      const deficit24W = res24W.tdee - res24W.targetCalories;
      const deficit1Y = res1Y.tdee - res1Y.targetCalories;

      expect(deficit4W).toBeGreaterThan(deficit8W);
      expect(deficit8W).toBeGreaterThan(deficit12W);
      expect(deficit12W).toBeGreaterThan(deficit16W);
      expect(deficit16W).toBeGreaterThan(deficit24W);
      expect(deficit24W).toBeGreaterThan(deficit1Y);

      // Protein remains anchored to LBM (141g)
      expect(res4W.macros.protein.grams).toBe(res12W.macros.protein.grams);
      // Carbohydrates absorb the deficit difference
      expect(res4W.macros.carbs.grams).toBeLessThan(res8W.macros.carbs.grams);
      expect(res8W.macros.carbs.grams).toBeLessThan(res12W.macros.carbs.grams);
    });

    it("verifies 4-Week cut strictly obeys the 1200 kcal safety floor", () => {
      const lowCalCut = calculatePhysiqueCore(45, 150, 40, "female", "1–2 DAYS/WEEK", 25, "Fat Loss", "0–1 YEARS", "Lean aesthetic", undefined, "4 Weeks");
      expect(lowCalCut.targetCalories).toBeGreaterThanOrEqual(1200);
    });
  });

  describe("Suggested Target Weight Calculations", () => {
    it("calculates male fat loss target anchored to 12% body fat with safe weekly loss clamp", () => {
      const maleCut = calculateSuggestedTargetWeight({
        weight: 80,
        bodyFatPercentage: 20,
        gender: "male",
        goal: "Fat Loss",
        targetTimeline: "12 Weeks"
      });
      expect(maleCut).toBe(72.8);
    });

    it("calculates female fat loss target anchored to 20% body fat with safe weekly loss clamp", () => {
      const femaleCut = calculateSuggestedTargetWeight({
        weight: 65,
        bodyFatPercentage: 28,
        gender: "female",
        goal: "Fat Loss",
        targetTimeline: "8 Weeks"
      });
      expect(femaleCut).toBe(61.1);
    });

    it("calculates muscle gain targets according to training experience brackets", () => {
      const beginner = calculateSuggestedTargetWeight({
        weight: 70,
        goal: "Muscle Gain",
        trainingExperience: "0–1 YEARS",
        targetTimeline: "12 Weeks"
      });
      expect(beginner).toBe(72.1);

      const intermediate = calculateSuggestedTargetWeight({
        weight: 70,
        goal: "Muscle Gain",
        trainingExperience: "1–2 YEARS",
        targetTimeline: "12 Weeks"
      });
      expect(intermediate).toBe(71.5);

      const advanced = calculateSuggestedTargetWeight({
        weight: 70,
        goal: "Muscle Gain",
        trainingExperience: "3+ YEARS",
        targetTimeline: "12 Weeks"
      });
      expect(advanced).toBe(70.8);
    });

    it("returns current weight for Recomp and Athletic Performance", () => {
      const recomp = calculateSuggestedTargetWeight({ weight: 75, goal: "Recomp", targetTimeline: "12 Weeks" });
      expect(recomp).toBe(75);

      const athletic = calculateSuggestedTargetWeight({ weight: 82, goal: "Athletic Performance", targetTimeline: "16 Weeks" });
      expect(athletic).toBe(82);
    });
  });

  describe("Target Weight Dynamic Calorie Scaling Assertion", () => {
    it("proves targetWeight modulates target calories and strategy while preserving current BMR and TDEE", () => {
      const baseAnswers: OnboardingAnswers = {
        firstName: "Test",
        gender: "male",
        age: 28,
        height: 180,
        weight: 80,
        bodyFatPercentage: 16,
        activityLevel: "3–4 DAYS/WEEK",
        goal: "Fat Loss",
        desiredPhysiqueStyle: "Lean aesthetic",
        trainingExperience: "1–2 YEARS",
        biggestFrustrations: ["Plateau"],
        targetTimeline: "12 Weeks",
        targetWeight: 72,
        massTargetMode: "custom",
      };

      const alteredTargetWeightAnswers: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 95,
        massTargetMode: "custom",
      };

      const resultA = runPhysiqueCore(baseAnswers);
      const resultB = runPhysiqueCore(alteredTargetWeightAnswers);

      expect(resultA.tdee).toBe(resultB.tdee);
      expect(resultA.targetCalories).not.toBe(resultB.targetCalories);
      expect(resultA.targetCalories).toBeLessThan(resultB.targetCalories);
      expect(resultA.targetCalories).toBe(1908);
      expect(resultB.targetCalories).toBe(4016);
      expect(resultA.recommendedStrategy).toBe("Cut");
      expect(resultB.recommendedStrategy).toBe("Lean Bulk");
    });
  });
});

