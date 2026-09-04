import { describe, it, expect } from "vitest";
import { evaluateProtocolRisk, parseTimelineWeeks } from "./protocolRiskEngine";

describe("protocolRiskEngine", () => {
  const baseBiometrics = {
    currentWeight: 66,
    tdee: 2294,
    calculatedTargetCalories: 2294,
  };

  describe("parseTimelineWeeks", () => {
    it("parses explicit week strings", () => {
      expect(parseTimelineWeeks("4 Weeks")).toBe(4);
      expect(parseTimelineWeeks("8 weeks")).toBe(8);
      expect(parseTimelineWeeks("12 WEEKS")).toBe(12);
      expect(parseTimelineWeeks("16 Weeks")).toBe(16);
      expect(parseTimelineWeeks("24 Weeks")).toBe(24);
      expect(parseTimelineWeeks("52 Weeks")).toBe(52);
    });

    it("parses months and years", () => {
      expect(parseTimelineWeeks("1 Month")).toBe(4);
      expect(parseTimelineWeeks("2 Months")).toBe(8);
      expect(parseTimelineWeeks("3 Months")).toBe(12);
      expect(parseTimelineWeeks("6 Months")).toBe(24);
      expect(parseTimelineWeeks("1 Year")).toBe(52);
    });

    it("falls back safely to 12 for invalid, zero, or negative inputs", () => {
      expect(parseTimelineWeeks(undefined)).toBe(12);
      expect(parseTimelineWeeks(null)).toBe(12);
      expect(parseTimelineWeeks("")).toBe(12);
      expect(parseTimelineWeeks("nonsense")).toBe(12);
      expect(parseTimelineWeeks(0)).toBe(12);
      expect(parseTimelineWeeks(-5)).toBe(12);
    });
  });

  describe("Cuts — Rate & Feasibility Classification", () => {
    it("classifies optimal cut (<= 0.75% BW/week)", () => {
      // 66 kg -> 60 kg in 12 weeks = -0.50 kg/wk (-0.76% BW/wk) -> wait, 0.50 / 66 = 0.757%
      // Let's test 66 kg -> 63 kg in 8 weeks = -0.375 -> 0.38 kg/wk (0.57% BW/wk)
      const res = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 63,
        targetTimeline: "8 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 1876,
      });

      expect(res.status).toBe("optimal");
      expect(res.weeklyRateKg).toBe(-0.38);
      expect(res.weeklyRatePct).toBe(0.57);
      expect(res.reasonCode).toBe("OPTIMAL");
      expect(res.isFloorClamped).toBe(false);
      expect(res.projectedRealisticWeeks).toBe(8);
    });

    it("classifies aggressive cut (> 0.75% and <= 1.00% BW/week)", () => {
      // 66 kg -> 60 kg in 8 weeks = -0.75 kg/wk = 1.14% -> wait, that's > 1.0%
      // For aggressive: let's test 80 kg -> 74 kg in 8 weeks = -0.75 kg/wk -> 0.75 / 80 = 0.94% BW/wk
      const res = evaluateProtocolRisk({
        currentWeight: 80,
        targetWeight: 74,
        targetTimeline: "8 Weeks",
        tdee: 2600,
        calculatedTargetCalories: 1775,
      });

      expect(res.status).toBe("aggressive");
      expect(res.weeklyRateKg).toBe(-0.75);
      expect(res.weeklyRatePct).toBe(0.94);
      expect(res.reasonCode).toBe("PACE_AGGRESSIVE");
      expect(res.isFloorClamped).toBe(false);
      expect(res.projectedRealisticWeeks).toBe(8);
    });

    it("classifies unsafe cut (> 1.00% BW/week without floor clamp)", () => {
      // 100 kg -> 88 kg in 8 weeks = -1.50 kg/wk = 1.50% BW/wk
      // TDEE = 3500, required cals = 3500 - 1650 = 1850 (well above 1200 floor)
      const res = evaluateProtocolRisk({
        currentWeight: 100,
        targetWeight: 88,
        targetTimeline: "8 Weeks",
        tdee: 3500,
        calculatedTargetCalories: 1850,
      });

      expect(res.status).toBe("unsafe");
      expect(res.weeklyRateKg).toBe(-1.50);
      expect(res.weeklyRatePct).toBe(1.50);
      expect(res.reasonCode).toBe("PACE_UNSAFE");
      expect(res.isFloorClamped).toBe(false);
      // Realistic weeks at 1.0% BW/wk (1.0 kg/wk): 12 kg / 1.0 = 12 weeks
      expect(res.projectedRealisticWeeks).toBe(12);
    });

    it("classifies floor-clamped cut as unsafe and calculates realistic timeline", () => {
      // 66 kg -> 60 kg in 4 weeks = -1.50 kg/wk (-2.27% BW/wk)
      // TDEE = 2294, raw required = 2294 - 1650 = 644 kcal
      // Clamped to 1202 kcal
      const res = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 60,
        targetTimeline: "4 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 1202,
        rawTargetCalories: 644,
        isFloorClamped: true,
      });

      expect(res.status).toBe("unsafe");
      expect(res.weeklyRateKg).toBe(-1.50);
      expect(res.weeklyRatePct).toBe(2.27);
      expect(res.isFloorClamped).toBe(true);
      expect(res.reasonCode).toBe("FLOOR_BREACH");
      expect(res.rawRequiredCalories).toBe(644);
      expect(res.recommendedCalories).toBe(1202);
      // Achievable weekly loss at 1200 floor: (2294 - 1200) * 7 / 7700 = 1094 * 7 / 7700 = 0.99 kg/wk
      // In 4 weeks: 0.99 * 4 = 3.96 -> ~4.0 kg achievable loss under the floor
      expect(res.achievableTotalLossKg).toBe(4.0);
      // Recommended safe boundary: 1.0% BW/wk = 0.66 kg/wk -> 6 kg / 0.66 = 9.09 -> Math.round = 9 weeks
      expect(res.maxRecommendedWeeklyKg).toBe(0.66);
      expect(res.projectedRealisticWeeks).toBe(9);
      expect(res.details[2]).toContain("The 1,200 kcal floor prevents achieving your requested rate in 4 weeks");
      expect(res.details[2]).toContain("4.0 kg");
      expect(res.details[3]).toContain("9 weeks");
    });
  });

  describe("Gains — Rate & Feasibility Classification", () => {
    it("classifies optimal gain (<= 0.25% BW/week)", () => {
      // 66 kg -> 68 kg in 12 weeks = +0.17 kg/wk (0.25% BW/wk)
      const res = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 68,
        targetTimeline: "12 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 2478,
      });

      expect(res.status).toBe("optimal");
      expect(res.weeklyRateKg).toBe(0.17);
      expect(res.weeklyRatePct).toBe(0.25);
      expect(res.reasonCode).toBe("OPTIMAL");
      expect(res.projectedRealisticWeeks).toBe(12);
    });

    it("classifies aggressive gain (> 0.25% and <= 0.50% BW/week)", () => {
      // 66 kg -> 69 kg in 12 weeks = +0.25 kg/wk (0.38% BW/wk)
      const res = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 69,
        targetTimeline: "12 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 2569,
      });

      expect(res.status).toBe("aggressive");
      expect(res.weeklyRateKg).toBe(0.25);
      expect(res.weeklyRatePct).toBe(0.38);
      expect(res.reasonCode).toBe("BULK_PACE_AGGRESSIVE");
    });

    it("classifies unsafe gain (> 0.50% BW/week)", () => {
      // 66 kg -> 72 kg in 4 weeks = +1.50 kg/wk (+2.27% BW/wk)
      const res = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 72,
        targetTimeline: "4 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 3944,
      });

      expect(res.status).toBe("unsafe");
      expect(res.weeklyRateKg).toBe(1.50);
      expect(res.weeklyRatePct).toBe(2.27);
      expect(res.reasonCode).toBe("BULK_PACE_UNSAFE");
      expect(res.headline).toBe("Weight gain pace substantially exceeds recommended range");
      // Realistic weeks at 0.5% BW/wk (0.33 kg/wk): 6 kg / 0.33 = 18.18 -> 19 weeks
      expect(res.projectedRealisticWeeks).toBe(19);
    });
  });

  describe("Boundary Conditions & Robustness", () => {
    it("handles target weight equal to current weight as optimal maintenance", () => {
      const res = evaluateProtocolRisk({
        ...baseBiometrics,
        targetWeight: 66,
        targetTimeline: "12 Weeks",
      });

      expect(res.status).toBe("optimal");
      expect(res.weeklyRateKg).toBe(0);
      expect(res.weeklyRatePct).toBe(0);
      expect(res.reasonCode).toBe("MAINTENANCE");
    });

    it("handles negligible delta (+-0.1 kg) as optimal maintenance", () => {
      const res = evaluateProtocolRisk({
        ...baseBiometrics,
        targetWeight: 66.1,
        targetTimeline: "12 Weeks",
      });

      expect(res.status).toBe("optimal");
      expect(res.weeklyRateKg).toBe(0);
      expect(res.reasonCode).toBe("MAINTENANCE");
    });

    it("handles missing or invalid target weight safely", () => {
      const res1 = evaluateProtocolRisk({
        ...baseBiometrics,
        targetWeight: undefined,
      });
      expect(res1.status).toBe("optimal");
      expect(res1.reasonCode).toBe("NO_TARGET");

      const res2 = evaluateProtocolRisk({
        ...baseBiometrics,
        targetWeight: NaN,
      });
      expect(res2.status).toBe("optimal");
      expect(res2.reasonCode).toBe("NO_TARGET");

      const res3 = evaluateProtocolRisk({
        ...baseBiometrics,
        targetWeight: -10,
      });
      expect(res3.status).toBe("optimal");
      expect(res3.reasonCode).toBe("NO_TARGET");
    });

    it("handles invalid, zero, or negative timelines gracefully", () => {
      const res = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 60,
        timelineWeeks: 0,
        targetTimeline: "invalid",
        tdee: 2294,
        calculatedTargetCalories: 1746,
      });

      // Falls back to 12 weeks
      expect(res.weeklyRateKg).toBe(-0.50);
      expect(res.weeklyRatePct).toBe(0.76);
    });

    it("handles extreme target values without NaN or Infinity", () => {
      const extremeLow = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 35,
        targetTimeline: "4 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 1200,
      });
      expect(Number.isFinite(extremeLow.weeklyRateKg)).toBe(true);
      expect(Number.isFinite(extremeLow.weeklyRatePct)).toBe(true);
      expect(extremeLow.status).toBe("unsafe");

      const extremeHigh = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 250,
        targetTimeline: "4 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 4500,
      });
      expect(Number.isFinite(extremeHigh.weeklyRateKg)).toBe(true);
      expect(Number.isFinite(extremeHigh.weeklyRatePct)).toBe(true);
      expect(extremeHigh.status).toBe("unsafe");
    });

    it("uses non-prescriptive language without clinical guarantees", () => {
      const res = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 60,
        targetTimeline: "4 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 1202,
        isFloorClamped: true,
      });

      const fullText = [res.headline, ...res.details, ...res.implications].join(" ").toLowerCase();
      expect(fullText).not.toContain("guarantee");
      expect(fullText).not.toContain("guaranteed");
      expect(fullText).toContain("recommended");
    });
  });

  describe("Three Concepts Distinction & Truthful Non-Clinical Copy", () => {
    it("distinguishes requested target, mathematical requirement, and recommended protocol", () => {
      const res = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 60,
        targetTimeline: "4 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 1202,
        rawTargetCalories: 644,
        isFloorClamped: true,
      });

      // 1. Requested target & rate
      expect(res.requestedWeeklyRate).toBe(-1.50);
      expect(res.weeklyRatePct).toBe(2.27);

      // 2. Mathematical requirement
      expect(res.rawRequiredCalories).toBe(644);

      // 3. Recommended protocol
      expect(res.recommendedCalories).toBe(1202);
      expect(res.isFloorClamped).toBe(true);
      expect(res.achievableTotalLossKg).toBe(4.0);
      expect(res.projectedRealisticWeeks).toBe(9);
    });

    it("includes required non-clinical phrases across risk assessments", () => {
      // Unsafe cut (floor clamped)
      const floorClamped = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 60,
        targetTimeline: "4 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 1202,
        rawTargetCalories: 644,
        isFloorClamped: true,
      });
      const floorText = [...floorClamped.details, ...floorClamped.implications].join(" ");
      expect(floorText).toContain("may make lean-mass retention more difficult");
      expect(floorText).toContain("recommended upper boundary for fat loss pacing");

      // Aggressive cut
      const aggCut = evaluateProtocolRisk({
        currentWeight: 80,
        targetWeight: 74,
        targetTimeline: "8 Weeks",
        tdee: 2600,
        calculatedTargetCalories: 1775,
      });
      const aggText = [...aggCut.details, ...aggCut.implications].join(" ");
      expect(aggText).toContain("may make training performance harder to sustain");
      expect(aggText).toContain("recommended upper boundary for fat loss pacing");

      // Unsafe cut (pace unsafe)
      const paceUnsafe = evaluateProtocolRisk({
        currentWeight: 100,
        targetWeight: 88,
        targetTimeline: "8 Weeks",
        tdee: 3500,
        calculatedTargetCalories: 1850,
      });
      const paceText = [...paceUnsafe.details, ...paceUnsafe.implications].join(" ");
      expect(paceText).toContain("exceeds evidence-based pacing recommendations");
      expect(paceText).toContain("may make lean-mass retention more difficult");

      // Unsafe bulk
      const unsafeBulk = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 72,
        targetTimeline: "4 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 3944,
      });
      const bulkText = [...unsafeBulk.details, ...unsafeBulk.implications].join(" ");
      expect(bulkText).toContain("outside recommended range and may increase proportion of non-lean mass gained");
    });

    it("maintains threshold consistency between classification and recommendations", () => {
      // Cut thresholds: <=0.75% optimal, 0.75%-1.00% aggressive, >1.00% unsafe
      // 100 kg weight, 10 weeks
      // 7.5 kg / 10 wks = 0.75 kg/wk (0.75% BW) -> optimal
      const cutOptimal = evaluateProtocolRisk({
        currentWeight: 100,
        targetWeight: 92.5,
        timelineWeeks: 10,
        tdee: 2500,
        calculatedTargetCalories: 2000,
      });
      expect(cutOptimal.status).toBe("optimal");

      // 8.5 kg / 10 wks = 0.85 kg/wk (0.85% BW) -> aggressive
      const cutAggressive = evaluateProtocolRisk({
        currentWeight: 100,
        targetWeight: 91.5,
        timelineWeeks: 10,
        tdee: 2500,
        calculatedTargetCalories: 1800,
      });
      expect(cutAggressive.status).toBe("aggressive");

      // 11.0 kg / 10 wks = 1.10 kg/wk (1.10% BW) -> unsafe
      const cutUnsafe = evaluateProtocolRisk({
        currentWeight: 100,
        targetWeight: 89,
        timelineWeeks: 10,
        tdee: 2500,
        calculatedTargetCalories: 1500,
      });
      expect(cutUnsafe.status).toBe("unsafe");
      // Realistic weeks at 1.0% BW/wk (1.00 kg/wk): 11 kg / 1.0 = 11 weeks
      expect(cutUnsafe.projectedRealisticWeeks).toBe(11);

      // Gain thresholds: <=0.25% optimal, 0.25%-0.50% aggressive, >0.50% unsafe
      // 100 kg weight, 10 weeks
      // 2.5 kg / 10 wks = 0.25 kg/wk (0.25% BW) -> optimal
      const bulkOptimal = evaluateProtocolRisk({
        currentWeight: 100,
        targetWeight: 102.5,
        timelineWeeks: 10,
        tdee: 2500,
        calculatedTargetCalories: 2775,
      });
      expect(bulkOptimal.status).toBe("optimal");

      // 4.0 kg / 10 wks = 0.40 kg/wk (0.40% BW) -> aggressive
      const bulkAggressive = evaluateProtocolRisk({
        currentWeight: 100,
        targetWeight: 104,
        timelineWeeks: 10,
        tdee: 2500,
        calculatedTargetCalories: 2940,
      });
      expect(bulkAggressive.status).toBe("aggressive");

      // 6.0 kg / 10 wks = 0.60 kg/wk (0.60% BW) -> unsafe
      const bulkUnsafe = evaluateProtocolRisk({
        currentWeight: 100,
        targetWeight: 106,
        timelineWeeks: 10,
        tdee: 2500,
        calculatedTargetCalories: 3160,
      });
      expect(bulkUnsafe.status).toBe("unsafe");
      // Realistic weeks at 0.50% BW/wk (0.50 kg/wk): 6 kg / 0.50 = 12 weeks
      expect(bulkUnsafe.projectedRealisticWeeks).toBe(12);
    });
  });
});
