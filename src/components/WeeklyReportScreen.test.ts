import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  WeeklyReportScreen,
  generateReportText,
  WEEKLY_REPORT_EMPTY_STATE,
} from "./WeeklyReportScreen";
import { WeeklySnapshot } from "../types";

describe("WeeklyReportScreen Unit & Copy Tests", () => {
  const baseSnapshot: WeeklySnapshot = {
    snapshotVersion: 2,
    weekKey: "2026-W36",
    weekNumber: 36,
    startDate: "2026-08-31",
    endDate: "2026-09-06",
    weekStartTimestamp: 1788139800000,
    weekEndTimestampExclusive: 1788744600000,
    label: "Week 36, 2026",
    dayRange: "Aug 31 – Sep 6, 2026",
    timestamp: 1788745000000,
    finalScore: 85,
    oneSentence: "Strong week with consistent tracking.",
    coachParagraph: "Great nutrition and sleep execution.",
    dataConfidencePct: 100,
    sleepScore: 85,
    nutritionScore: 85,
    consistencyScore: 85,
    weightTrendScore: 85,
    avgDailyCals: 2200,
    targetCals: 2200,
    calDelta: 0,
    calAdherenceDays: 3,
    avgDailyPro: 160,
    targetPro: 160,
    proDelta: 0,
    proAdherenceDays: 3,
    avgDailyCarbs: 220,
    targetCarbs: 220,
    avgDailyFats: 70,
    targetFats: 70,
    avgSleepHours: 8.0,
    weeklyWeightDelta: 0,
    recentWeight: [],
    strategy: "Maintain",
    cnsStatus: "High Readiness",
    cnsSub: "",
    cnsColor: "text-emerald-400",
    warnings: [],
    topActions: [
      {
        title: "Maintain Consistency",
        context: "Adherence is strong.",
        action: "Keep hitting daily targets.",
        impact: 5,
      },
    ],
  };

  describe("1. Partial-week report text uses availableDaysCount", () => {
    it("uses availableDaysCount as denominator for calories and protein adherence", () => {
      const partialSnap: WeeklySnapshot = {
        ...baseSnapshot,
        isPartialWeek: true,
        availableDaysCount: 4, // e.g. Thursday signup
        calAdherenceDays: 3,
        proAdherenceDays: 3,
      };

      const text = generateReportText(partialSnap);

      expect(text).toContain("• Calories on target: 3/4 days");
      expect(text).toContain("• Protein on target: 3/4 days");
      expect(text).not.toContain("3/7 days");
    });
  });

  describe("2. Full-week report text falls back to 7", () => {
    it("uses 7 when availableDaysCount is undefined (e.g. legacy snapshots)", () => {
      const legacySnap: WeeklySnapshot = {
        ...baseSnapshot,
        availableDaysCount: undefined,
        calAdherenceDays: 5,
        proAdherenceDays: 4,
      };

      const text = generateReportText(legacySnap);

      expect(text).toContain("• Calories on target: 5/7 days");
      expect(text).toContain("• Protein on target: 4/7 days");
    });

    it("uses 7 when availableDaysCount is explicitly 7", () => {
      const fullWeekSnap: WeeklySnapshot = {
        ...baseSnapshot,
        availableDaysCount: 7,
        calAdherenceDays: 6,
        proAdherenceDays: 6,
      };

      const text = generateReportText(fullWeekSnap);

      expect(text).toContain("• Calories on target: 6/7 days");
      expect(text).toContain("• Protein on target: 6/7 days");
    });
  });

  describe("3. Empty-state copy verification", () => {
    it("empty-state description does not claim that 7 tracking days are required", () => {
      expect(WEEKLY_REPORT_EMPTY_STATE.description).not.toContain("7 days");
      expect(WEEKLY_REPORT_EMPTY_STATE.description).not.toContain("7 tracking days");
    });

    it("empty-state description states 4+ available days and 3+ logged days", () => {
      expect(WEEKLY_REPORT_EMPTY_STATE.description).toContain("4+ days available");
      expect(WEEKLY_REPORT_EMPTY_STATE.description).toContain("3+ logged days");
    });
  });

  describe("4. Step C2 unified thresholds, tiers, weight units, and narrative invariants", () => {
    it("includes Completed week (Mon–Sun), carbs, fats, lbs weight trend, and Below 3-day minimum in report text", () => {
      const snap: WeeklySnapshot = {
        ...baseSnapshot,
        weeklyWeightDelta: -0.5,
        hasReliableWeightTrend: true,
        trainingSummary: {
          hasTrainingData: true,
          workoutsCompleted: 2,
          isEligible: false,
          totalSetsPerformed: 18,
          totalRecommendedSets: 30,
          volumeAdherencePct: 60,
          muscleGroupsTrained: ["Chest", "Back"],
        } as WeeklySnapshot["trainingSummary"],
      };
      const text = generateReportText(snap, "lbs");
      expect(text).toContain("Completed week (Mon–Sun)");
      expect(text).toContain("• Avg carbs: 220g/day");
      expect(text).toContain("• Avg fats: 70g/day");
      expect(text).toContain("• Weekly change: -1.10 lbs/wk");
      expect(text).toContain("Below 3-day minimum · 2/3 days");
      expect(text).not.toContain("Calibrating · 2/3 days");
    });

    it("uses computeCalorieTargetStatus (90-110%) and isProteinOnTarget (>=90%) instead of ±100 kcal / -15g", () => {
      // +120 kcal on 2200 (+5.5%) is ON TARGET (emerald); 144g on 160g (-16g, exact 90%) is ON TARGET (emerald)
      const snap: WeeklySnapshot = {
        ...baseSnapshot,
        avgDailyCals: 2320,
        targetCals: 2200,
        calDelta: 120,
        avgDailyPro: 144,
        targetPro: 160,
        proDelta: -16,
      };
      const html = renderToStaticMarkup(
        React.createElement(WeeklyReportScreen, { snapshots: [snap], weightUnit: "kg" })
      );
      expect(html).toContain("+120");
      expect(html).toContain("-16g");
      expect(html).not.toContain("color-danger-text");
      expect(html).not.toContain("color-warning-border");
    });

    it("aligns score tiers to 70/50 (amber for 50-69, red for <50, never indigo for 50-69)", () => {
      const modHtml = renderToStaticMarkup(
        React.createElement(WeeklyReportScreen, {
          snapshots: [{ ...baseSnapshot, finalScore: 60 }],
        })
      );
      const heroBlock = modHtml.match(/Week in Review[\s\S]*?<\/div><div class="flex flex-col gap-3"/)?.[0] ?? "";
      expect(heroBlock).toContain("color-warning-border");
      expect(heroBlock).not.toContain("color-intelligence");
      expect(modHtml).toContain("bg-[var(--color-warning)]");
      expect(modHtml).toContain("color-warning-text");

      const lowHtml = renderToStaticMarkup(
        React.createElement(WeeklyReportScreen, {
          snapshots: [{ ...baseSnapshot, finalScore: 40 }],
        })
      );
      expect(lowHtml).toContain("color-danger-border");
    });

    it("renders Weight Trend card, exact Consistency numerator, secondary actions toggle, and lbs delta", () => {
      const snap: WeeklySnapshot = {
        ...baseSnapshot,
        weeklyWeightDelta: 0.5,
        hasReliableWeightTrend: true,
        consistencyDaysCount: 5,
        consistencyBasisLabel: "food + sleep",
        topActions: [
          { title: "Action 1", context: "C1", action: "Do 1", impact: 5 },
          { title: "Action 2", context: "C2", action: "Do 2", impact: 4 },
          { title: "Action 3", context: "C3", action: "Do 3", impact: 3 },
        ],
      };
      const html = renderToStaticMarkup(
        React.createElement(WeeklyReportScreen, { snapshots: [snap], weightUnit: "lbs" })
      );
      expect(html).toContain("Weight Trend");
      expect(html).toContain("+1.10 lbs/wk");
      expect(html).toContain("5/7 food + sleep days");
      expect(html).toContain("Completed week (Mon–Sun)");
      expect(html).toContain("View 2 more focus items");

      const noTrendHtml = renderToStaticMarkup(
        React.createElement(WeeklyReportScreen, {
          snapshots: [{ ...baseSnapshot, hasReliableWeightTrend: false, weeklyWeightDelta: 0.4 }],
        })
      );
      expect(noTrendHtml).toContain("Neutral (no trend)");
    });

    it("formats Dec 28, 2026 – Jan 3, 2027 report headers and share text as 'Week of Dec 28' without 'Week 53'", () => {
      const w53Snap: WeeklySnapshot = {
        ...baseSnapshot,
        weekKey: "2026-W53",
        weekNumber: 53,
        startDate: "2026-12-28",
        endDate: "2027-01-03",
        label: "Week 53, 2026",
        dayRange: "Dec 28, 2026 – Jan 3, 2027",
      };
      const olderSnap: WeeklySnapshot = {
        ...baseSnapshot,
        weekKey: "2026-W52",
        weekNumber: 52,
        startDate: "2026-12-21",
        endDate: "2026-12-27",
        label: "Week 52, 2026",
        dayRange: "Dec 21 – 27, 2026",
      };

      const shareText = generateReportText(w53Snap);
      expect(shareText).toContain("Week of Dec 28 · Dec 28, 2026 – Jan 3, 2027");
      expect(shareText).not.toContain("Week 53");

      const html = renderToStaticMarkup(
        React.createElement(WeeklyReportScreen, { snapshots: [olderSnap, w53Snap] })
      );
      expect(html).toContain("Week of Dec 28");
      expect(html).not.toContain("Week 53");
      expect(html).not.toContain("Week 52");
    });

    it("App.tsx snapshot generator uses distinct foodDates.size / sleepDates.size and canonical thresholds", () => {
      const appSource = readFileSync(resolve(__dirname, "../App.tsx"), "utf-8");
      expect(appSource).toContain("const nights = sleepDates.size;");
      expect(appSource).toContain("const td = foodDates.size;");
      expect(appSource).not.toContain("const nights = weekSleep.length;");
      expect(appSource).not.toContain("const td = weekFood.length;");
      expect(appSource).toContain('computeCalorieTargetStatus(cals, targetCals) === "on_target"');
      expect(appSource).toContain("isProteinOnTarget(pro, targetPro)");
      expect(appSource).toContain("else if (recoveryData.finalScore >= 70)");
      expect(appSource).toContain("else if (recoveryData.finalScore >= 50)");
      expect(appSource).toContain("days had at least one log");
      expect(appSource).not.toContain("days had complete logs");
      expect(appSource).not.toContain("days were fully logged");
    });
  });
});
