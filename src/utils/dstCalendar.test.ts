import { beforeEach, describe, expect, it } from "vitest";
import { installFakeLocalStorage } from "../test/fakeLocalStorage";
import { createHealthDataConsentRecord, saveHealthDataConsent } from "./consent";
import { calendarDaysBetween, shiftCalendarDays, getAdherenceDateStr } from "./timeTracker";
import { computeCalibration, computeRecoveryData } from "./recoveryEngine";
import type { FoodLog, SleepLog, WeightLog } from "../types";

beforeEach(() => {
  installFakeLocalStorage();
  saveHealthDataConsent(createHealthDataConsentRecord(true));
});

describe("DST-safe calendar-day and rolling-window math", () => {
  it("computes exact calendar days across spring-forward and fall-back dates", () => {
    // Mar 7 -> Mar 11, 2026 spans 4 calendar days (95h in US/Eastern DST spring-forward)
    expect(calendarDaysBetween(new Date(2026, 2, 7, 8, 0), new Date(2026, 2, 11, 8, 0))).toBe(4);
    // Mar 1 -> Mar 29, 2026 spans 28 calendar days (671h in US/Eastern DST spring-forward)
    expect(calendarDaysBetween(new Date(2026, 2, 1, 0, 0), new Date(2026, 2, 29, 0, 0))).toBe(28);
    // Oct 25 -> Nov 1, 2026 spans 7 calendar days (169h in US/Eastern DST fall-back)
    expect(calendarDaysBetween(new Date(2026, 9, 25, 5, 0), new Date(2026, 10, 1, 5, 0))).toBe(7);
  });

  it("shiftCalendarDays preserves local wall-clock date and time across 7 and 28 days", () => {
    const ref = new Date(2026, 10, 1, 5, 0, 0, 0).getTime();
    const back7 = new Date(shiftCalendarDays(ref, -7));
    expect(back7.getFullYear()).toBe(2026);
    expect(back7.getMonth()).toBe(9);
    expect(back7.getDate()).toBe(25);
    expect(back7.getHours()).toBe(5);
    expect(back7.getMinutes()).toBe(0);

    const mar29 = new Date(2026, 2, 29, 8, 0, 0, 0).getTime();
    const back28 = new Date(shiftCalendarDays(mar29, -28));
    expect(back28.getFullYear()).toBe(2026);
    expect(back28.getMonth()).toBe(2);
    expect(back28.getDate()).toBe(1);
    expect(back28.getHours()).toBe(8);
  });

  it("accepts a 4-calendar-day weight trend span even when raw elapsed ms < 4 * 86400000", () => {
    // Late evening Day 0 (22:00) through early morning Day 4 (06:00) = 80h (< 96h) but 4 adherence days
    const day0 = new Date(2026, 2, 7, 22, 0, 0, 0).getTime();
    const day2 = new Date(2026, 2, 9, 8, 0, 0, 0).getTime();
    const day4 = new Date(2026, 2, 11, 6, 0, 0, 0).getTime();

    const weights: WeightLog[] = [
      { id: "w1", weight: 80.5, timestamp: day0, adherenceDay: getAdherenceDateStr(day0) },
      { id: "w2", weight: 80.2, timestamp: day2, adherenceDay: getAdherenceDateStr(day2) },
      { id: "w3", weight: 79.9, timestamp: day4, adherenceDay: getAdherenceDateStr(day4) },
    ];

    const res = computeRecoveryData({
      foodLogs: [],
      sleepLogs: [],
      weightLogs: weights,
      currentTime: day4 + 3600_000,
      targetCals: 2200,
      targetPro: 160,
      targetCarbs: 220,
      targetFats: 70,
      strategy: "Cut",
      bodyweightFallback: 80,
    });

    expect(res.hasReliableWeightTrend).toBe(true);
  });

  it("resets calibration epoch across an exact 28-calendar-day gap", () => {
    const foodLogs: FoodLog[] = [];
    const sleepLogs: SleepLog[] = [];

    // 7 consecutive logged days ending Mar 1, 2026 (earned calibration)
    for (let d = 23; d <= 29; d++) {
      const month = d <= 28 ? 1 : 2; // Feb 23..28, Mar 1
      const day = d <= 28 ? d : 1;
      const ts = new Date(2026, month, day, 12, 0, 0, 0).getTime();
      foodLogs.push({ id: `f_${d}`, name: "Meal", calories: 2200, protein: 160, carbs: 220, fats: 70, timestamp: ts, adherenceDay: getAdherenceDateStr(ts) });
      sleepLogs.push({ id: `s_${d}`, totalMinutes: 480, quality: "Good", timestamp: ts, adherenceDay: getAdherenceDateStr(ts) });
    }

    // Resume on Mar 29, 2026 (exact 28-calendar-day gap from Mar 1)
    const resumeTs = new Date(2026, 2, 29, 12, 0, 0, 0).getTime();
    foodLogs.push({ id: "f_resume", name: "Meal", calories: 2200, protein: 160, carbs: 220, fats: 70, timestamp: resumeTs, adherenceDay: getAdherenceDateStr(resumeTs) });
    sleepLogs.push({ id: "s_resume", totalMinutes: 480, quality: "Good", timestamp: resumeTs, adherenceDay: getAdherenceDateStr(resumeTs) });

    const cal = computeCalibration(foodLogs, sleepLogs, resumeTs);
    expect(cal.calibrationComplete).toBe(false);
    expect(cal.calibrationProgressDays).toBe(1);
  });
});
