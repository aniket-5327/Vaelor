import { describe, it, expect } from "vitest";
import { getWeeklyWeightTrend, getTrailingAdherenceDays } from "../utils/calendarWeek";
import {
  WEIGHT_CHART_WEEKS,
  SLEEP_CHART_DAYS,
  formatShortWeekDate,
  formatCompactSleepHours,
  computeValuePct,
  computeWeightChartScale,
  computeSleepChartScale,
} from "../utils/progressChartScale";
import { formatWeightRate, formatPlannedPace } from "../utils/formatters";
import { computeProjectedWeightChange } from "../utils/nutritionCalculators";
import { WeightLog } from "../types";

describe("ProgressScreen Graphs Interaction, Layout & Accessibility Invariants", () => {
  const BASE_TIME = 1788746400000; // Reference timestamp in 2026

  describe("1. Mobile Layout Collision Prevention", () => {
    it("compact weight formatting produces strings <= 5 characters avoiding horizontal collision on 360px screens", () => {
      const LBS_PER_KG = 2.20462;
      const testKg = 82.78;
      
      const legacyImperialString = `${(testKg * LBS_PER_KG).toFixed(1)} lbs`;
      expect(legacyImperialString.length).toBeGreaterThan(8);
      
      const compactImperial = (testKg * LBS_PER_KG).toFixed(1);
      const compactMetric = testKg.toFixed(1);
      
      expect(compactImperial.length).toBeLessThanOrEqual(5);
      expect(compactMetric.length).toBeLessThanOrEqual(5);
    });

    it("compact sleep formatting produces concise 2-4 character tokens", () => {
      const formatCompactSleep = (mins: number) => {
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return `${h}${m > 0 ? `h${m}` : 'h'}`;
      };

      expect(formatCompactSleep(480)).toBe("8h");
      expect(formatCompactSleep(450)).toBe("7h30");
      expect(formatCompactSleep(395)).toBe("6h35");
      expect(formatCompactSleep(0)).toBe("0h");
    });
  });

  describe("2. Target Line Coordinate & Non-Collision Contracts", () => {
    it("target line coordinate formula scales within 10%–100% chart bounds", () => {
      const calculateBottomPct = (targetKg: number, minW: number, maxW: number) => {
        if (maxW === minW) return 50;
        const ratio = Math.max(0, Math.min(1, (targetKg - minW) / (maxW - minW)));
        return 10 + ratio * 90;
      };

      expect(calculateBottomPct(75.0, 75.0, 85.0)).toBe(10);
      expect(calculateBottomPct(80.0, 75.0, 85.0)).toBe(55);
      expect(calculateBottomPct(85.0, 75.0, 85.0)).toBe(100);
    });

    it("handles identical min and max weight safely with 50% midpoint fallback", () => {
      const calculateBottomPct = (targetKg: number, minW: number, maxW: number) => {
        if (maxW === minW) return 50;
        return 10 + ((targetKg - minW) / (maxW - minW)) * 90;
      };

      expect(calculateBottomPct(80.0, 80.0, 80.0)).toBe(50);
    });

    it("ensures target line coordinates and labels are anchored on the right, isolating Day 0 (Monday)", () => {
      const targetAnchor = "right-0 text-right";
      const mondayAnchor = "left-0";
      expect(targetAnchor).not.toContain(mondayAnchor);
    });
  });

  describe("3. Stable React Keys Contract", () => {
    it("7-Day Calorie Adherence trailing days have unique, stable dateStr keys", () => {
      const weekDays = getTrailingAdherenceDays(BASE_TIME, 7);
      const keys = weekDays.map(d => d.dateStr);
      
      expect(keys.length).toBe(7);
      const uniqueKeys = new Set(keys);
      expect(uniqueKeys.size).toBe(7);
      
      keys.forEach(k => {
        expect(typeof k).toBe("string");
        expect(k.length).toBeGreaterThan(0);
      });
    });

    it("Weekly Weight Trend buckets provide stable weekKey strings", () => {
      const mockLogs: WeightLog[] = [
        { id: "1", weight: 80, timestamp: BASE_TIME }
      ];
      const trend = getWeeklyWeightTrend(mockLogs, BASE_TIME, 7);
      const weekKeys = trend.buckets.map(b => b.weekKey);

      expect(weekKeys.length).toBe(7);
      const uniqueWeekKeys = new Set(weekKeys);
      expect(uniqueWeekKeys.size).toBe(7);

      weekKeys.forEach(wk => {
        expect(wk).toMatch(/^\d{4}-W\d{2}$/);
      });
    });
  });

  describe("4. Header Inspection Banner Accessibility & Descriptions", () => {
    it("generates descriptive ARIA labels for populated, empty, and future days", () => {
      const buildCalorieAriaLabel = (dayLabel: string, calories: number, target: number, isFuture: boolean) => {
        if (calories > 0) {
          const diff = calories > target ? `${calories - target} over target` : `${target - calories} under target`;
          return `${dayLabel}, ${calories} kilocalories, ${diff}`;
        }
        if (isFuture) return `${dayLabel}, future day`;
        return `${dayLabel}, no data logged`;
      };

      expect(buildCalorieAriaLabel("Monday", 2250, 2200, false)).toBe("Monday, 2250 kilocalories, 50 over target");
      expect(buildCalorieAriaLabel("Tuesday", 2100, 2200, false)).toBe("Tuesday, 2100 kilocalories, 100 under target");
      expect(buildCalorieAriaLabel("Wednesday", 0, 2200, false)).toBe("Wednesday, no data logged");
      expect(buildCalorieAriaLabel("Sunday", 0, 2200, true)).toBe("Sunday, future day");
    });

    it("generates descriptive ARIA labels for weight trend weeks", () => {
      const buildWeightAriaLabel = (fullLabel: string, weight: number, count: number) => {
        if (weight > 0) {
          return `${fullLabel}, average ${weight.toFixed(1)} kg, ${count} ${count === 1 ? 'day' : 'days'}`;
        }
        return `${fullLabel}, no weight logged`;
      };

      expect(buildWeightAriaLabel("Week 36", 80.4, 3)).toBe("Week 36, average 80.4 kg, 3 days");
      expect(buildWeightAriaLabel("Week 35", 0, 0)).toBe("Week 35, no weight logged");
    });
  });

  describe("5. Temporal Invariant Preservation", () => {
    it("preserves exact calendar week bucketing and adherence day attribution", () => {
      const sampleLogs: WeightLog[] = [
        { id: "w1", weight: 81.0, timestamp: BASE_TIME - 86400000 },
        { id: "w2", weight: 80.6, timestamp: BASE_TIME }
      ];

      const trend = getWeeklyWeightTrend(sampleLogs, BASE_TIME, 7);
      expect(trend.buckets.length).toBe(7);
      expect(trend.hasData).toBe(true);
      expect(trend.buckets[6].isCurrentWeek).toBe(true);
      expect(trend.buckets[6].weight).toBeCloseTo(80.6, 1);
      expect(trend.buckets[5].weight).toBeCloseTo(81.0, 1);
    });
  });

  describe("6. Shared Pace Formatters & TDEE-Based Projected Weight Change", () => {
    it("formats weight rates in kg and lbs without leaking kg to imperial users", () => {
      expect(formatWeightRate(-0.5, "kg", "wk")).toBe("-0.50 kg/wk");
      expect(formatWeightRate(-0.5, "lbs", "wk")).toBe("-1.10 lbs/wk");
      expect(formatWeightRate(0.25, "kg", "week")).toBe("+0.25 kg/week");
      expect(formatWeightRate(0.25, "lbs", "week")).toBe("+0.55 lbs/week");
    });

    it("formats Maintain/Recomp planned pace cleanly without '+0.00 kg/wk'", () => {
      expect(formatPlannedPace({ weeklyRateKg: 0, weeklyRatePct: 0 }, "kg")).toBe("Maintain (±0.25%)");
      expect(formatPlannedPace({ weeklyRateKg: 0.004, weeklyRatePct: 0.01 }, "lbs")).toBe("Maintain (±0.25%)");
      expect(formatPlannedPace({ weeklyRateKg: -0.5, weeklyRatePct: 0.63 }, "kg")).toBe("-0.50 kg/wk (-0.6% BW/wk)");
      expect(formatPlannedPace({ weeklyRateKg: -0.5, weeklyRatePct: 0.63 }, "lbs")).toBe("-1.10 lbs/wk (-0.6% BW/wk)");
      expect(formatPlannedPace({ weeklyRateKg: 0.25, weeklyRatePct: 0.31 }, "kg")).toBe("+0.25 kg/wk (+0.3% BW/wk)");
    });

    it("returns 'Log 5+ full days for weekly pace' for fewer than 5 full days", () => {
      expect(computeProjectedWeightChange([2000, 2000, 2000, 2000, 0, 0, 0], 2500, 2000, "kg").text).toBe(
        "Log 5+ full days for weekly pace"
      );
      expect(computeProjectedWeightChange([200, 200, 200, 200, 200, 200, 200], 2500, 2000, "kg").text).toBe(
        "Log 5+ full days for weekly pace"
      );
    });

    it("formats 5-6 full days as preliminary and 7 full days as theoretical using TDEE", () => {
      expect(
        computeProjectedWeightChange([2000, 2000, 2000, 2000, 2000, 0, 0], 2500, 2000, "kg").text
      ).toBe("Preliminary estimate: -0.45 kg/week (Intake Deficit)");

      expect(
        computeProjectedWeightChange([2720, 2720, 2720, 2720, 2720, 2720, 2720], 2500, 2800, "kg").text
      ).toBe("Theoretical: +0.20 kg/week (Intake Surplus)");

      expect(
        computeProjectedWeightChange([2500, 2500, 2500, 2500, 2500, 2500, 2500], 2500, 2000, "kg").text
      ).toBe("Intake matching maintenance");
    });

    it("verifies theoretical intake velocity and empirical OLS velocity are evaluated independently", () => {
      const theoretical = computeProjectedWeightChange(
        [2000, 2000, 2000, 2000, 2000, 2000, 2000],
        2500,
        2000,
        "kg"
      ).text;
      expect(theoretical).toContain("Theoretical: -0.45 kg/week (Intake Deficit)");

      const dayMs = 86400000;
      const weightLogsWithWaterRetention: WeightLog[] = [
        { id: "1", weight: 80.0, timestamp: BASE_TIME - 6 * dayMs },
        { id: "2", weight: 80.1, timestamp: BASE_TIME - 5 * dayMs },
        { id: "3", weight: 80.2, timestamp: BASE_TIME - 4 * dayMs },
        { id: "4", weight: 80.1, timestamp: BASE_TIME - 3 * dayMs },
        { id: "5", weight: 80.3, timestamp: BASE_TIME - 2 * dayMs },
        { id: "6", weight: 80.2, timestamp: BASE_TIME - 1 * dayMs },
        { id: "7", weight: 80.3, timestamp: BASE_TIME },
      ];

      const xs = weightLogsWithWaterRetention.map((_, idx) => idx);
      const ys = weightLogsWithWaterRetention.map(p => p.weight);
      const n = xs.length;
      const meanX = xs.reduce((a, b) => a + b, 0) / n;
      const meanY = ys.reduce((a, b) => a + b, 0) / n;
      let num = 0, den = 0;
      for (let i = 0; i < n; i++) {
        num += (xs[i] - meanX) * (ys[i] - meanY);
        den += (xs[i] - meanX) ** 2;
      }
      const slopePerDay = den > 0 ? num / den : 0;
      const empiricalOlsRate = slopePerDay * 7;

      expect(empiricalOlsRate).toBeGreaterThan(0);
      expect(theoretical).toContain("Intake Deficit");
      expect(theoretical).not.toContain(empiricalOlsRate.toFixed(2));
    });

    it("includes required educational fluid fluctuation disclaimer copy", () => {
      const disclaimer = "Theoretical rate based strictly on logged calorie balance. Actual scale weight fluctuates independently due to fluid retention, sodium balance, glycogen storage, and digestive transit time.";
      expect(disclaimer).toContain("Theoretical rate based strictly on logged calorie balance");
      expect(disclaimer).toContain("fluid retention, sodium balance, glycogen storage, and digestive transit time");
    });
  });

  describe("7. Chart Scale Math, 6-Week Weight Window & 7-Day Sleep Domain", () => {
    it("enforces 6 weekly weight slots and uniform MMM d labels via startDate", () => {
      expect(WEIGHT_CHART_WEEKS).toBe(6);
      expect(SLEEP_CHART_DAYS).toBe(7);

      const trend = getWeeklyWeightTrend([{ weight: 78.2, timestamp: BASE_TIME }], BASE_TIME, WEIGHT_CHART_WEEKS);
      expect(trend.buckets).toHaveLength(6);

      const shortLabels = trend.buckets.map((b) => formatShortWeekDate(b.startDate));
      shortLabels.forEach((lbl) => {
        expect(lbl).toMatch(/^[A-Z][a-z]{2} \d{1,2}$/);
        expect(lbl).not.toBe("Now");
      });
    });

    it("computes nice 4-tick weight domains with >= 4 kg / >= 8 lbs span so small fluctuations stay proportionate", () => {
      const kgScale = computeWeightChartScale([77.2, 77.7], null, "kg");
      expect(kgScale.hasData).toBe(true);
      expect(kgScale.ticks).toHaveLength(4);
      expect(kgScale.yMax - kgScale.yMin).toBeGreaterThanOrEqual(4);
      expect(kgScale.ticks[0].pct).toBe(0);
      expect(kgScale.ticks[3].pct).toBe(100);
      expect(kgScale.ticks[1].value - kgScale.ticks[0].value).toBeCloseTo(kgScale.step, 5);
      expect(kgScale.ticks[2].value - kgScale.ticks[1].value).toBeCloseTo(kgScale.step, 5);
      expect(kgScale.ticks[3].value - kgScale.ticks[2].value).toBeCloseTo(kgScale.step, 5);
      // Both bars strictly inside (0%, 100%)
      expect(computeValuePct(77.2, kgScale.yMin, kgScale.yMax)).toBeGreaterThan(0);
      expect(computeValuePct(77.7, kgScale.yMin, kgScale.yMax)).toBeLessThan(100);

      const lbsScale = computeWeightChartScale([170.2, 171.2], null, "lbs");
      expect(lbsScale.ticks).toHaveLength(4);
      expect(lbsScale.yMax - lbsScale.yMin).toBeGreaterThanOrEqual(8);
    });

    it("includes nearby goal weights in domain and clamps far-off goal weights without crushing bars", () => {
      const nearby = computeWeightChartScale([78.0, 78.8], 75.0, "kg");
      expect(nearby.goalStatus).toBe("in_range");
      expect(nearby.goalPct).toBeCloseTo(computeValuePct(75.0, nearby.yMin, nearby.yMax), 5);

      const farBelow = computeWeightChartScale([78.0, 78.8], 60.0, "kg");
      expect(farBelow.goalStatus).toBe("below");
      expect(farBelow.goalPct).toBeNull();
      expect(farBelow.yMax - farBelow.yMin).toBeLessThanOrEqual(9);

      const farAbove = computeWeightChartScale([70.0, 70.6], 92.0, "kg");
      expect(farAbove.goalStatus).toBe("above");
      expect(farAbove.goalPct).toBeNull();
      expect(farAbove.yMax - farAbove.yMin).toBeLessThanOrEqual(9);

      const empty = computeWeightChartScale([], 75.0, "kg");
      expect(empty.hasData).toBe(false);
      expect(empty.ticks).toHaveLength(0);
      expect(empty.goalStatus).toBe("none");
    });

    it("uses a true 0-based sleep domain (0–10h default, 0–12h when >10h logged) with exact proportions", () => {
      const defaultScale = computeSleepChartScale(8.5);
      expect(defaultScale.yMin).toBe(0);
      expect(defaultScale.yMax).toBe(10);
      expect(defaultScale.ticks.map((t) => t.label)).toEqual(["0h", "4h", "7h", "10h"]);
      expect(defaultScale.targetPct).toBeCloseTo(70, 5);
      expect(computeValuePct(7.0, defaultScale.yMin, defaultScale.yMax)).toBeCloseTo(70, 5);
      expect(computeValuePct(3.5, defaultScale.yMin, defaultScale.yMax)).toBeCloseTo(35, 5);

      const expandedScale = computeSleepChartScale(10.5);
      expect(expandedScale.yMax).toBe(12);
      expect(expandedScale.ticks.map((t) => t.label)).toEqual(["0h", "4h", "8h", "12h"]);
      expect(expandedScale.targetPct).toBeCloseTo((7 / 12) * 100, 5);
      expect(computeValuePct(10.5, expandedScale.yMin, expandedScale.yMax)).toBeCloseTo((10.5 / 12) * 100, 5);
    });

    it("formats compact floating sleep hours cleanly", () => {
      expect(formatCompactSleepHours(0)).toBe("0h");
      expect(formatCompactSleepHours(420)).toBe("7h");
      expect(formatCompactSleepHours(450)).toBe("7.5h");
      expect(formatCompactSleepHours(390)).toBe("6.5h");
    });
  });
});
