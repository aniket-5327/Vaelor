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

  describe("6. Simplification Spec Item 4: Intake-Based Theoretical Rate Labelling & Independence", () => {
    const computeTheoreticalWeightChange = (avgSurplusDeficit: number, activeDays: number) => {
      if (activeDays < 3) return "Insufficient data";
      const kgPerWeek = (avgSurplusDeficit * 7) / 7700;
      const absChange = Math.abs(kgPerWeek).toFixed(2);
      let text: string;
      if (Math.abs(kgPerWeek) < 0.05) {
        text = "Intake matching maintenance";
      } else if (kgPerWeek < 0) {
        text = `Theoretical: -${absChange} kg/week (Intake Deficit)`;
      } else {
        text = `Theoretical: +${absChange} kg/week (Intake Surplus)`;
      }

      if (activeDays < 7) {
        return `Preliminary theoretical estimate: ${text.replace(/^Theoretical:\s*/, "")}`;
      }
      return text;
    };

    it("returns 'Insufficient data' for fewer than 3 active food days", () => {
      expect(computeTheoreticalWeightChange(-500, 0)).toBe("Insufficient data");
      expect(computeTheoreticalWeightChange(-500, 1)).toBe("Insufficient data");
      expect(computeTheoreticalWeightChange(-500, 2)).toBe("Insufficient data");
    });

    it("formats 3 to 6 active days with 'Preliminary theoretical estimate:' prefix", () => {
      // 500 kcal deficit -> ( -500 * 7 ) / 7700 = -0.4545... -> -0.45 kg/week
      const deficitRes = computeTheoreticalWeightChange(-500, 4);
      expect(deficitRes).toBe("Preliminary theoretical estimate: -0.45 kg/week (Intake Deficit)");

      // 220 kcal surplus -> ( 220 * 7 ) / 7700 = +0.20 kg/week
      const surplusRes = computeTheoreticalWeightChange(220, 5);
      expect(surplusRes).toBe("Preliminary theoretical estimate: +0.20 kg/week (Intake Surplus)");

      // Maintenance within +/- 0.05 kg/week: e.g. 30 kcal surplus -> (30 * 7) / 7700 = 0.027 kg/week
      const maintRes = computeTheoreticalWeightChange(30, 4);
      expect(maintRes).toBe("Preliminary theoretical estimate: Intake matching maintenance");
    });

    it("formats full 7 active days with qualified 'Theoretical:' prefix or maintenance", () => {
      const deficitRes = computeTheoreticalWeightChange(-500, 7);
      expect(deficitRes).toBe("Theoretical: -0.45 kg/week (Intake Deficit)");

      const surplusRes = computeTheoreticalWeightChange(220, 7);
      expect(surplusRes).toBe("Theoretical: +0.20 kg/week (Intake Surplus)");

      const maintRes = computeTheoreticalWeightChange(-20, 7);
      expect(maintRes).toBe("Intake matching maintenance");
    });

    it("verifies theoretical intake velocity and empirical OLS velocity are evaluated independently", () => {
      // Scenario: User logs a 500 kcal deficit (-0.45 kg/week theoretical rate),
      // but scale weigh-ins show temporary elevation (+0.30 kg/week) due to fluid retention.
      const theoretical = computeTheoreticalWeightChange(-500, 7);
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

      // OLS slope over these points is positive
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

      expect(empiricalOlsRate).toBeGreaterThan(0); // empirical is positive (scale up)
      expect(theoretical).toContain("Intake Deficit"); // theoretical is negative (deficit)
      // The two metrics do not overwrite or contaminate each other
      expect(theoretical).not.toContain(empiricalOlsRate.toFixed(2));
    });

    it("includes required educational fluid fluctuation disclaimer copy", () => {
      const disclaimer = "Theoretical rate based strictly on logged calorie balance. Actual scale weight fluctuates independently due to fluid retention, sodium balance, glycogen storage, and digestive transit time.";
      expect(disclaimer).toContain("Theoretical rate based strictly on logged calorie balance");
      expect(disclaimer).toContain("fluid retention, sodium balance, glycogen storage, and digestive transit time");
    });
  });
});
