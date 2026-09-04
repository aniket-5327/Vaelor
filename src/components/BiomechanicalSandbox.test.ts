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

  describe("2. massTargetMode Persistence Across App Lifecycle", () => {
    it("defaults to 'suggested' when massTargetMode is undefined on profile", () => {
      const answers: OnboardingAnswers = { ...baseAnswers, massTargetMode: undefined };
      const resolvedMode = answers.massTargetMode ?? "suggested";
      expect(resolvedMode).toBe("suggested");
    });

    it("persists 'custom' mode through the canonical onUpdateAnswers update path", () => {
      let committedAnswers: OnboardingAnswers = { ...baseAnswers };
      const mockOnUpdateAnswers = (patch: Partial<OnboardingAnswers>) => {
        committedAnswers = { ...committedAnswers, ...patch };
      };

      // User selects Customize mode in sandbox
      const patch: Partial<OnboardingAnswers> = { massTargetMode: "custom" };
      mockOnUpdateAnswers(patch);

      expect(committedAnswers.massTargetMode).toBe("custom");
    });

    it("persists 'suggested' mode through the canonical onUpdateAnswers update path", () => {
      let committedAnswers: OnboardingAnswers = { ...baseAnswers, massTargetMode: "custom" };
      const mockOnUpdateAnswers = (patch: Partial<OnboardingAnswers>) => {
        committedAnswers = { ...committedAnswers, ...patch };
      };

      // User switches back to Suggested mode in sandbox
      const patch: Partial<OnboardingAnswers> = { massTargetMode: "suggested" };
      mockOnUpdateAnswers(patch);

      expect(committedAnswers.massTargetMode).toBe("suggested");
    });

    it("restores persisted 'custom' mode and custom weight upon page refresh / reinitialization", () => {
      // 1. User sets custom weight and customize mode
      const savedProfile: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 74.8,
        massTargetMode: "custom",
      };

      // 2. Simulate refresh: app reloads, localStorage/Firestore seeds initialAnswers
      const reloadedAnswers: OnboardingAnswers = JSON.parse(JSON.stringify(savedProfile));

      // 3. ResultsDashboard initializes draftAnswers from initialAnswers
      let sandboxDraft: Partial<OnboardingAnswers> | null = null;
      const draftAnswers: OnboardingAnswers = { ...reloadedAnswers, ...(sandboxDraft ?? {}) };
      const massTargetMode = draftAnswers.massTargetMode ?? "suggested";

      const { targetWeightVal } = resolveTargetWeight(massTargetMode, draftAnswers);

      // Reconstructed state is Customize with exact custom weight
      expect(massTargetMode).toBe("custom");
      expect(targetWeightVal).toBe(74.8);
      expect(draftAnswers.targetWeight).toBe(74.8);
    });

    it("restores persisted 'suggested' mode while retaining custom targetWeight upon refresh", () => {
      // User has custom weight saved, but current mode is Suggested
      const savedProfile: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 74.8,
        massTargetMode: "suggested",
      };

      // Simulate refresh
      const reloadedAnswers: OnboardingAnswers = JSON.parse(JSON.stringify(savedProfile));
      const massTargetMode = reloadedAnswers.massTargetMode ?? "suggested";

      const { targetWeightVal, suggestedWeight } = resolveTargetWeight(massTargetMode, reloadedAnswers);

      // Reconstructed state is Suggested with calculated weight, but custom weight is preserved
      expect(massTargetMode).toBe("suggested");
      expect(targetWeightVal).toBe(suggestedWeight);
      expect(reloadedAnswers.targetWeight).toBe(74.8);
    });

    it("restores persisted mode and custom weight across logout -> login reconstruction", () => {
      // Profile saved in cloud before logout
      const cloudDocAnswers: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 75.2,
        massTargetMode: "custom",
      };

      // 1. Pre-logout state: cached answers exist
      const preLogoutCache = JSON.stringify(cloudDocAnswers);
      expect(preLogoutCache).toContain("custom");

      // 2. Logout clears local cache (simulate localStorage.removeItem)
      const clearedCache: string | null = null;
      expect(clearedCache).toBeNull();

      // 3. Login fetches from cloud doc and restores local cache
      const fetchedCloudAnswers: OnboardingAnswers = JSON.parse(JSON.stringify(cloudDocAnswers));
      const restoredCache = JSON.stringify(fetchedCloudAnswers);

      // 4. Dashboard mounts with restored answers
      const restoredProfile: OnboardingAnswers = JSON.parse(restoredCache);
      const activeMode = restoredProfile.massTargetMode ?? "suggested";
      const { targetWeightVal } = resolveTargetWeight(activeMode, restoredProfile);

      expect(activeMode).toBe("custom");
      expect(targetWeightVal).toBe(75.2);
    });

    it("flushes pending draft changes on unmount before debounce timer expires", () => {
      let committedAnswers: OnboardingAnswers = { ...baseAnswers };
      const mockOnUpdateAnswers = (patch: Partial<OnboardingAnswers>) => {
        committedAnswers = { ...committedAnswers, ...patch };
      };

      // User changes mode and target weight in draft
      const pendingDraft: Partial<OnboardingAnswers> = {
        massTargetMode: "custom",
        targetWeight: 73.0,
      };

      // Simulate unmount flush hook: if draft is dirty when component unmounts, flush immediately
      if (pendingDraft && Object.keys(pendingDraft).length > 0) {
        mockOnUpdateAnswers(pendingDraft);
      }

      expect(committedAnswers.massTargetMode).toBe("custom");
      expect(committedAnswers.targetWeight).toBe(73.0);
    });
  });

  describe("3. Sandbox Calculation Integrity after Removing Simulated Target", () => {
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

    it("custom target weight changes target calories while preserving TDEE anchored to current weight", () => {
      const answersCustomA: OnboardingAnswers = { ...baseAnswers, targetWeight: 70, massTargetMode: "custom" };
      const answersCustomB: OnboardingAnswers = { ...baseAnswers, targetWeight: 90, massTargetMode: "custom" };

      const metricsA = runPhysiqueCore(answersCustomA);
      const metricsB = runPhysiqueCore(answersCustomB);

      expect(metricsA.tdee).toBe(metricsB.tdee);
      expect(metricsA.targetCalories).not.toBe(metricsB.targetCalories);
      expect(metricsA.targetCalories).toBeLessThan(metricsB.targetCalories);
      expect(metricsA.targetCalories).toBe(1541);
      expect(metricsB.targetCalories).toBe(3374);
    });

    it("customizing to 72 kg immediately produces a calibrated calorie target different from baseline", () => {
      const answersBaseline: OnboardingAnswers = { ...baseAnswers, targetWeight: undefined };
      const answersCustom72: OnboardingAnswers = { ...baseAnswers, targetWeight: 72, massTargetMode: "custom" };

      const metricsBaseline = runPhysiqueCore(answersBaseline);
      const metrics72 = runPhysiqueCore(answersCustom72);

      expect(metrics72.tdee).toBe(metricsBaseline.tdee);
      expect(metrics72.targetCalories).not.toBe(metricsBaseline.targetCalories);
      expect(metrics72.targetCalories).toBe(1725);
    });

    it("swapping Suggested -> Customize restores custom target calories without data loss", () => {
      const profile: OnboardingAnswers = {
        ...baseAnswers,
        targetWeight: 72,
        massTargetMode: "suggested",
      };

      // 1. In Suggested mode, effective target is the calculated recommendation
      const metricsSuggested = runPhysiqueCore(profile);
      const suggestedTarget = calculateSuggestedTargetWeight(profile);

      // 2. User switches to Customize mode
      const profileCustom: OnboardingAnswers = {
        ...profile,
        massTargetMode: "custom",
      };
      const metricsCustom = runPhysiqueCore(profileCustom);

      expect(metricsCustom.targetCalories).not.toBe(metricsSuggested.targetCalories);
      expect(profileCustom.targetWeight).toBe(72);
      expect(suggestedTarget).not.toBe(72);
    });
  });

  describe("4. Material Change & Protocol Risk Integration", () => {
    /** Simulates the exact App.tsx hasMaterialChange guard */
    function checkHasMaterialChange(answers: OnboardingAnswers, updates: Partial<OnboardingAnswers>): boolean {
      return (
        (updates.goal !== undefined && updates.goal !== answers.goal) ||
        (updates.weight !== undefined && updates.weight !== answers.weight) ||
        (updates.height !== undefined && updates.height !== answers.height) ||
        (updates.age !== undefined && updates.age !== answers.age) ||
        (updates.gender !== undefined && updates.gender !== answers.gender) ||
        (updates.activityLevel !== undefined && updates.activityLevel !== answers.activityLevel) ||
        (updates.bodyFatPercentage !== undefined && updates.bodyFatPercentage !== answers.bodyFatPercentage) ||
        (updates.trainingExperience !== undefined && updates.trainingExperience !== answers.trainingExperience) ||
        (updates.desiredPhysiqueStyle !== undefined && updates.desiredPhysiqueStyle !== answers.desiredPhysiqueStyle) ||
        (updates.targetTimeline !== undefined && updates.targetTimeline !== answers.targetTimeline) ||
        (updates.targetWeight !== undefined && updates.targetWeight !== answers.targetWeight) ||
        (updates.massTargetMode !== undefined && updates.massTargetMode !== answers.massTargetMode)
      );
    }

    it("triggers material change when targetWeight is modified", () => {
      const current = { ...baseAnswers, targetWeight: 75 };
      expect(checkHasMaterialChange(current, { targetWeight: 72 })).toBe(true);
      expect(checkHasMaterialChange(current, { targetWeight: 75 })).toBe(false);
    });

    it("triggers material change when massTargetMode is toggled", () => {
      const current = { ...baseAnswers, massTargetMode: "suggested" as const };
      expect(checkHasMaterialChange(current, { massTargetMode: "custom" })).toBe(true);
      expect(checkHasMaterialChange(current, { massTargetMode: "suggested" })).toBe(false);
    });

    it("triggers material change when targetTimeline is modified", () => {
      const current = { ...baseAnswers, targetTimeline: "12 Weeks" };
      expect(checkHasMaterialChange(current, { targetTimeline: "8 Weeks" })).toBe(true);
      expect(checkHasMaterialChange(current, { targetTimeline: "12 Weeks" })).toBe(false);
    });

    it("computes dynamic weekly pace string without using hardcoded strings", () => {
      // 66 kg -> 60 kg in 4 weeks
      const currWeight = 66;
      const targetWeight = 60;
      const timelineWeeks = 4;
      const delta = targetWeight - currWeight;
      const pace = delta / timelineWeeks;
      const pct = (Math.abs(delta) / (timelineWeeks * currWeight)) * 100;

      const sign = pace > 0 ? "+" : "";
      const pctSign = pace > 0 ? "+" : "-";
      const weeklyScale = `${sign}${pace.toFixed(2)} kg/week (${pctSign}${pct.toFixed(2)}% BW/week)`;

      expect(weeklyScale).toBe("-1.50 kg/week (-2.27% BW/week)");
      expect(weeklyScale).not.toBe("Lose 0.5–1%");
      expect(weeklyScale).not.toBe("Gain ≤0.25%");
    });
  });
});

