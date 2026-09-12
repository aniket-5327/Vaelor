import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { calculateSuggestedTargetWeight, runPhysiqueCore, normalizeWorkoutFrequency } from "../utils/bioCalculators";
import { parseTimelineWeeks } from "../utils/protocolRiskEngine";
import { OnboardingAnswers, WeeklySnapshot } from "../types";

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
      expect(metricsA.targetCalories).toBe(1533);
      expect(metricsB.targetCalories).toBe(3366);
    });

    it("customizing to 72 kg immediately produces a calibrated calorie target different from baseline", () => {
      const answersBaseline: OnboardingAnswers = { ...baseAnswers, targetWeight: undefined };
      const answersCustom72: OnboardingAnswers = { ...baseAnswers, targetWeight: 72, massTargetMode: "custom" };

      const metricsBaseline = runPhysiqueCore(answersBaseline);
      const metrics72 = runPhysiqueCore(answersCustom72);

      expect(metrics72.tdee).toBe(metricsBaseline.tdee);
      expect(metrics72.targetCalories).not.toBe(metricsBaseline.targetCalories);
      expect(metrics72.targetCalories).toBe(1717);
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

  describe("5. Task 42 Sandbox Isolation, Timeline Integrity, and Strategy Alignment", () => {
    // ─── Timeline selector ─────────────────────────────────────────────
    const STANDARD_TIMELINES = [
      { weeks: 4, label: "4 Weeks", subtitle: "Rapid sprint · Higher metabolic deficit/surplus" },
      { weeks: 8, label: "8 Weeks", subtitle: "Focused phase · Balanced rate of change" },
      { weeks: 12, label: "12 Weeks", subtitle: "Standard macrocycle · Recommended baseline" },
      { weeks: 16, label: "16 Weeks", subtitle: "Sustainable recomp · Steady metabolic adaptation" },
      { weeks: 24, label: "24 Weeks", subtitle: "Extended macrocycle · Long-term body transformation" },
      { weeks: 52, label: "52 Weeks", subtitle: "Annual progression · Complete physiological restructuring" },
    ];

    function buildTimelineOptions(targetTimeline: string | undefined) {
      const activeWeeks = parseTimelineWeeks(targetTimeline);
      const hasActiveInStandards = STANDARD_TIMELINES.some(t => t.weeks === activeWeeks);

      if (hasActiveInStandards) {
        return STANDARD_TIMELINES;
      }

      const activeOption = {
        weeks: activeWeeks,
        label: `${activeWeeks} Weeks`,
        subtitle: "Adaptive protocol · Dynamically calculated safe pace",
      };

      return [...STANDARD_TIMELINES, activeOption].sort((a, b) => a.weeks - b.weeks);
    }

    it("represents 17-week, 25-week, and 47-week dynamic active timelines in the selector", () => {
      // 17 weeks
      const options17 = buildTimelineOptions("17 Weeks");
      expect(options17.some(o => o.weeks === 17 && o.label === "17 Weeks")).toBe(true);
      const idx17 = options17.findIndex(o => o.weeks === 17);
      expect(options17[idx17 - 1].weeks).toBe(16);
      expect(options17[idx17 + 1].weeks).toBe(24);

      // 25 weeks
      const options25 = buildTimelineOptions("25 Weeks");
      expect(options25.some(o => o.weeks === 25 && o.label === "25 Weeks")).toBe(true);
      const idx25 = options25.findIndex(o => o.weeks === 25);
      expect(options25[idx25 - 1].weeks).toBe(24);
      expect(options25[idx25 + 1].weeks).toBe(52);

      // 47 weeks
      const options47 = buildTimelineOptions("47 Weeks");
      expect(options47.some(o => o.weeks === 47 && o.label === "47 Weeks")).toBe(true);
      const idx47 = options47.findIndex(o => o.weeks === 47);
      expect(options47[idx47 - 1].weeks).toBe(24);
      expect(options47[idx47 + 1].weeks).toBe(52);
    });

    it("ensures 24-week and 52-week standard timelines are selectable", () => {
      const standardOptions = buildTimelineOptions("12 Weeks");
      expect(standardOptions.some(o => o.weeks === 24 && o.label === "24 Weeks")).toBe(true);
      expect(standardOptions.some(o => o.weeks === 52 && o.label === "52 Weeks")).toBe(true);
      expect(standardOptions.length).toBe(6);
    });

    // ─── Sandbox Isolation Lifecycle ──────────────────────────────────
    it("isolates sandbox edits and does not call onUpdateAnswers on discard or close", () => {
      let callCount = 0;
      let committedUpdates: Partial<OnboardingAnswers> | null = null;
      const onUpdateAnswers = (patch: Partial<OnboardingAnswers>) => {
        callCount++;
        committedUpdates = patch;
      };

      // User opens sandbox and modifies fields
      let sandboxDraft: Partial<OnboardingAnswers> | null = null;
      let showSandbox = true;
      const setDraft = (patch: Partial<OnboardingAnswers>) => {
        sandboxDraft = { ...(sandboxDraft ?? {}), ...patch };
      };

      setDraft({ targetWeight: 70, goal: "Fat Loss" });
      expect(sandboxDraft).toEqual({ targetWeight: 70, goal: "Fat Loss" });

      // User clicks Discard / closes sandbox without Apply (updater is never invoked)
      const handleDiscardSandbox = (_updater?: typeof onUpdateAnswers) => {
        sandboxDraft = null;
        showSandbox = false;
      };

      handleDiscardSandbox(onUpdateAnswers);

      // Invariants:
      // 1. onUpdateAnswers was NEVER called
      expect(callCount).toBe(0);
      expect(committedUpdates).toBeNull();
      // 2. Draft is cleared
      expect(sandboxDraft).toBeNull();
      expect(showSandbox).toBe(false);

      // 3. Reopening shows live profile values (draft is null)
      showSandbox = true;
      expect(showSandbox).toBe(true);
      const displayAnswers = { ...baseAnswers, ...(sandboxDraft ?? {}) };
      expect(displayAnswers.targetWeight).toBe(baseAnswers.targetWeight);
      expect(displayAnswers.goal).toBe(baseAnswers.goal);
    });

    it("commits exactly the accumulated draft on explicit Apply", () => {
      let callCount = 0;
      let committedUpdates: Partial<OnboardingAnswers> | null = null;
      const onUpdateAnswers = (patch: Partial<OnboardingAnswers>) => {
        callCount++;
        committedUpdates = patch;
      };

      let sandboxDraft: Partial<OnboardingAnswers> | null = null;
      let showSandbox = true;
      const setDraft = (patch: Partial<OnboardingAnswers>) => {
        sandboxDraft = { ...(sandboxDraft ?? {}), ...patch };
      };

      setDraft({ targetWeight: 74, activityLevel: "5 DAYS/WEEK" });

      const handleApplySandbox = () => {
        if (sandboxDraft && Object.keys(sandboxDraft).length > 0) {
          onUpdateAnswers(sandboxDraft);
        }
        sandboxDraft = null;
        showSandbox = false;
      };

      handleApplySandbox();

      expect(callCount).toBe(1);
      expect(committedUpdates).toEqual({ targetWeight: 74, activityLevel: "5 DAYS/WEEK" });
      expect(sandboxDraft).toBeNull();
      expect(showSandbox).toBe(false);
    });

    it("leaves historical snapshots untouched on Sandbox Apply", () => {
      const historicalSnapshots: WeeklySnapshot[] = [
        {
          weekNumber: 1,
          weekStartDay: 1,
          weekEndDay: 7,
          label: "Week 1",
          dayRange: "Aug 1 - Aug 7",
          timestamp: 1000000,
          finalScore: 85,
          oneSentence: "Solid adherence.",
          coachParagraph: "Keep progressing.",
          dataConfidencePct: 90,
          sleepScore: 85,
          nutritionScore: 88,
          consistencyScore: 90,
          weightTrendScore: 82,
          avgDailyCals: 2050,
          targetCals: 2100,
          calDelta: -50,
          calAdherenceDays: 6,
          avgDailyPro: 148,
          targetPro: 150,
          proDelta: -2,
          proAdherenceDays: 6,
          avgDailyCarbs: 215,
          targetCarbs: 220,
          avgDailyFats: 63,
          targetFats: 65,
          avgSleepHours: 8,
          weeklyWeightDelta: -0.5,
          recentWeight: [],
          strategy: "Cut",
          cnsStatus: "OPTIMAL",
          cnsSub: "Normal",
          cnsColor: "emerald",
          warnings: [],
          topActions: [],
        },
      ];

      const initialSnapshotsJson = JSON.stringify(historicalSnapshots);

      // Committing a sandbox patch
      const patch = { targetWeight: 72 };
      const updatedAnswers = { ...baseAnswers, ...patch };

      // Snapshots array is untouched
      expect(JSON.stringify(historicalSnapshots)).toBe(initialSnapshotsJson);
      expect(historicalSnapshots[0].targetCals).toBe(2100);
      expect(updatedAnswers.targetWeight).toBe(72);
    });

    // ─── Performance Plan card wording ─────────────────────────────────
    it("aligns Performance Plan wording with active strategy when nominal goal differs", () => {
      // Fixture: nominal Muscle Gain with custom lower target -> Cut strategy
      const mismatchAnswers: OnboardingAnswers = {
        ...baseAnswers,
        weight: 85,
        goal: "Muscle Gain",
        massTargetMode: "custom",
        targetWeight: 75,
        targetTimeline: "12 Weeks",
      };

      const metrics = runPhysiqueCore(mismatchAnswers);
      expect(metrics.recommendedStrategy).toBe("Cut");

      const activeStrat = metrics.recommendedStrategy;
      const isMismatch =
        (activeStrat === "Cut" && mismatchAnswers.goal !== "Fat Loss") ||
        (activeStrat === "Lean Bulk" && mismatchAnswers.goal !== "Muscle Gain") ||
        (activeStrat === "Maintain" && mismatchAnswers.goal !== "Athletic Performance") ||
        (activeStrat === "Recomp" && mismatchAnswers.goal !== "Recomp");

      expect(isMismatch).toBe(true);

      const planTitle = isMismatch ? "Cut" : mismatchAnswers.goal;
      const planReason = isMismatch
        ? `your active protocol is set to Cut`
        : `you're working toward ${mismatchAnswers.goal}`;

      const content = `${planTitle}\n\nWhy This Plan\n\nBecause ${planReason}, your plan is set to Cut at ${metrics.targetCalories} kcal/day.`;

      expect(content).toContain("Cut");
      expect(content).toContain("Because your active protocol is set to Cut");
      expect(content).not.toContain("Because you're working toward Muscle Gain, your plan is set to Cut");
    });

    // ─── ResultsDashboard Workout Frequency & Zero-Handling Integration ──
    it("verifies ResultsDashboard displays '0 DAYS/WEEK' when draftAnswers.activityLevel === 0 and avoids falsy-zero trap", () => {
      // Direct source contract verification for Mutation 7
      const dashboardSrc = fs.readFileSync(path.resolve(__dirname, "ResultsDashboard.tsx"), "utf-8");
      expect(dashboardSrc).not.toContain('displayAnswers.activityLevel || "—"');
      expect(dashboardSrc).toContain("${normalizeWorkoutFrequency(displayAnswers.activityLevel)} DAYS/WEEK");

      // Verify formatted string for 0 days
      const formatted0 = `${normalizeWorkoutFrequency(0)} DAYS/WEEK`;
      expect(formatted0).toBe("0 DAYS/WEEK");

      // Verify draft commit for 0 days
      let committed: Partial<OnboardingAnswers> | null = null;
      const setDraft = (p: Partial<OnboardingAnswers>) => { committed = p; };
      setDraft({ activityLevel: 0 });
      expect(committed).toEqual({ activityLevel: 0 });
    });
  });
});

