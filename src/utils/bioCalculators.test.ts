import { describe, it, expect } from "vitest";
import { calculatePhysiqueCore, runPhysiqueCore } from "./bioCalculators";
import { OnboardingAnswers } from "../types";

describe("calculatePhysiqueCore", () => {
  describe("Fixture A - Canonical male cut", () => {
    it("computes standard Katch-McArdle macros for a 12-week cut", () => {
      const result = calculatePhysiqueCore(80, 180, 30, "male", "Moderately Active", 20, "Fat Loss", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(result.bmi).toBeCloseTo(24.69, 2);
      expect(result.bmiCategory).toBe("Optimal weight");
      expect(result.ffmi).toBeCloseTo(19.753, 3);
      expect(result.adjustedFfmi).toBeCloseTo(19.753, 3);
      expect(result.ffmiCategory).toBe("Average");
      expect(result.tdee).toBe(2541);
      expect(result.targetCalories).toBe(2136);
      expect(result.recommendedStrategy).toBe("Cut");
      expect(result.macros.protein).toEqual({ grams: 141, calories: 564, percentage: 26 });
      expect(result.macros.carbs).toEqual({ grams: 267, calories: 1068, percentage: 50 });
      expect(result.macros.fats).toEqual({ grams: 56, calories: 504, percentage: 24 });
    });
  });

  describe("Fixture B - Surplus ceilings", () => {
    it("caps the surplus and scales it by timeline", () => {
      const result8 = calculatePhysiqueCore(95, 180, 30, "male", "Very Active", 15, "Muscle Gain", "4+ Years", "Lean aesthetic", undefined, "8 Weeks");
      expect(result8.tdee).toBe(3488);
      expect(result8.targetCalories).toBe(3589);
      
      // Target is reconciled macro sum, which drifts from tdee + surplus by a few kcal.
      // We expect a surplus around 100 kcal for 4+ Years lifter.
      const delta8 = result8.targetCalories - result8.tdee;
      expect(delta8).toBeGreaterThanOrEqual(85);
      expect(delta8).toBeLessThanOrEqual(115);
      expect(result8.recommendedStrategy).toBe("Lean Bulk");

      const result12 = calculatePhysiqueCore(95, 180, 30, "male", "Very Active", 15, "Muscle Gain", "4+ Years", "Lean aesthetic", undefined, "12 Weeks");
      expect(result12.tdee).toBe(3488);
      expect(result12.targetCalories).toBe(3590);
      
      const delta12 = result12.targetCalories - result12.tdee;
      expect(delta12).toBeGreaterThanOrEqual(85);
      expect(delta12).toBeLessThanOrEqual(115);
    });
  });

  describe("Fixture C - Missing body fat uses Mifflin-St Jeor", () => {
    it("computes macros for a female recomp without body fat input", () => {
      const result = calculatePhysiqueCore(60, 165, 30, "female", "Sedentary", 0, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(result.tdee).toBe(1584);
      expect(result.targetCalories).toBe(1486);
      expect(result.recommendedStrategy).toBe("Recomp");
      expect(result.macros.protein).toEqual({ grams: 112, calories: 448, percentage: 30 });
      expect(result.macros.carbs).toEqual({ grams: 138, calories: 552, percentage: 37 });
      expect(result.macros.fats).toEqual({ grams: 54, calories: 486, percentage: 33 });
    });
  });

  describe("Fixture D - BMI boundaries", () => {
    it("handles boundary condition accurately (bmi < 25, not <= 25)", () => {
      const result = calculatePhysiqueCore(81, 180, 30, "male", "Sedentary", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(result.bmi).toBe(25);
      expect(result.bmiCategory).toBe("Above optimal");
      
      // Other three bands:
      const under = calculatePhysiqueCore(50, 180, 30, "male", "Sedentary", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      expect(under.bmiCategory).toBe("Underweight");

      const optimal = calculatePhysiqueCore(70, 180, 30, "male", "Sedentary", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      expect(optimal.bmiCategory).toBe("Optimal weight");

      const obese = calculatePhysiqueCore(100, 180, 30, "male", "Sedentary", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      expect(obese.bmiCategory).toBe("Mass excess (clinical)");
    });
  });

  describe("Fixture E - Gender 'other' uses male formula", () => {
    it("returns identical TDEE for male and other", () => {
      const other = calculatePhysiqueCore(80, 180, 30, "other", "Sedentary", 0, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      const female = calculatePhysiqueCore(80, 180, 30, "female", "Sedentary", 0, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(other.tdee).toBe(2136);
      expect(female.tdee).toBe(1937);
    });
  });

  describe("Fixture F - Target weight affects macros, not BMR", () => {
    it("uses target weight for protein, current weight for BMR", () => {
      const result = calculatePhysiqueCore(80, 180, 30, "male", "Moderately Active", 20, "Fat Loss", "1–2 Years", "Lean aesthetic", 70, "12 Weeks");
      
      // TDEE should be identical to Fixture A (2541)
      expect(result.tdee).toBe(2541);
      expect(result.targetCalories).toBe(2133);
      expect(result.macros.protein.grams).toBe(123); // Fixture A gave 141
    });
  });

  describe("Fixture G - Low-end clamp", () => {
    it("enforces absolute floors for female macros", () => {
      const result = calculatePhysiqueCore(45, 150, 20, "female", "Sedentary", 30, "Fat Loss", "0–1 Years", "Lean aesthetic", undefined, "8 Weeks");
      
      expect(result.tdee).toBe(1260);
      expect(result.targetCalories).toBe(1200);
      expect(result.macros.protein).toEqual({ grams: 90, calories: 360, percentage: 30 });
      expect(result.macros.fats).toEqual({ grams: 35, calories: 315, percentage: 26 });
      expect(result.macros.carbs).toEqual({ grams: 131, calories: 524, percentage: 44 });
      
      // Asymmetry 1: The 1200 floor breaks the macro identity
      const macroSum = result.macros.protein.calories + result.macros.fats.calories + result.macros.carbs.calories;
      expect(macroSum).toBe(1199);
    });
  });

  describe("Fixture H - High-end clamp", () => {
    it("caps calories at the maximum ceiling", () => {
      const result = calculatePhysiqueCore(150, 190, 30, "male", "Extra Active", 35, "Muscle Gain", "0–1 Years", "Lean aesthetic", undefined, "8 Weeks");
      
      expect(result.tdee).toBe(4457);
      
      // Asymmetry 2: Rounding error can push targetCalories slightly over the 4500 limit
      expect(result.targetCalories).toBe(4501); 
      
      expect(result.macros.protein).toEqual({ grams: 137, calories: 548, percentage: 12 });
      expect(result.macros.carbs).toEqual({ grams: 806, calories: 3224, percentage: 72 });
      expect(result.macros.fats).toEqual({ grams: 81, calories: 729, percentage: 16 });
      
      const macroSum = result.macros.protein.calories + result.macros.fats.calories + result.macros.carbs.calories;
      expect(macroSum).toBe(4501);
    });
  });

  describe("Fixture I - Garbage in, sane out", () => {
    it("handles nonsense inputs with clamps and fallbacks without returning NaN", () => {
      const result = calculatePhysiqueCore(NaN, -5, 0, "male", "Nonsense Level", NaN, "Fat Loss", "1–2 Years", "Lean aesthetic", undefined, "gibberish");
      
      expect(result.bmi).toBeCloseTo(24.22, 2);
      expect(result.tdee).toBe(2217);
      expect(result.targetCalories).toBe(1885);
      expect(result.recommendedStrategy).toBe("Cut");
    });
  });

  describe("Additional Behaviours", () => {
    it("1. Activity multipliers yield expected TDEE ratios", () => {
      const sedentary = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const lightlyActive = calculatePhysiqueCore(80, 180, 30, "male", "Lightly Active", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const moderatelyActive = calculatePhysiqueCore(80, 180, 30, "male", "Moderately Active", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const veryActive = calculatePhysiqueCore(80, 180, 30, "male", "Very Active", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const extraActive = calculatePhysiqueCore(80, 180, 30, "male", "Extra Active", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks").tdee;
      const unknown = calculatePhysiqueCore(80, 180, 30, "male", "Unknown", 20, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks").tdee;
      
      expect(lightlyActive / sedentary).toBeCloseTo(1.35 / 1.2, 2);
      expect(moderatelyActive / sedentary).toBeCloseTo(1.45 / 1.2, 2);
      expect(veryActive / sedentary).toBeCloseTo(1.65 / 1.2, 2);
      expect(extraActive / sedentary).toBeCloseTo(1.8 / 1.2, 2);
      expect(unknown / sedentary).toBeCloseTo(1.35 / 1.2, 2);
    });

    it("2. FFMI categories are gendered", () => {
      // Adjusted FFMI categories: Beginner / Average / Athletic / Advanced / Elite
      //
      // Height 180 and body fat 20 make adjustedFfmi === ffmi === lbm / 3.24, so
      // weight alone selects the band. The weights are deliberately unround and
      // were each measured, not calculated — floating point puts some tidier
      // values on the wrong side of a threshold. Weight 81 looks like it should
      // give exactly 20.0, but produces 19.999999999999996 and classifies a man
      // as "Average" rather than "Athletic".
      //
      // ROW 83 EXISTS TO CATCH A MOVED THRESHOLD, not to cover a band. One
      // fixture per band tests only that each band's middle works; it cannot
      // see a boundary shift, because both the value below and the value above
      // keep their old category. Measured 2026-08-05: with only the band rows,
      // changing the female "Advanced" ceiling from `< 21` to `< 20` left the
      // whole suite green. Weight 83 lands at adjusted FFMI 20.49 — inside the
      // range that edit moves — so it now fails. Any new band added here needs
      // its own such row.
      const fixtures = [
        [52.65, "Beginner", "Beginner"],
        [60.75, "Average", "Beginner"],
        [68.85, "Athletic", "Beginner"],
        [76.95, "Advanced", "Average"],
        [83.00, "Advanced", "Athletic"],   // adjusted FFMI 20.49 — boundary guard
        [85.05, "Elite", "Athletic"],
        [89.10, "Elite", "Advanced"],
        [105.30, "Elite", "Elite"],
      ] as const;

      for (const [weight, femaleCategory, maleCategory] of fixtures) {
        const female = calculatePhysiqueCore(weight, 180, 30, "female", "Very Active", 20, "Muscle Gain", "0–1 Years", "Lean aesthetic", undefined, "12 Weeks");
        const male = calculatePhysiqueCore(weight, 180, 30, "male", "Very Active", 20, "Muscle Gain", "0–1 Years", "Lean aesthetic", undefined, "12 Weeks");
        
        expect(female.ffmiCategory).toBe(femaleCategory);
        expect(male.ffmiCategory).toBe(maleCategory);
      }
    });

    it("3. Normalised FFMI adjustments", () => {
      const exactly180 = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 15, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      const below180 = calculatePhysiqueCore(80, 170, 30, "male", "Sedentary", 15, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      const above180 = calculatePhysiqueCore(80, 190, 30, "male", "Sedentary", 15, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(exactly180.adjustedFfmi).toBe(exactly180.ffmi);
      expect(below180.adjustedFfmi).toBeGreaterThan(below180.ffmi);
      expect(above180.adjustedFfmi).toBeLessThan(above180.ffmi);
    });

    it("4. Goal to strategy mapping", () => {
      const fatLoss = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 15, "Fat Loss", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      const muscleGain = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 15, "Muscle Gain", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      const recomp = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 15, "Recomp", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      const athletic = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 15, "Athletic Performance", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      
      expect(fatLoss.recommendedStrategy).toBe("Cut");
      expect(muscleGain.recommendedStrategy).toBe("Lean Bulk");
      expect(recomp.recommendedStrategy).toBe("Recomp");
      expect(athletic.recommendedStrategy).toBe("Maintain");

      // Unknown goal defaults to Cut or Lean Bulk based on body fat limit for style
      const unknownHighBf = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 25, "Unknown", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      expect(unknownHighBf.recommendedStrategy).toBe("Cut");
      
      const unknownLowBf = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 10, "Unknown", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      expect(unknownLowBf.recommendedStrategy).toBe("Lean Bulk");
    });

    it("5. Timeline parsing", () => {
      const fixtures = [
        ["8 Weeks", 4092],
        ["2 months", 4092],
        ["12 Weeks", 4077],
        ["10 weeks", 4077],
        ["16 Weeks", 4013],
        ["24 Weeks", 3945],
        ["5 months", 3945],
        ["1 Year", 3859],
        ["30 weeks", 3859],
        ["gibberish", 4077],
      ] as const;

      for (const [timeline, expected] of fixtures) {
        const result = calculatePhysiqueCore(100, 180, 30, "male", "Very Active", 15, "Muscle Gain", "0–1 Years", "Lean aesthetic", undefined, timeline);
        expect(result.targetCalories).toBe(expected);
      }
    });

    it("6. The macro identity holds (excluding fixture G)", () => {
      const result = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 15, "Fat Loss", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      const macroSum = result.macros.protein.calories + result.macros.fats.calories + result.macros.carbs.calories;
      expect(macroSum).toBe(result.targetCalories);
    });

    it("7. Percentages sum to 100 ± 2", () => {
      const result = calculatePhysiqueCore(80, 180, 30, "male", "Sedentary", 15, "Fat Loss", "1–2 Years", "Lean aesthetic", undefined, "12 Weeks");
      const percentageSum = result.macros.protein.percentage + result.macros.fats.percentage + result.macros.carbs.percentage;
      expect(percentageSum).toBeGreaterThanOrEqual(98);
      expect(percentageSum).toBeLessThanOrEqual(102);
    });
  });
});

describe("runPhysiqueCore", () => {
  it("8. Wraps calculatePhysiqueCore perfectly", () => {
    const answers: OnboardingAnswers = {
      firstName: "Test",
      biggestFrustrations: [],
      gender: "male",
      age: 30,
      height: 180,
      weight: 80,
      targetWeight: 75,
      bodyFatPercentage: 15,
      activityLevel: "Moderately Active",
      goal: "Fat Loss",
      trainingExperience: "1–2 Years",
      desiredPhysiqueStyle: "Lean aesthetic",
      targetTimeline: "12 Weeks"
    };

    const runResult = runPhysiqueCore(answers);
    const directResult = calculatePhysiqueCore(80, 180, 30, "male", "Moderately Active", 15, "Fat Loss", "1–2 Years", "Lean aesthetic", 75, "12 Weeks");

    expect(runResult).toEqual(directResult);
  });
});
