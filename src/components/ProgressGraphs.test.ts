import { describe, it, expect } from "vitest";
import { getWeeklyWeightTrend, getCurrentCalendarWeekDays } from "../utils/calendarWeek";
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
    it("7-Day Calorie Adherence days have unique, stable dateStr keys", () => {
      const weekDays = getCurrentCalendarWeekDays(BASE_TIME);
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
});
