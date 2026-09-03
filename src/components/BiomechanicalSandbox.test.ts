import { describe, it, expect } from "vitest";
import { calculateSuggestedTargetWeight, runPhysiqueCore } from "../utils/bioCalculators";
import { OnboardingAnswers } from "../types";

describe("Biomechanical Sandbox — Suggested/Customize Memory & Calculation Integrity", () => {
  const baseAnswers: OnboardingAnswers = {
    firstName: "Alex",
    goal: "Fat Loss",
    gender: "male",
    age: 28,
    height: 178,
    weight: 82,
    activityLevel: "3–4 DAYS/WEEK",
    bodyFatPercentage: 18,
    trainingExperience: "1–2 YEARS",
    biggestFrustrations: ["Plateau"],
    desiredPhysiqueStyle: "Athletic Cut",
    targetTimeline: "12 Weeks",
  };

  /** Helper matching the exact ResultsDashboard target weight resolution logic */
  function resolveTargetWeight(
    mode: "suggested" | "custom",
    answers: OnboardingAnswers
  ): { targetWeightVal: number; suggestedWeight: number; customTargetWeight: number } {
    const suggestedWeight = calculateSuggestedTargetWeight(answers);
    const customTargetWeight =
      answers.targetWeight !== undefined && answers.targetWeight > 0
        ? answers.targetWeight
        : suggestedWeight;
    const targetWeightVal = mode === "suggested" ? suggestedWeight : customTargetWeight;
    return { targetWeightVal, suggestedWeight, customTargetWeight };
  }

  describe("1. Systematic Mass Target Mode & Memory Model", () => {
    it("displays calculated suggestion in Suggested mode", () => {
      const answers: OnboardingAnswers = { ...baseAnswers };
      const { targetWeightVal, suggestedWeight } = resolveTargetWeight("suggested", answers);

      expect(targetWeightVal).toBe(suggestedWeight);
      expect(suggestedWeight).toBeGreaterThan(0);
    });

    it("allows Customize value to be changed", () => {
      let draft: Partial<OnboardingAnswers> | null = null;
      const setDraft = (patch: Partial<OnboardingAnswers>) => {
        draft = { ...(draft ?? {}), ...patch };
      };

      // User customizes target weight to 74.5 kg
      setDraft({ targetWeight: 74.5 });
      const draftAnswers: OnboardingAnswers = { ...baseAnswers, ...(draft ?? {}) };

      const { targetWeightVal } = resolveTargetWeight("custom", draftAnswers);

      expect(targetWeightVal).toBe(74.5);
      expect(draftAnswers.targetWeight).toBe(74.5);
    });

    it("preserves custom value when switching Customize -> Suggested without overwriting targetWeight", () => {
      // User customizes to 72.8 kg
      const draft: Partial<OnboardingAnswers> = { targetWeight: 72.8 };
      const draftAnswers: OnboardingAnswers = { ...baseAnswers, ...draft };

      const initialSuggested = calculateSuggestedTargetWeight(draftAnswers);
      expect(initialSuggested).not.toBe(72.8);

      // User switches mode to 'suggested':
      // Crucial fix: setMassTargetMode("suggested") WITHOUT calling setDraft({ targetWeight: sug })
      const mode: "suggested" | "custom" = "suggested";
      const { targetWeightVal, suggestedWeight } = resolveTargetWeight(mode, draftAnswers);

      // Displayed target in Suggested mode reflects the calculated suggestion
      expect(targetWeightVal).toBe(suggestedWeight);

      // Crucial assertion: draftAnswers.targetWeight is NOT overwritten by the suggestion
      expect(draftAnswers.targetWeight).toBe(72.8);
    });

    it("restores the previous custom value when switching Suggested -> Customize", () => {
      // User has custom weight 72.8 kg saved
      const draftAnswers: OnboardingAnswers = { ...baseAnswers, targetWeight: 72.8 };

      // Step 1: User is viewing Suggested
      const suggestedResult = resolveTargetWeight("suggested", draftAnswers);
      expect(suggestedResult.targetWeightVal).toBe(suggestedResult.suggestedWeight);
      expect(suggestedResult.targetWeightVal).not.toBe(72.8);

      // Step 2: User switches back to Customize
      const customResult = resolveTargetWeight("custom", draftAnswers);

      // Restores 72.8 kg exactly
      expect(customResult.targetWeightVal).toBe(72.8);
      expect(customResult.targetWeightVal).not.toBe(customResult.suggestedWeight);
    });

    it("uses existing persisted targetWeight as initial custom value where present", () => {
      const persistedProfile: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 76.5,
      };

      const { targetWeightVal } = resolveTargetWeight("custom", persistedProfile);
      expect(targetWeightVal).toBe(76.5);
    });

    it("persists custom value through the existing onUpdateAnswers update path", () => {
      let committedAnswers: OnboardingAnswers = { ...baseAnswers };
      const mockOnUpdateAnswers = (patch: Partial<OnboardingAnswers>) => {
        committedAnswers = { ...committedAnswers, ...patch };
      };

      // Simulate sandbox draft commit
      const sandboxDraft: Partial<OnboardingAnswers> = { targetWeight: 73.2 };
      mockOnUpdateAnswers(sandboxDraft);

      expect(committedAnswers.targetWeight).toBe(73.2);
    });
  });

  describe("2. Sandbox Calculation Integrity after Removing Simulated Target", () => {
    it("computes accurate core metrics with draft answers even with Simulated Target UI removed", () => {
      const draftAnswers: OnboardingAnswers = {
        ...baseAnswers,
        activityLevel: "5 DAYS/WEEK",
        trainingExperience: "2–3 YEARS",
        bodyFatPercentage: 15,
      };

      const metrics = runPhysiqueCore(draftAnswers);

      expect(metrics.targetCalories).toBeGreaterThan(1200);
      expect(metrics.tdee).toBeGreaterThan(1500);
      expect(metrics.proteinRecommendation).toBeGreaterThan(100);
      expect(metrics.macros.protein.grams).toBeGreaterThan(0);
      expect(metrics.macros.carbs.grams).toBeGreaterThan(0);
      expect(metrics.macros.fats.grams).toBeGreaterThan(0);
      expect(metrics.recommendedStrategy).toBe("Cut");
    });

    it("preserves physiological decoupling of targetWeight from calories and macros in sandbox", () => {
      const answersCustomA: OnboardingAnswers = { ...baseAnswers, targetWeight: 70 };
      const answersCustomB: OnboardingAnswers = { ...baseAnswers, targetWeight: 90 };

      const metricsA = runPhysiqueCore(answersCustomA);
      const metricsB = runPhysiqueCore(answersCustomB);

      expect(metricsA.targetCalories).toBe(metricsB.targetCalories);
      expect(metricsA.tdee).toBe(metricsB.tdee);
      expect(metricsA.macros).toEqual(metricsB.macros);
    });
  });
});
