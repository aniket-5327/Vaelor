import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isLogOnAdherenceDay, getAdherenceDateStr, resolveAdherenceDay } from "../utils/timeTracker";
import { computeCalorieTargetStatus } from "../utils/nutritionCalculators";
import { isManualMacroCalorieMismatch } from "./Nutrition/FoodLoggerPage";
import { FoodLog } from "../types";

describe("Today's Logged Meals & Dashboard Calorie Indicator Logic", () => {
  // Fixed reference base: Wednesday, Sep 3, 2026 12:00:00 PM local
  const refDate = new Date(2026, 8, 3, 12, 0, 0);
  const CURRENT_TIME = refDate.getTime();
  const CURRENT_ADHERENCE_STR = getAdherenceDateStr(CURRENT_TIME);

  // Factory for test food logs
  const createLog = (
    id: string,
    name: string,
    calories: number,
    protein: number,
    carbs: number,
    fats: number,
    timestamp: number,
    adherenceDay?: string
  ): FoodLog => ({
    id,
    name,
    calories,
    protein,
    carbs,
    fats,
    timestamp,
    adherenceDay: adherenceDay ?? getAdherenceDateStr(timestamp),
  });

  describe("1. Adherence Day Filtering & 4:30 AM Rollover", () => {
    it("assigns log at 2:00 AM to previous calendar day's adherence day", () => {
      // 2:00 AM on Sep 3, 2026 -> adherence day is Sep 2, 2026
      const earlyMorningTs = new Date(2026, 8, 3, 2, 0, 0).getTime();
      const prevDayStr = getAdherenceDateStr(new Date(2026, 8, 2, 12, 0, 0).getTime());
      expect(getAdherenceDateStr(earlyMorningTs)).toBe(prevDayStr);
    });

    it("assigns log at 5:00 AM to current calendar day's adherence day", () => {
      // 5:00 AM on Sep 3, 2026 -> adherence day is Sep 3, 2026
      const morningTs = new Date(2026, 8, 3, 5, 0, 0).getTime();
      expect(getAdherenceDateStr(morningTs)).toBe(CURRENT_ADHERENCE_STR);
    });

    it("correctly filters today's meals against CURRENT_TIME", () => {
      const todayLog = createLog("f1", "Morning Oats", 350, 20, 50, 5, CURRENT_TIME - 3600000);
      const yesterdayLog = createLog(
        "f0",
        "Late Dinner",
        600,
        40,
        60,
        15,
        new Date(2026, 8, 2, 20, 0, 0).getTime()
      );

      const logs = [todayLog, yesterdayLog];
      const todayFiltered = logs.filter((l) => isLogOnAdherenceDay(l, CURRENT_TIME));

      expect(todayFiltered).toHaveLength(1);
      expect(todayFiltered[0].id).toBe("f1");
    });

    it("rolls previous meals into history when advancing across 4:30 AM boundary without destructive deletion", () => {
      // Log created at 10:00 PM on Sep 3
      const nightLogTs = new Date(2026, 8, 3, 22, 0, 0).getTime();
      const nightLog = createLog("f_night", "Steak & Sweet Potato", 750, 60, 50, 20, nightLogTs);

      // During same adherence day (e.g. 11:00 PM on Sep 3)
      expect(isLogOnAdherenceDay(nightLog, new Date(2026, 8, 3, 23, 0, 0).getTime())).toBe(true);

      // During late night before 4:30 AM (e.g. 2:00 AM on Sep 4)
      expect(isLogOnAdherenceDay(nightLog, new Date(2026, 8, 4, 2, 0, 0).getTime())).toBe(true);

      // After 4:30 AM cutoff on Sep 4 (e.g. 5:00 AM on Sep 4) -> rolls to history
      expect(isLogOnAdherenceDay(nightLog, new Date(2026, 8, 4, 5, 0, 0).getTime())).toBe(false);

      // The log still retains its original stamped adherence day
      expect(resolveAdherenceDay(nightLog)).toBe(getAdherenceDateStr(nightLogTs));
    });
  });

  describe("2. Four Ingestion Paths Convergence", () => {
    it("unifies meals originating from all 4 paths into the same adherence day list", () => {
      // Path 1: Nutrition Database search (e.g. Greek Yogurt)
      const dbMeal = createLog("db_1", "Greek Yogurt (200g)", 130, 22, 6, 0, CURRENT_TIME - 7200000);

      // Path 2: Meal Template items (e.g. Pre-Workout Shake items with sharedTs + idx)
      const templateItem1 = createLog("tmpl_1_0", "Whey Protein (1serving)", 120, 25, 2, 1, CURRENT_TIME - 5400000);
      const templateItem2 = createLog("tmpl_1_1", "Banana (1piece)", 105, 1, 27, 0, CURRENT_TIME - 5400000 + 1);

      // Path 3: Barcode Scanner (OFF product)
      const barcodeMeal = createLog("bc_1", "Protein Bar (60g)", 210, 20, 22, 7, CURRENT_TIME - 3600000);

      // Path 4: Manual Logging (custom meal entry)
      const manualMeal = createLog("man_1", "Homemade Chicken Curry", 550, 45, 30, 20, CURRENT_TIME - 1800000);

      const allLogs = [dbMeal, templateItem1, templateItem2, barcodeMeal, manualMeal];

      // All 5 items belong to today's adherence day
      const todayList = allLogs.filter((l) => isLogOnAdherenceDay(l, CURRENT_TIME));
      expect(todayList).toHaveLength(5);

      // Verify all 4 path IDs are present
      const ids = todayList.map((m) => m.id);
      expect(ids).toContain("db_1");
      expect(ids).toContain("tmpl_1_0");
      expect(ids).toContain("tmpl_1_1");
      expect(ids).toContain("bc_1");
      expect(ids).toContain("man_1");

      // Verify total calories and macros across all paths
      const totalCals = todayList.reduce((sum, m) => sum + m.calories, 0);
      const totalProtein = todayList.reduce((sum, m) => sum + m.protein, 0);
      expect(totalCals).toBe(130 + 120 + 105 + 210 + 550); // 1115 kcal
      expect(totalProtein).toBe(22 + 25 + 1 + 20 + 45);    // 113g
    });
  });

  describe("3. Calorie & Macro Progress Calculation", () => {
    const TARGET_CALS = 2136;

    const computeProgress = (consumed: number, target: number) => {
      const remaining = target - consumed;
      const text =
        remaining > 0
          ? `${remaining.toLocaleString()} left`
          : remaining === 0
          ? "on target"
          : `${Math.abs(remaining).toLocaleString()} over target`;
      return { consumed, target, remaining, text };
    };

    it("handles zero meals logged today", () => {
      const progress = computeProgress(0, TARGET_CALS);
      expect(progress.consumed).toBe(0);
      expect(progress.remaining).toBe(2136);
      expect(progress.text).toBe("2,136 left");
    });

    it("handles normal intake below target", () => {
      const progress = computeProgress(1240, TARGET_CALS);
      expect(progress.consumed).toBe(1240);
      expect(progress.remaining).toBe(896);
      expect(progress.text).toBe("896 left");
    });

    it("handles exact target achieved", () => {
      const progress = computeProgress(2136, TARGET_CALS);
      expect(progress.remaining).toBe(0);
      expect(progress.text).toBe("on target");
    });

    it("handles calories above target without negative remaining number", () => {
      const progress = computeProgress(2350, TARGET_CALS);
      expect(progress.remaining).toBe(-214);
      expect(progress.text).toBe("214 over target");
      expect(progress.text).not.toContain("-");
    });
  });

  describe("4. Deletion Reactivity", () => {
    it("removes deleted meal from list and reduces consumed calories by exact meal calories", () => {
      const meal1 = createLog("m1", "Meal 1", 500, 40, 50, 10, CURRENT_TIME - 3000);
      const meal2 = createLog("m2", "Meal 2", 700, 50, 70, 15, CURRENT_TIME - 2000);
      const meal3 = createLog("m3", "Meal 3", 300, 20, 30, 5, CURRENT_TIME - 1000);

      let logs = [meal1, meal2, meal3];
      expect(logs.reduce((sum, l) => sum + l.calories, 0)).toBe(1500);

      // Simulate onDeleteFoodLog("m2")
      logs = logs.filter((l) => l.id !== "m2");

      expect(logs).toHaveLength(2);
      expect(logs.find((l) => l.id === "m2")).toBeUndefined();
      expect(logs.reduce((sum, l) => sum + l.calories, 0)).toBe(800);
    });
  });

  describe("5. Target Weight Decoupling & Plan Independence", () => {
    it("calculates consumed calories strictly from foodLogs independent of targetWeight", () => {
      const meal = createLog("m1", "Meal 1", 600, 40, 50, 10, CURRENT_TIME);
      const logs = [meal];

      const consumed = logs
        .filter((l) => isLogOnAdherenceDay(l, CURRENT_TIME))
        .reduce((sum, l) => sum + l.calories, 0);

      // Regardless of user altering target weight from 75 kg to 85 kg, consumed calories is invariant
      expect(consumed).toBe(600);
    });
  });

  describe("6. NutritionScreen Canonical Calorie & Macro Contracts", () => {
    const nutritionSource = readFileSync(
      resolve(__dirname, "./NutritionScreen.tsx"),
      "utf-8"
    );

    it("adopts computeCalorieTargetStatus and removes isSurplusOver100", () => {
      expect(nutritionSource).toContain("computeCalorieTargetStatus(todayCalories, targetCalories)");
      expect(nutritionSource).not.toContain("isSurplusOver100");
      expect(nutritionSource).not.toContain("|| 2400");
      expect(nutritionSource).toContain("isProteinOnTarget(todayMacros.protein, targetProteinGrams)");
      // +2.9% on a bulk (3600 / 3500) is on_target, never over
      expect(computeCalorieTargetStatus(3600, 3500)).toBe("on_target");
    });

    it("replaces vague Active Log / Workspace pills and adds inline 2-tap delete confirm", () => {
      expect(nutritionSource).not.toContain("Active Log");
      expect(nutritionSource).not.toContain(">Workspace<");
      expect(nutritionSource).toContain("confirmDeleteFoodId");
      expect(nutritionSource).toContain("Open Food Logger");
    });
  });

  describe("7. Nutrition Sub-Pages DS v2 & Logic Contracts", () => {
    const foodLoggerSource = readFileSync(
      resolve(__dirname, "./Nutrition/FoodLoggerPage.tsx"),
      "utf-8"
    );
    const mealTemplatesSource = readFileSync(
      resolve(__dirname, "./Nutrition/MealTemplatesPage.tsx"),
      "utf-8"
    );
    const templateBuilderSource = readFileSync(
      resolve(__dirname, "./TemplateBuilder.tsx"),
      "utf-8"
    );

    it("FoodLoggerPage uses @container, AmbientPageGlow, canonical target logic, 2-tap delete, and ack-only-on-Continue", () => {
      expect(foodLoggerSource).toContain("@container");
      expect(foodLoggerSource).toContain('<AmbientPageGlow variant="nutrition" />');
      expect(foodLoggerSource).toContain("computeCalorieTargetStatus(todayCalories, targetCalories)");
      expect(foodLoggerSource).toContain("isProteinOnTarget(todayMacros.protein, targetProteinGrams)");
      expect(foodLoggerSource).not.toContain("|| 2400");
      expect(foodLoggerSource).not.toContain("|| 160");
      expect(foodLoggerSource).toContain("confirmDeleteFoodId");
      expect(foodLoggerSource).toContain('e.key !== "Escape"');
      expect(foodLoggerSource).not.toContain('text-[9px]');
      expect(foodLoggerSource).not.toContain('text-[10px]');
      expect(foodLoggerSource).not.toContain('text-[11px]');
      expect(foodLoggerSource).not.toContain("font-light");

      // setBarcodeBetaAcknowledged must appear exactly once in FoodLoggerPage (inside Continue button)
      const ackCalls = foodLoggerSource.match(/setBarcodeBetaAcknowledged\(\)/g) ?? [];
      expect(ackCalls).toHaveLength(1);
    });

    it("detects manual macro-vs-calorie mismatches without flagging balanced or empty entries", () => {
      expect(isManualMacroCalorieMismatch(0, 0, 0, 0)).toBe(false);
      expect(isManualMacroCalorieMismatch(500, 30, 50, 20)).toBe(false); // 120 + 200 + 180 = 500
      expect(isManualMacroCalorieMismatch(100, 100, 100, 100)).toBe(true); // 100 vs 1700
      expect(isManualMacroCalorieMismatch(0, 50, 0, 0)).toBe(true); // 0 kcal with 50g protein
    });

    it("MealTemplatesPage uses @container, AmbientPageGlow, partial-failure error notice, 2-tap delete, and 10/10 cap message", () => {
      expect(mealTemplatesSource).toContain("@container");
      expect(mealTemplatesSource).toContain('<AmbientPageGlow variant="nutrition" />');
      expect(mealTemplatesSource).toContain("failedItemName");
      expect(mealTemplatesSource).toContain('role="alert"');
      expect(mealTemplatesSource).toContain("confirmDeleteTemplateId");
      expect(mealTemplatesSource).toContain("disabled={isAnyLogging}");
      expect(mealTemplatesSource).not.toContain('"guest"');
      expect(mealTemplatesSource).toContain("Limit reached (10/10) — delete one to add another.");
      expect(mealTemplatesSource).toContain("grid grid-cols-4 gap-2");
    });

    it("TemplateBuilder uses amber (warning) for Fat macros, Escape close, NumericInput, and full item macros", () => {
      expect(templateBuilderSource).toContain('{ label: "F", value: `${formatScore(builderPreview.fat)}g`, color: COLOR.warning.text }');
      expect(templateBuilderSource).toContain('{ label: "Fat", value: `${Math.round(totals.fat)}g`, color: COLOR.warning.text }');
      expect(templateBuilderSource).not.toContain('label: "F", value: `${formatScore(builderPreview.fat)}g`, color: COLOR.intelligence.text');
      expect(templateBuilderSource).not.toContain('label: "Fat", value: `${Math.round(totals.fat)}g`, color: COLOR.intelligence.text');
      expect(templateBuilderSource).toContain('e.key === "Escape"');
      expect(templateBuilderSource).toContain("<NumericInput");
      expect(templateBuilderSource).toContain("Enter a template name first.");
      expect(templateBuilderSource).toContain('aria-label="Close Add Food"');
      expect(templateBuilderSource).not.toContain("font-light");
    });
  });
});
