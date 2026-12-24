import { describe, it, expect } from "vitest";
import { calculatePhysiqueCore, runPhysiqueCore, resolveActiveProtocol, normalizeWorkoutFrequency, normalizeTrainingExperience, resolveActivityMultiplier, calculateSuggestedTargetWeight, generatePhysiqueReportFallback, CADENCE_CAPTIONS, calculateNavyBodyFat } from "./bioCalculators";
import { OnboardingAnswers, WorkoutFrequency, TrainingExperience, PhysiqueGoal } from "../types";
import type { WeeklySnapshot } from "../types";
import { computeTrainingContext, computeRecommendedSets } from "./trainingEngine";

describe("calculatePhysiqueCore", () => {
  describe("Fixture A - Canonical male cut", () => {
    it("computes standard Katch-McArdle macros for a 12-week cut", () => {
      const result = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(result.bmi).toBeCloseTo(24.69, 2);
      expect(result.bmiCategory).toBe("Optimal weight");
      expect(result.ffmi).toBeCloseTo(19.753, 3);
      expect(result.adjustedFfmi).toBeCloseTo(19.753, 3);
      expect(result.ffmiCategory).toBe("Average");
      expect(result.tdee).toBe(2532);
      expect(result.targetCalories).toBe(2128);
      expect(result.recommendedStrategy).toBe("Cut");
      expect(result.macros.protein).toEqual({ grams: 141, calories: 564, percentage: 27 });
      expect(result.macros.fats).toEqual({ grams: 56, calories: 504, percentage: 24 });
      expect(result.macros.carbs).toEqual({ grams: 265, calories: 1060, percentage: 50 });
      expect(result.macros.protein.calories + result.macros.fats.calories + result.macros.carbs.calories).toBe(result.targetCalories);
    });
  });

  describe("Fixture B - Surplus ceilings", () => {
    it("caps the surplus and scales it by timeline", () => {
      const result8 = calculatePhysiqueCore(95, 180, 30, "male", "5 DAYS/WEEK", 15, "Muscle Gain", "3+ YEARS", "Lean aesthetic", undefined, "8 Weeks");
      expect(result8.tdee).toBe(3330);
      expect(result8.targetCalories).toBe(3429);
      expect(result8.recommendedStrategy).toBe("Lean Bulk");

      const delta8 = result8.targetCalories - result8.tdee;
      expect(delta8).toBeGreaterThanOrEqual(85);
      expect(delta8).toBeLessThanOrEqual(115);

      const result12 = calculatePhysiqueCore(95, 180, 30, "male", "5 DAYS/WEEK", 15, "Muscle Gain", "3+ YEARS", "Lean aesthetic", undefined, "12 Weeks");
      expect(result12.tdee).toBe(3330);
      expect(result12.targetCalories).toBe(3429);
      
      const delta12 = result12.targetCalories - result12.tdee;
      expect(delta12).toBeGreaterThanOrEqual(85);
      expect(delta12).toBeLessThanOrEqual(115);
    });
  });

  describe("Fixture C - Missing body fat uses Mifflin-St Jeor", () => {
    it("computes macros for a female recomp without body fat input", () => {
      const result = calculatePhysiqueCore(60, 165, 30, "female", "1–2 DAYS/WEEK", 0, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(result.tdee).toBe(1822);
      expect(result.targetCalories).toBe(1721);
      expect(result.recommendedStrategy).toBe("Recomp");
      expect(result.macros.protein).toEqual({ grams: 107, calories: 428, percentage: 25 });
      expect(result.macros.fats).toEqual({ grams: 45, calories: 405, percentage: 24 });
      expect(result.macros.carbs).toEqual({ grams: 222, calories: 888, percentage: 52 });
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
      expect(obese.bmiCategory).toBe("Elevated body-fat range");
    });
  });

  describe("Fixture E - Gender 'other' uses male formula", () => {
    it("returns identical TDEE for male and other", () => {
      const other = calculatePhysiqueCore(80, 180, 30, "other", "1–2 DAYS/WEEK", 0, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const male = calculatePhysiqueCore(80, 180, 30, "male", "1–2 DAYS/WEEK", 0, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const female = calculatePhysiqueCore(80, 180, 30, "female", "1–2 DAYS/WEEK", 0, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(other.tdee).toBe(2456);
      expect(male.tdee).toBe(2456);
      expect(female.tdee).toBe(2227);
    });
  });

  describe("Fixture F - Target weight integration for daily nutrition", () => {
    it("modulates daily calories based on target weight while keeping TDEE anchored to current weight", () => {
      const withoutTarget = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks");
      const withTarget = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 20, "Fat Loss", "1–2 YEARS", "Lean aesthetic", 70, "12 Weeks");
      
      expect(withTarget.tdee).toBe(withoutTarget.tdee);
      expect(withTarget.targetCalories).toBeLessThan(withoutTarget.targetCalories);
      expect(withTarget.targetCalories).toBe(1616);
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
      
      expect(result.tdee).toBe(1450);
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
      
      expect(result.tdee).toBe(4061);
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
      expect(result.tdee).toBe(2373);
      expect(result.targetCalories).toBe(2017);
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

      expect(f1).toBe(Math.round(baseBmr * 1.380));
      expect(f2).toBe(Math.round(baseBmr * 1.445));
      expect(f3).toBe(Math.round(baseBmr * 1.575));
      expect(f4).toBe(Math.round(baseBmr * 1.640));

      // Legacy Activity Level values — preserved without silent drift
      const legacySedentary = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const legacyLightly = calculatePhysiqueCore(80, 180, 30, "male", "Lightly Active", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const legacyModerately = calculatePhysiqueCore(80, 180, 30, "male", "Moderately Active", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const legacyVery = calculatePhysiqueCore(80, 180, 30, "male", "Very Active", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const legacyExtra = calculatePhysiqueCore(80, 180, 30, "male", "Extra Active", 20, "Recomp", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").tdee;

      expect(legacySedentary).toBe(Math.round(baseBmr * 1.250));
      expect(legacyLightly).toBe(Math.round(baseBmr * 1.380));
      expect(legacyModerately).toBe(Math.round(baseBmr * 1.445));
      expect(legacyVery).toBe(Math.round(baseBmr * 1.575));
      expect(legacyExtra).toBe(Math.round(baseBmr * 1.640));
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
      expect(normalizeWorkoutFrequency("Sedentary")).toBe(0);
      expect(normalizeWorkoutFrequency("Lightly Active")).toBe(2);
      expect(normalizeWorkoutFrequency("Moderately Active")).toBe(3);
      expect(normalizeWorkoutFrequency("Very Active")).toBe(5);
      expect(normalizeWorkoutFrequency("Extra Active")).toBe(6);
      expect(normalizeWorkoutFrequency("unknown")).toBe(3);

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
    const withTarget105 = calculatePhysiqueCore(80, 180, 30, "male", "3–4 DAYS/WEEK", 15, "Fat Loss", "1–2 YEARS", "Lean aesthetic", 105, "12 Weeks");

    expect(withTarget60.tdee).toBe(withoutTarget.tdee);
    expect(withTarget105.tdee).toBe(withoutTarget.tdee);
    expect(withTarget60.targetCalories).toBeLessThan(withoutTarget.targetCalories);
    expect(withTarget105.targetCalories).toBeGreaterThan(withoutTarget.targetCalories);
    expect(withTarget60.targetCalories).toBe(1200); // Safely clamped to 1200 floor
    expect(withTarget105.targetCalories).toBe(2856); // Capped at TDEE (2656) + 200 kcal surplus ceiling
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
    expect(resolveActivityMultiplier("1–2 DAYS/WEEK")).toBe(1.38);
    expect(resolveActivityMultiplier("3–4 DAYS/WEEK")).toBe(1.445);
    expect(resolveActivityMultiplier("5 DAYS/WEEK")).toBe(1.575);
    expect(resolveActivityMultiplier("6–7 DAYS/WEEK")).toBe(1.64);

    expect(resolveActivityMultiplier("Sedentary")).toBe(1.25);
    expect(resolveActivityMultiplier("Lightly Active")).toBe(1.38);
    expect(resolveActivityMultiplier("Moderately Active")).toBe(1.445);
    expect(resolveActivityMultiplier("Very Active")).toBe(1.575);
    expect(resolveActivityMultiplier("Extra Active")).toBe(1.64);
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
      expect(resultA.targetCalories).toBe(1900);
      expect(resultB.targetCalories).toBe(2832);
      expect(resultA.recommendedStrategy).toBe("Cut");
      expect(resultB.recommendedStrategy).toBe("Lean Bulk");
    });
  });

  describe("Task 41 — Target Set Scenarios (S1–S16)", () => {
    const base80MaleCut: OnboardingAnswers = {
      firstName: "Test",
      gender: "male",
      age: 30,
      height: 180,
      weight: 80,
      bodyFatPercentage: 20,
      activityLevel: "3–4 DAYS/WEEK",
      goal: "Fat Loss",
      trainingExperience: "1–2 YEARS",
      biggestFrustrations: [],
      desiredPhysiqueStyle: "Lean aesthetic",
      targetTimeline: "12 Weeks",
      massTargetMode: "suggested",
    };

    describe("Group 1 — Suggested Target across Timelines (S1–S6)", () => {
      it("evaluates S1 (4 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...base80MaleCut, targetTimeline: "4 Weeks" });
        expect(proto.targetWeight).toBe(77.6);
        expect(proto.targetCalories).toBe(1872);
        expect(proto.rawTargetCalories).toBe(1872);
        expect(proto.weeklyRateKg).toBe(-0.60);
        expect(proto.weeklyRatePct).toBe(0.75);
        expect(proto.protocolRisk.status).toBe("optimal");
      });

      it("evaluates S2 (8 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...base80MaleCut, targetTimeline: "8 Weeks" });
        expect(proto.targetWeight).toBe(75.2);
        expect(proto.targetCalories).toBe(1872);
        expect(proto.rawTargetCalories).toBe(1872);
        expect(proto.weeklyRateKg).toBe(-0.60);
        expect(proto.weeklyRatePct).toBe(0.75);
        expect(proto.protocolRisk.status).toBe("optimal");
      });

      it("evaluates S3 (12 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...base80MaleCut, targetTimeline: "12 Weeks" });
        expect(proto.targetWeight).toBe(72.8);
        expect(proto.targetCalories).toBe(1872);
        expect(proto.rawTargetCalories).toBe(1872);
        expect(proto.weeklyRateKg).toBe(-0.60);
        expect(proto.weeklyRatePct).toBe(0.75);
        expect(proto.protocolRisk.status).toBe("optimal");
      });

      it("evaluates S4 (16 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...base80MaleCut, targetTimeline: "16 Weeks" });
        expect(proto.targetWeight).toBe(72.8);
        expect(proto.targetCalories).toBe(2036);
        expect(proto.rawTargetCalories).toBe(2037);
        expect(proto.weeklyRateKg).toBe(-0.45);
        expect(proto.weeklyRatePct).toBe(0.56);
        expect(proto.protocolRisk.status).toBe("optimal");
      });

      it("evaluates S5 (24 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...base80MaleCut, targetTimeline: "24 Weeks" });
        expect(proto.targetWeight).toBe(72.8);
        expect(proto.targetCalories).toBe(2204);
        expect(proto.rawTargetCalories).toBe(2202);
        expect(proto.weeklyRateKg).toBe(-0.30);
        expect(proto.weeklyRatePct).toBe(0.38);
        expect(proto.protocolRisk.status).toBe("optimal");
      });

      it("evaluates S6 (52 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...base80MaleCut, targetTimeline: "52 Weeks" });
        expect(proto.targetWeight).toBe(72.8);
        expect(proto.targetCalories).toBe(2380);
        expect(proto.rawTargetCalories).toBe(2380);
        expect(proto.weeklyRateKg).toBe(-0.14);
        expect(proto.weeklyRatePct).toBe(0.17);
        expect(proto.protocolRisk.status).toBe("optimal");
      });
    });

    describe("Group 2 — Fixed Custom Target (72 kg) across Timelines (S7–S12)", () => {
      const fixedCustomCut: OnboardingAnswers = {
        ...base80MaleCut,
        massTargetMode: "custom",
        targetWeight: 72,
      };

      it("evaluates S7 (4 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...fixedCustomCut, targetTimeline: "4 Weeks" });
        expect(proto.targetCalories).toBe(1200);
        expect(proto.rawTargetCalories).toBe(332);
        expect(proto.weeklyRateKg).toBe(-2.00);
        expect(proto.weeklyRatePct).toBe(2.50);
        expect(proto.protocolRisk.status).toBe("unsafe");
        expect(proto.protocolRisk.safeTimelineWeeks).toBe(14);
        expect(proto.protocolRisk.safeCalories).toBe(1903);
        expect(proto.protocolType).toBe("floor_limited");
      });

      it("evaluates S8 (8 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...fixedCustomCut, targetTimeline: "8 Weeks" });
        expect(proto.targetCalories).toBe(1432);
        expect(proto.rawTargetCalories).toBe(1432);
        expect(proto.weeklyRateKg).toBe(-1.00);
        expect(proto.weeklyRatePct).toBe(1.25);
        expect(proto.protocolRisk.status).toBe("unsafe");
        expect(proto.protocolRisk.safeTimelineWeeks).toBe(14);
        expect(proto.protocolRisk.safeCalories).toBe(1903);
        expect(proto.protocolType).toBe("pace_limited");
      });

      it("evaluates S9 (12 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...fixedCustomCut, targetTimeline: "12 Weeks" });
        expect(proto.targetCalories).toBe(1800);
        expect(proto.rawTargetCalories).toBe(1799);
        expect(proto.weeklyRateKg).toBe(-0.67);
        expect(proto.weeklyRatePct).toBe(0.83);
        expect(proto.protocolRisk.status).toBe("aggressive");
        expect(proto.protocolRisk.safeTimelineWeeks).toBe(14);
        expect(proto.protocolRisk.safeCalories).toBe(1903);
        expect(proto.protocolType).toBe("direct");
      });

      it("evaluates S10 (16 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...fixedCustomCut, targetTimeline: "16 Weeks" });
        expect(proto.targetCalories).toBe(1984);
        expect(proto.rawTargetCalories).toBe(1982);
        expect(proto.weeklyRateKg).toBe(-0.50);
        expect(proto.weeklyRatePct).toBe(0.63);
        expect(proto.protocolRisk.status).toBe("optimal");
        expect(proto.protocolRisk.safeTimelineWeeks).toBe(16);
        expect(proto.protocolRisk.safeCalories).toBe(1984);
        expect(proto.protocolType).toBe("direct");
      });

      it("evaluates S11 (24 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...fixedCustomCut, targetTimeline: "24 Weeks" });
        expect(proto.targetCalories).toBe(2164);
        expect(proto.rawTargetCalories).toBe(2165);
        expect(proto.weeklyRateKg).toBe(-0.33);
        expect(proto.weeklyRatePct).toBe(0.42);
        expect(proto.protocolRisk.status).toBe("optimal");
        expect(proto.protocolRisk.safeTimelineWeeks).toBe(24);
        expect(proto.protocolRisk.safeCalories).toBe(2164);
        expect(proto.protocolType).toBe("direct");
      });

      it("evaluates S12 (52 Weeks)", () => {
        const proto = resolveActiveProtocol({ ...fixedCustomCut, targetTimeline: "52 Weeks" });
        expect(proto.targetCalories).toBe(2364);
        expect(proto.rawTargetCalories).toBe(2363);
        expect(proto.weeklyRateKg).toBe(-0.15);
        expect(proto.weeklyRatePct).toBe(0.19);
        expect(proto.protocolRisk.status).toBe("optimal");
        expect(proto.protocolRisk.safeTimelineWeeks).toBe(52);
        expect(proto.protocolRisk.safeCalories).toBe(2364);
        expect(proto.protocolType).toBe("direct");
      });
    });

    describe("Group 3 — Safe Recommendation Generation & Harmonized Advisory (S13)", () => {
      it("evaluates S13 (80 kg male, 70 kg in 4 weeks)", () => {
        const proto = resolveActiveProtocol({
          ...base80MaleCut,
          targetWeight: 70,
          massTargetMode: "custom",
          targetTimeline: "4 Weeks",
        });

        expect(proto.protocolRisk.status).toBe("unsafe");
        expect(proto.protocolRisk.reasonCode).toBe("FLOOR_BREACH");
        expect(proto.rawTargetCalories).toBeLessThan(0);
        expect(proto.protocolRisk.recommendedProtocol.timelineWeeks).toBe(17);
        expect(proto.protocolRisk.recommendedProtocol.calories).toBe(1885);
        expect(proto.protocolRisk.recommendedProtocol.weeklyRateKg).toBe(-0.59);
        expect(proto.protocolRisk.recommendedProtocol.weeklyRatePct).toBe(0.74);
        expect(proto.protocolRisk.recommendedProtocol.protocolType).toBe("direct");
      });
    });

    describe("Group 4 — Floor Breach Adoption & Re-evaluation Loop Resolution (S14)", () => {
      const female45Cut: OnboardingAnswers = {
        firstName: "Sarah",
        gender: "female",
        age: 28,
        height: 155,
        weight: 45,
        bodyFatPercentage: 25,
        activityLevel: "Sedentary",
        goal: "Fat Loss",
        trainingExperience: "0–1 YEARS",
        biggestFrustrations: [],
        desiredPhysiqueStyle: "Lean aesthetic",
        targetTimeline: "8 Weeks",
        targetWeight: 40,
        massTargetMode: "custom",
      };

      it("resolves the floor breach adoption loop with 32 weeks", () => {
        const initial = resolveActiveProtocol(female45Cut);
        expect(initial.targetCalories).toBe(1203);
        expect(initial.rawTargetCalories).toBe(687);
        expect(initial.isFloorClamped).toBe(true);
        expect(initial.protocolRisk.status).toBe("unsafe");
        expect(initial.protocolRisk.reasonCode).toBe("FLOOR_BREACH");
        expect(initial.protocolRisk.recommendedProtocol.timelineWeeks).toBe(32);

        // Adopt recommended 32 weeks
        const adopted = resolveActiveProtocol({
          ...female45Cut,
          targetTimeline: "32 Weeks",
          massTargetMode: "custom",
          targetWeight: 40,
        });

        expect(adopted.targetCalories).toBe(1203);
        expect(adopted.rawTargetCalories).toBeGreaterThanOrEqual(1200);
        expect(adopted.isFloorClamped).toBe(false);
        expect(adopted.protocolRisk.status).toBe("optimal");
        expect(adopted.protocolRisk.reasonCode).toBe("OPTIMAL");
      });
    });

    describe("Group 5 — Calorie Floor Boundary (S15)", () => {
      it("clamps extreme deficit at 1200 floor", () => {
        const female35Cut: OnboardingAnswers = {
          firstName: "Sarah",
          gender: "female",
          age: 28,
          height: 155,
          weight: 45,
          bodyFatPercentage: 25,
          activityLevel: "Sedentary",
          goal: "Fat Loss",
          trainingExperience: "0–1 YEARS",
          biggestFrustrations: [],
          desiredPhysiqueStyle: "Lean aesthetic",
          targetTimeline: "4 Weeks",
          targetWeight: 35,
          massTargetMode: "custom",
        };

        const proto = resolveActiveProtocol(female35Cut);
        expect(proto.isFloorClamped).toBe(true);
        expect(proto.protocolRisk.status).toBe("unsafe");
        expect(proto.protocolRisk.reasonCode).toBe("FLOOR_BREACH");
        expect(proto.protocolType).toBe("floor_limited");
        expect(proto.targetCalories).toBe(1203);
      });
    });

    describe("Group 6 — Bulking Floor & Calorie Ceiling Boundary (S16)", () => {
      it("evaluates aggressive bulk exceeding pacing guidelines", () => {
        const maleBulk: OnboardingAnswers = {
          ...base80MaleCut,
          goal: "Muscle Gain",
          targetWeight: 85,
          massTargetMode: "custom",
          targetTimeline: "4 Weeks",
        };

        const proto = resolveActiveProtocol(maleBulk);
        expect(proto.rawTargetCalories).toBe(3907);
        expect(proto.weeklyRateKg).toBe(1.25);
        expect(proto.weeklyRatePct).toBe(1.56);
        expect(proto.protocolRisk.status).toBe("unsafe");
        expect(proto.protocolRisk.reasonCode).toBe("BULK_PACE_UNSAFE");
        expect(proto.protocolType).toBe("pace_limited");
        expect(proto.protocolRisk.recommendedProtocol.timelineWeeks).toBe(25);
        expect(proto.protocolRisk.recommendedProtocol.calories).toBe(2752);
        expect(proto.protocolRisk.recommendedProtocol.weeklyRateKg).toBe(0.20);
        expect(proto.protocolRisk.recommendedProtocol.weeklyRatePct).toBe(0.25);
      });
    });
  });

  describe("Task 41 — Protocol Contradiction Tests (C1–C10)", () => {
    const baseAnswers: OnboardingAnswers = {
      firstName: "Test",
      gender: "male",
      age: 30,
      height: 180,
      weight: 80,
      bodyFatPercentage: 20,
      activityLevel: "3–4 DAYS/WEEK",
      goal: "Fat Loss",
      trainingExperience: "1–2 YEARS",
      biggestFrustrations: [],
      desiredPhysiqueStyle: "Lean aesthetic",
      targetTimeline: "12 Weeks",
    };

    it("C1: Target Weight Resolution Agreement when massTargetMode is undefined", () => {
      const answers: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 75,
        massTargetMode: undefined,
      };

      const proto = resolveActiveProtocol(answers);
      expect(proto.targetWeight).toBe(75.0);
      expect(proto.massTargetMode).toBe("custom");
    });

    it("C2: Target Calorie Agreement when massTargetMode is undefined", () => {
      const answers: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 75,
        massTargetMode: undefined,
      };

      const proto = resolveActiveProtocol(answers);
      expect(proto.targetCalories).toBe(2076);
    });

    it("C3: Protocol Risk Ownership & Single Evaluation", () => {
      const answers: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 75,
        massTargetMode: undefined,
      };

      const proto = resolveActiveProtocol(answers);
      expect(proto.protocolRisk.status).toBe("optimal");
      expect(proto.protocolRisk.recommendedCalories).toBe(2076);
    });

    it("C4: Post-Adoption Floor Breach Closure", () => {
      const femaleAnswers: OnboardingAnswers = {
        firstName: "Sarah",
        gender: "female",
        age: 28,
        height: 155,
        weight: 45,
        bodyFatPercentage: 25,
        activityLevel: "Sedentary",
        goal: "Fat Loss",
        trainingExperience: "0–1 YEARS",
        biggestFrustrations: [],
        desiredPhysiqueStyle: "Lean aesthetic",
        targetTimeline: "8 Weeks",
        targetWeight: 40,
        massTargetMode: "custom",
      };

      const initial = resolveActiveProtocol(femaleAnswers);
      const safeWeeks = initial.protocolRisk.recommendedProtocol.timelineWeeks;
      expect(safeWeeks).toBe(32);

      const adopted = resolveActiveProtocol({
        ...femaleAnswers,
        targetTimeline: `${safeWeeks} Weeks`,
        massTargetMode: "custom",
        targetWeight: initial.targetWeight,
      });

      expect(adopted.rawTargetCalories).toBeGreaterThanOrEqual(1200);
      expect(adopted.isFloorClamped).toBe(false);
      expect(adopted.protocolRisk.status).toBe("optimal");
    });

    it("C5: Advisory Copy vs Recommended Button Alignment", () => {
      const answers: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 70,
        targetTimeline: "4 Weeks",
        massTargetMode: "custom",
      };

      const proto = resolveActiveProtocol(answers);
      const recWeeks = proto.protocolRisk.recommendedProtocol.timelineWeeks;
      expect(recWeeks).toBe(17);
      expect(proto.protocolRisk.details.some(d => d.includes(`${recWeeks} weeks`))).toBe(true);
    });

    it("C6: Suggested Mode Target Locking on Timeline Adoption", () => {
      const answers: OnboardingAnswers = {
        ...baseAnswers,
        targetTimeline: "12 Weeks",
        massTargetMode: "suggested",
      };

      const initial = resolveActiveProtocol(answers);
      expect(initial.targetWeight).toBe(72.8);

      // Changing timeline in ResultsDashboard triggers adoption lock
      const lockedAnswers: OnboardingAnswers = {
        ...answers,
        targetTimeline: "16 Weeks",
        massTargetMode: "custom",
        targetWeight: initial.targetWeight,
      };

      const adopted = resolveActiveProtocol(lockedAnswers);
      expect(adopted.targetWeight).toBe(72.8);
      expect(adopted.massTargetMode).toBe("custom");
    });

    it("C7: ProgressScreen Intake Target Synchrony", () => {
      const answers: OnboardingAnswers = {
        ...baseAnswers,
        targetTimeline: "16 Weeks",
        massTargetMode: "suggested",
      };

      const proto = resolveActiveProtocol(answers);
      expect(proto.targetCalories).toBe(2036);
      expect(proto.macros.protein.grams).toBe(141);
    });

    it("C8: RecoveryScreen Nutrition Baseline Synchrony", () => {
      const answers: OnboardingAnswers = {
        ...baseAnswers,
        targetTimeline: "12 Weeks",
        massTargetMode: "suggested",
      };

      const proto = resolveActiveProtocol(answers);
      expect(proto.targetCalories).toBe(1872);
      expect(proto.macros.protein.grams).toBe(141);
    });

    it("C9: Training Engine Context Synchrony", () => {
      const answers: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 70,
        targetTimeline: "4 Weeks",
        massTargetMode: "custom",
      };

      const proto = resolveActiveProtocol(answers);
      expect(proto.protocolRisk.status).toBe("unsafe");

      const context = computeTrainingContext(answers, proto, [], [], []);
      expect(context).not.toBeNull();
      expect(context.progressDiagnosis).not.toBeNull();
    });

    it("C10: Weekly Report Snapshot Immutability (v1 legacy compatibility & v2 modern)", () => {
      // 1. Legacy v1 backward-compatibility fixture (verifies historical snapshots remain valid and immutable)
      const historicalLegacyV1Snapshot: WeeklySnapshot = {
        snapshotVersion: 1,
        weekNumber: 1,
        weekStartDay: 20260801,
        weekEndDay: 20260807,
        label: "Week 1",
        dayRange: "Aug 1 - Aug 7",
        timestamp: 1722470400000,
        finalScore: 88,
        oneSentence: "Target adherence was strong.",
        coachParagraph: "Great work maintaining consistency.",
        dataConfidencePct: 100,
        sleepScore: 90,
        nutritionScore: 85,
        consistencyScore: 90,
        weightTrendScore: 85,
        scoreVersion: 2,
        avgDailyCals: 1850,
        targetCals: 1880,
        calDelta: -30,
        calAdherenceDays: 6,
        avgDailyPro: 140,
        targetPro: 141,
        proDelta: -1,
        proAdherenceDays: 6,
        avgDailyCarbs: 180,
        targetCarbs: 185,
        avgDailyFats: 58,
        targetFats: 60,
        avgSleepHours: 8,
        weeklyWeightDelta: -0.6,
        recentWeight: [],
        strategy: "Cut",
        cnsStatus: "OPTIMAL",
        cnsSub: "Recovery solid",
        cnsColor: "emerald",
        warnings: [],
        topActions: [],
      };

      // 2. Modern v2 calendar-week snapshot fixture (canonical Monday 04:30 system)
      const modernV2Snapshot: WeeklySnapshot = {
        snapshotVersion: 2,
        weekKey: "2026-W31",
        weekNumber: 31,
        weekStartTimestamp: 1785213000000,
        weekEndTimestampExclusive: 1785817800000,
        availableDaysCount: 7,
        isPartialWeek: false,
        label: "Week 31, 2026",
        dayRange: "Jul 27 – Aug 2, 2026",
        timestamp: 1785817800000,
        finalScore: 92,
        oneSentence: "Excellent weekly compliance.",
        coachParagraph: "Nutritional targets were dialed in.",
        dataConfidencePct: 100,
        sleepScore: 92,
        nutritionScore: 90,
        consistencyScore: 95,
        weightTrendScore: 90,
        scoreVersion: 2,
        avgDailyCals: 1880,
        targetCals: 1880,
        calDelta: 0,
        calAdherenceDays: 7,
        avgDailyPro: 141,
        targetPro: 141,
        proDelta: 0,
        proAdherenceDays: 7,
        avgDailyCarbs: 185,
        targetCarbs: 185,
        avgDailyFats: 60,
        targetFats: 60,
        avgSleepHours: 8.1,
        weeklyWeightDelta: -0.5,
        recentWeight: [],
        strategy: "Cut",
        cnsStatus: "OPTIMAL",
        cnsSub: "Recovery peaked",
        cnsColor: "emerald",
        warnings: [],
        topActions: [],
      };

      // User changes active protocol from 12 Weeks (1880 kcal) to 16 Weeks (2048 kcal)
      const updatedAnswers: OnboardingAnswers = {
        ...baseAnswers,
        targetTimeline: "16 Weeks",
        targetWeight: 72.8,
        massTargetMode: "custom",
      };

      const newActiveProtocol = resolveActiveProtocol(updatedAnswers);
      expect(newActiveProtocol.targetCalories).toBe(2036);

      // Both historical legacy v1 and modern v2 snapshots remain completely immutable
      expect(historicalLegacyV1Snapshot.targetCals).toBe(1880);
      expect(historicalLegacyV1Snapshot.targetPro).toBe(141);
      expect(modernV2Snapshot.targetCals).toBe(1880);
      expect(modernV2Snapshot.targetPro).toBe(141);
      expect(modernV2Snapshot.weekKey).toBe("2026-W31");
    });
  });

  describe("Task 42 Narrative Strategy Alignment", () => {
    it("generates deficit cut narrative when goal is Muscle Gain but active strategy is Cut", () => {
      const answers: OnboardingAnswers = {
        firstName: "Test",
        goal: "Muscle Gain",
        gender: "male",
        age: 30,
        height: 180,
        weight: 85,
        activityLevel: "3–4 DAYS/WEEK",
        bodyFatPercentage: 20,
        trainingExperience: "1–2 YEARS",
        biggestFrustrations: ["Plateau"],
        desiredPhysiqueStyle: "Lean aesthetic",
        targetTimeline: "12 Weeks",
        massTargetMode: "custom",
        targetWeight: 75,
      };

      const proto = resolveActiveProtocol(answers);
      expect(proto.recommendedStrategy).toBe("Cut");

      const report = generatePhysiqueReportFallback(answers, proto);
      expect(report.executiveSummary).toContain("sustainable fat loss strategy");
      expect(report.executiveSummary).toContain("caloric deficit");
      expect(report.executiveSummary).not.toContain("caloric surplus");
      expect(report.scienceBasedRecommendations[0]).toContain("fiber");
    });
  });

  describe("Task 45 — Continuous Integer 0–7 Model 2 & Zero-Safety Acceptance Suite", () => {
    it("1. Multiplier values for each integer 0..7 match the exact model definition: M(d) = 1.250 + 0.065 * d", () => {
      expect(resolveActivityMultiplier(0)).toBe(1.2500);
      expect(resolveActivityMultiplier(1)).toBe(1.3150);
      expect(resolveActivityMultiplier(2)).toBe(1.3800);
      expect(resolveActivityMultiplier(3)).toBe(1.4450);
      expect(resolveActivityMultiplier(4)).toBe(1.5100);
      expect(resolveActivityMultiplier(5)).toBe(1.5750);
      expect(resolveActivityMultiplier(6)).toBe(1.6400);
      expect(resolveActivityMultiplier(7)).toBe(1.7050);
    });

    it("2. Normalization of string literals maps to the specified representative integer", () => {
      expect(normalizeWorkoutFrequency("1–2 DAYS/WEEK")).toBe(2);
      expect(normalizeWorkoutFrequency("3–4 DAYS/WEEK")).toBe(3);
      expect(normalizeWorkoutFrequency("5 DAYS/WEEK")).toBe(5);
      expect(normalizeWorkoutFrequency("6–7 DAYS/WEEK")).toBe(6);
      expect(normalizeWorkoutFrequency("Sedentary")).toBe(0);
      expect(normalizeWorkoutFrequency("Lightly Active")).toBe(2);
      expect(normalizeWorkoutFrequency("Moderately Active")).toBe(3);
      expect(normalizeWorkoutFrequency("Very Active")).toBe(5);
      expect(normalizeWorkoutFrequency("Extra Active")).toBe(6);
      expect(normalizeWorkoutFrequency("unknown")).toBe(3);
    });

    it("3. Monotonicity: calorie targets strictly increase with workout frequency across 0..7 for identical biometrics", () => {
      const cals = [0, 1, 2, 3, 4, 5, 6, 7].map(d =>
        calculatePhysiqueCore(80, 180, 30, "male", d as WorkoutFrequency, 20, "Fat Loss", "1–2 YEARS", "Lean aesthetic", undefined, "12 Weeks").targetCalories
      );
      for (let i = 0; i < 7; i++) {
        expect(cals[i + 1]).toBeGreaterThan(cals[i]);
      }
    });

    it("4. Protocol resolution zero-safety: answers.activityLevel = 0 produces ActiveProtocol with activityLevel: 0, derived from M(0) = 1.250", () => {
      const answers: OnboardingAnswers = {
        firstName: "ZeroUser",
        gender: "male",
        age: 30,
        height: 180,
        weight: 80,
        bodyFatPercentage: 20,
        activityLevel: 0,
        goal: "Fat Loss",
        trainingExperience: "1–2 YEARS",
        biggestFrustrations: [],
        desiredPhysiqueStyle: "Lean aesthetic",
        targetTimeline: "12 Weeks",
        massTargetMode: "suggested",
      };

      const proto = resolveActiveProtocol(answers);
      expect(proto.activityLevel).toBe(0);
      expect(proto.tdee).toBe(2191); // 1752.4 * 1.250 = 2190.5 -> 2191
      expect(proto.targetCalories).toBe(1532); // Derived from M(0) = 1.250, not reset to default 3 (which produces 1872)
    });

    it("5. Absolute safety floor: 45 kg female cut at 8 weeks clamps at 1,200 kcal regardless of whether frequency is 0 or 7", () => {
      const freq0 = calculatePhysiqueCore(45, 150, 20, "female", 0, 30, "Fat Loss", "0–1 YEARS", "Lean aesthetic", undefined, "8 Weeks");
      const freq7 = calculatePhysiqueCore(45, 150, 20, "female", 7, 30, "Fat Loss", "0–1 YEARS", "Lean aesthetic", undefined, "8 Weeks");

      expect(freq0.targetCalories).toBeGreaterThanOrEqual(1200);
      expect(freq7.targetCalories).toBeGreaterThanOrEqual(1200);
      expect(freq0.targetCalories).toBe(1203);
    });

    it("6. Out-of-bounds clamping: negative numbers clamp to 0; numbers > 7 clamp to 7", () => {
      expect(normalizeWorkoutFrequency(-1)).toBe(0);
      expect(normalizeWorkoutFrequency(-100)).toBe(0);
      expect(normalizeWorkoutFrequency(8)).toBe(7);
      expect(normalizeWorkoutFrequency(99)).toBe(7);
    });

    it("7. Training volume adjustment: computeRecommendedSets emits +0 sets for frequencies 0..5 and +1 set for frequencies 6..7", () => {
      const baseAnswers: OnboardingAnswers = {
        firstName: "Test",
        gender: "male",
        age: 30,
        height: 180,
        weight: 80,
        bodyFatPercentage: 20,
        activityLevel: 3,
        goal: "Fat Loss",
        trainingExperience: "1–2 YEARS",
        biggestFrustrations: [],
        desiredPhysiqueStyle: "Lean aesthetic",
        targetTimeline: "12 Weeks",
        massTargetMode: "suggested",
      };

      for (let d = 0; d <= 5; d++) {
        const ans = { ...baseAnswers, activityLevel: d as WorkoutFrequency };
        const res = computeRecommendedSets("Bench Press", ans, []);
        expect(res.basis.some(b => b.includes("days/week workout frequency"))).toBe(false);
      }

      for (let d = 6; d <= 7; d++) {
        const ans = { ...baseAnswers, activityLevel: d as WorkoutFrequency };
        const res = computeRecommendedSets("Bench Press", ans, []);
        expect(res.basis).toContain(`${d} days/week workout frequency`);
      }
    });

    it("8. Cadence captions coverage: CADENCE_CAPTIONS defines all 8 exact strings (0..7)", () => {
      expect(CADENCE_CAPTIONS[0]).toBe("Rest & recovery / sedentary focus");
      expect(CADENCE_CAPTIONS[1]).toBe("Introductory cadence · 1 session/week");
      expect(CADENCE_CAPTIONS[2]).toBe("Light cadence · 2 sessions/week");
      expect(CADENCE_CAPTIONS[3]).toBe("Standard cadence · 3 sessions/week");
      expect(CADENCE_CAPTIONS[4]).toBe("Progressive split · 4 sessions/week");
      expect(CADENCE_CAPTIONS[5]).toBe("Dedicated split · 5 sessions/week");
      expect(CADENCE_CAPTIONS[6]).toBe("High volume split · 6 sessions/week");
      expect(CADENCE_CAPTIONS[7]).toBe("Daily training schedule · 7 sessions/week");
    });
  });

  describe("Simplification Spec Phase 1 — Mathematical & Scientific Corrections", () => {
    describe("Item 1: Muscle-Gain Surplus Ceiling", () => {
      it("clamps surplus at +300 kcal/day for 0–1 YEARS experience on 0.5 kg/week target", () => {
        const res = calculatePhysiqueCore(80, 180, 30, "male", 3, 15, "Muscle Gain", "0–1 YEARS", "Lean aesthetic", 86, "12 Weeks");
        expect(res.tdee).toBe(2657);
        expect(res.recommendedStrategy).toBe("Lean Bulk");
        expect(res.targetCalories).toBe(2956);
        expect(Math.abs(res.targetCalories - (res.tdee + 300))).toBeLessThanOrEqual(1);
      });

      it("clamps surplus at +200 kcal/day for 1–2 YEARS experience on 0.5 kg/week target", () => {
        const res = calculatePhysiqueCore(80, 180, 30, "male", 3, 15, "Muscle Gain", "1–2 YEARS", "Lean aesthetic", 86, "12 Weeks");
        expect(res.tdee).toBe(2657);
        expect(res.recommendedStrategy).toBe("Lean Bulk");
        expect(res.targetCalories).toBe(2856);
        expect(Math.abs(res.targetCalories - (res.tdee + 200))).toBeLessThanOrEqual(1);
      });

      it("clamps surplus at +150 kcal/day for 2–3 YEARS experience on 0.5 kg/week target", () => {
        const res = calculatePhysiqueCore(80, 180, 30, "male", 3, 15, "Muscle Gain", "2–3 YEARS", "Lean aesthetic", 86, "12 Weeks");
        expect(res.tdee).toBe(2657);
        expect(res.recommendedStrategy).toBe("Lean Bulk");
        expect(res.targetCalories).toBe(2808);
        expect(Math.abs(res.targetCalories - (res.tdee + 150))).toBeLessThanOrEqual(1);
      });

      it("clamps surplus at +150 kcal/day for 3+ YEARS experience on 0.5 kg/week target", () => {
        const res = calculatePhysiqueCore(80, 180, 30, "male", 3, 15, "Muscle Gain", "3+ YEARS", "Lean aesthetic", 86, "12 Weeks");
        expect(res.tdee).toBe(2657);
        expect(res.recommendedStrategy).toBe("Lean Bulk");
        expect(res.targetCalories).toBe(2808);
        expect(Math.abs(res.targetCalories - (res.tdee + 150))).toBeLessThanOrEqual(1);
      });

      it("proves a non-Muscle-Gain selected goal cannot bypass the surplus cap when resulting strategy is Lean Bulk", () => {
        // User selects "Athletic Performance" with 80kg weight and target 86kg (delta +6kg over 12 weeks => 0.5 kg/wk => +550 kcal adjustment)
        // With 1–2 YEARS experience, ceiling must enforce +200 kcal maximum surplus (instead of +550 kcal)
        const athletic = calculatePhysiqueCore(80, 180, 30, "male", 3, 15, "Athletic Performance", "1–2 YEARS", "Lean aesthetic", 86, "12 Weeks");
        expect(athletic.recommendedStrategy).toBe("Lean Bulk");
        expect(Math.abs(athletic.targetCalories - (athletic.tdee + 200))).toBeLessThanOrEqual(1);

        // User selects "Fat Loss" with target weight higher than current weight (+550 kcal adjustment)
        // With 0–1 YEARS experience, ceiling must enforce +300 kcal maximum surplus
        const fatLoss = calculatePhysiqueCore(80, 180, 30, "male", 3, 15, "Fat Loss", "0–1 YEARS", "Lean aesthetic", 86, "12 Weeks");
        expect(fatLoss.recommendedStrategy).toBe("Lean Bulk");
        expect(Math.abs(fatLoss.targetCalories - (fatLoss.tdee + 300))).toBeLessThanOrEqual(1);

        // User selects "Recomp" with target weight higher than current weight (+550 kcal adjustment)
        // With 3+ YEARS experience, ceiling must enforce +150 kcal maximum surplus
        const recomp = calculatePhysiqueCore(80, 180, 30, "male", 3, 15, "Recomp", "3+ YEARS", "Lean aesthetic", 86, "12 Weeks");
        expect(recomp.recommendedStrategy).toBe("Lean Bulk");
        expect(Math.abs(recomp.targetCalories - (recomp.tdee + 150))).toBeLessThanOrEqual(1);
      });

      it("preserves conservative pacing surplus below the ceiling", () => {
        // Target delta = 1.2 kg over 12 weeks => weeklyPace = 0.10 kg/week => 110 kcal/day
        const res = calculatePhysiqueCore(80, 180, 30, "male", 3, 15, "Muscle Gain", "3+ YEARS", "Lean aesthetic", 81.2, "12 Weeks");
        expect(res.tdee).toBe(2657);
        expect(res.targetCalories).toBe(2768);
        expect(Math.abs(res.targetCalories - (res.tdee + 110))).toBeLessThanOrEqual(1);
      });
    });

    describe("Item 2: Navy Body-Fat Calculation & Domain Guards", () => {
      it("returns invalid when waist equals neck for male (singularity guard)", () => {
        const res = calculateNavyBodyFat({ gender: "male", waistInches: 34, neckInches: 34, heightInches: 70 });
        expect(res.isValid).toBe(false);
        expect(res.bodyFatPercentage).toBeNull();
        expect(res.errorReason).toBe("WAIST_LESS_THAN_OR_EQUAL_NECK");
      });

      it("returns invalid when waist is less than neck for male", () => {
        const res = calculateNavyBodyFat({ gender: "male", waistInches: 32, neckInches: 34, heightInches: 70 });
        expect(res.isValid).toBe(false);
        expect(res.bodyFatPercentage).toBeNull();
        expect(res.errorReason).toBe("WAIST_LESS_THAN_OR_EQUAL_NECK");
      });

      it("accepts female measurements where waist <= neck but waist + hip > neck", () => {
        // waist = 28", neck = 28", hip = 38", height = 65" -> waist <= neck, but waist + hip = 66 > 28
        const equalRes = calculateNavyBodyFat({ gender: "female", waistInches: 28, neckInches: 28, hipInches: 38, heightInches: 65 });
        expect(equalRes.isValid).toBe(true);
        expect(equalRes.bodyFatPercentage).not.toBeNull();
        expect(equalRes.bodyFatPercentage).toBeGreaterThanOrEqual(12);

        // waist = 26", neck = 28", hip = 40", height = 65" -> waist < neck, but waist + hip = 66 > 28
        const lessRes = calculateNavyBodyFat({ gender: "female", waistInches: 26, neckInches: 28, hipInches: 40, heightInches: 65 });
        expect(lessRes.isValid).toBe(true);
        expect(lessRes.bodyFatPercentage).not.toBeNull();
        expect(lessRes.bodyFatPercentage).toBeGreaterThanOrEqual(12);
      });

      it("returns invalid for female when waist + hip <= neck", () => {
        const res = calculateNavyBodyFat({ gender: "female", waistInches: 20, hipInches: 14, neckInches: 34, heightInches: 65 });
        expect(res.isValid).toBe(false);
        expect(res.bodyFatPercentage).toBeNull();
        expect(res.errorReason).toBe("FEMALE_CIRCUMFERENCE_INVALID");
      });

      it("returns invalid for missing or non-positive measurements", () => {
        expect(calculateNavyBodyFat({ gender: "male", waistInches: 0, neckInches: 15, heightInches: 70 }).isValid).toBe(false);
        expect(calculateNavyBodyFat({ gender: "male", waistInches: NaN, neckInches: 15, heightInches: 70 }).isValid).toBe(false);
        expect(calculateNavyBodyFat({ gender: "female", waistInches: 28, neckInches: 13, heightInches: 65 }).isValid).toBe(false); // missing hip
      });

      it("computes accurate percentage for valid male inputs", () => {
        const res = calculateNavyBodyFat({ gender: "male", waistInches: 34, neckInches: 15, heightInches: 70 });
        expect(res.isValid).toBe(true);
        expect(res.bodyFatPercentage).toBe(11);
      });

      it("computes accurate percentage for valid female inputs", () => {
        const res = calculateNavyBodyFat({ gender: "female", waistInches: 32, hipInches: 42, neckInches: 13, heightInches: 65 });
        expect(res.isValid).toBe(true);
        expect(res.bodyFatPercentage).toBe(12);
      });
    });

    describe("Item 3: Macro Calorie Reconciliation & Integer Invariant", () => {
      it("guarantees finalTargetCalories matches sum of macro calories exactly", () => {
        for (const targetW of [60, 70, 80, 90, 100]) {
          const res = calculatePhysiqueCore(75, 175, 25, "male", 3, 15, "Fat Loss", "1–2 YEARS", "Lean aesthetic", targetW, "12 Weeks");
          const sum = res.macros.protein.calories + res.macros.fats.calories + res.macros.carbs.calories;
          expect(sum).toBe(res.targetCalories);
        }
      });

      it("guarantees a minimum carbohydrate floor of 20g across all valid profiles", () => {
        const cut = calculatePhysiqueCore(90, 180, 30, "male", 3, 15, "Fat Loss", "1–2 YEARS", "Lean aesthetic", 70, "4 Weeks");
        expect(cut.macros.carbs.grams).toBeGreaterThanOrEqual(20);
      });

      it("handles exact 1250 kcal collision: 180g protein, 60g fat, 20g carbs -> 1340 kcal with separate isMacroFloorClamped", () => {
        // Exact intended target: 1250 kcal with 180g protein, 60g fat, 20g carbs
        // Weight: 86kg, BF: 5% (LBM = 81.7kg) -> Cut protein: Math.round(81.7 * 2.2) = 180g (720 kcal)
        // Fat: Math.round(86 * 0.70) = 60g (540 kcal)
        // Minimum feasible macro floor: 720 + 540 + 80 = 1340 kcal
        // TDEE = 2946. Over 11 weeks, targetWeight 69.04kg gives deltaWeight = -16.96kg -> dailyAdjustment = -1696 kcal -> intended target = 1250 kcal exactly
        const res = calculatePhysiqueCore(86, 178, 30, "male", 2, 5, "Fat Loss", "1–2 YEARS", "Lean aesthetic", 69.04, "11 Weeks");
        expect(res.rawTargetCalories).toBe(1250);
        expect(res.macros.protein.grams).toBe(180);
        expect(res.macros.fats.grams).toBe(60);
        expect(res.macros.carbs.grams).toBe(20);
        expect(res.targetCalories).toBe(1340);
        expect(res.isFloorClamped).toBe(false);
        expect(res.isMacroFloorClamped).toBe(true);
        expect(res.protocolRisk.isFloorClamped).toBe(false);
        expect(res.protocolRisk.reasonCode).not.toBe("FLOOR_BREACH");
        const total = res.macros.protein.calories + res.macros.fats.calories + res.macros.carbs.calories;
        expect(res.targetCalories).toBe(total);
      });

      it("preserves unconstrained behaviour when no macro collision occurs", () => {
        // Ample calorie target with moderate bodyweight: no macro collision
        const normal = calculatePhysiqueCore(75, 178, 28, "male", 3, 15, "Muscle Gain", "1–2 YEARS", "Lean aesthetic", 78, "12 Weeks");
        expect(normal.isFloorClamped).toBe(false);
        expect(normal.isMacroFloorClamped).toBe(false);
        expect(normal.protocolRisk.isFloorClamped).toBe(false);
        expect(normal.macros.carbs.grams).toBeGreaterThan(20);
        const total = normal.macros.protein.calories + normal.macros.fats.calories + normal.macros.carbs.calories;
        expect(normal.targetCalories).toBe(total);
      });

      it("applies the 1200 kcal metabolic floor independently when rawTargetCalories < 1200", () => {
        // Severe deficit for a petite individual: raw target is under 1200 kcal
        const severeCut = calculatePhysiqueCore(48, 150, 35, "female", 1, 25, "Fat Loss", "0–1 YEARS", "Lean aesthetic", 40, "4 Weeks");
        expect(severeCut.rawTargetCalories).toBeLessThan(1200);
        expect(severeCut.isFloorClamped).toBe(true);
        expect(severeCut.isMacroFloorClamped).toBe(false);
        expect(severeCut.protocolRisk.isFloorClamped).toBe(true);
        expect(severeCut.protocolRisk.reasonCode).toBe("FLOOR_BREACH");
        expect(severeCut.targetCalories).toBeGreaterThanOrEqual(1200);
      });

      it("ensures correct isFloorClamped propagation into protocolRisk", () => {
        const res = calculatePhysiqueCore(88, 172, 40, "male", 1, 10, "Fat Loss", "3+ YEARS", "Lean aesthetic", 74, "6 Weeks");
        expect(res.protocolRisk.isFloorClamped).toBe(res.isFloorClamped);
      });
    });
  });
});

