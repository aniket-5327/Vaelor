import { describe, it, expect } from "vitest";
import {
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

    it("empty-state description states 3-day minimum and Monday close", () => {
      expect(WEEKLY_REPORT_EMPTY_STATE.description).toContain("3 days");
      expect(WEEKLY_REPORT_EMPTY_STATE.description).toContain("Monday");
    });
  });
});
