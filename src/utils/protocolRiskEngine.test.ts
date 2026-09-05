import { describe, it, expect } from "vitest";
import { evaluateProtocolRisk, parseTimelineWeeks } from "./protocolRiskEngine";
import { calculateSuggestedTargetWeight, runPhysiqueCore } from "./bioCalculators";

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

    it("handles fractional weeks deterministically (FINDING-01)", () => {
      expect(parseTimelineWeeks("0.5 Weeks")).toBe(1);
      expect(parseTimelineWeeks("2.5 Weeks")).toBe(3);
      expect(parseTimelineWeeks("8.5 Weeks")).toBe(9);
      expect(parseTimelineWeeks("52.5 Weeks")).toBe(53);
    });

    it("falls back safely for negative or malformed fractional values (FINDING-01)", () => {
      expect(parseTimelineWeeks("-0.5 Weeks")).toBe(12);
      expect(parseTimelineWeeks("-2.5 Weeks")).toBe(12);
      expect(parseTimelineWeeks("2..5 Weeks")).toBe(12);
      expect(parseTimelineWeeks("2.5.5 Weeks")).toBe(12);
      expect(parseTimelineWeeks(".. Weeks")).toBe(12);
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
      // 66 kg -> 67.5 kg in 12 weeks = +0.13 kg/wk (0.19% BW/wk)
      const res = evaluateProtocolRisk({
        currentWeight: 66,
        targetWeight: 67.5,
        targetTimeline: "12 Weeks",
        tdee: 2294,
        calculatedTargetCalories: 2437,
      });

      expect(res.status).toBe("optimal");
      expect(res.weeklyRateKg).toBe(0.13);
      expect(res.weeklyRatePct).toBe(0.19);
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

    it("preserves floor-clamped provenance in maintenance and recomp path while remaining optimal (FINDING-04)", () => {
      // rawRequiredCalories < 1200, deltaWeight approximately 0
      const res = evaluateProtocolRisk({
        currentWeight: 40,
        targetWeight: 40,
        timelineWeeks: 12,
        tdee: 1250,
        calculatedTargetCalories: 1200,
        rawRequiredCalories: 1150,
      });

      expect(res.status).toBe("optimal");
      expect(res.isFloorClamped).toBe(true);
      expect(res.rawRequiredCalories).toBe(1150);
      expect(res.recommendedCalories).toBe(1200);
      expect(res.reasonCode).toBe("MAINTENANCE");
    });

    it("evaluates high-TDEE ceiling-clamped protocol (>4500 kcal) while remaining optimal for safe pacing (FINDING-03)", () => {
      // deltaWeight within optimal gain pacing (<=0.25%/wk), but required calories > 4500
      const res = evaluateProtocolRisk({
        currentWeight: 120,
        targetWeight: 122,
        timelineWeeks: 12,
        tdee: 4400,
        calculatedTargetCalories: 4500,
        rawRequiredCalories: 4583,
      });

      expect(res.status).toBe("optimal");
      expect(res.isCeilingClamped).toBe(true);
      expect(res.rawRequiredCalories).toBe(4583);
      expect(res.recommendedCalories).toBe(4500);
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

  describe("Specification v2.0.0-SPEC — Section 13 Mandatory Edge-Case Fixtures", () => {
    it("Fixture 1: 77 kg -> 72.4 kg over 8 weeks (Suggested Target Bug resolved)", () => {
      const suggested = calculateSuggestedTargetWeight({
        weight: 77,
        height: 178,
        age: 30,
        gender: "male",
        activityLevel: "3–4 DAYS/WEEK",
        bodyFatPercentage: 20,
        goal: "Fat Loss",
        targetTimeline: "8 Weeks",
      });
      expect(suggested).toBe(72.4); // Bounded at 0.75% optimal, NOT 70.8
      const risk = evaluateProtocolRisk({
        currentWeight: 77,
        targetWeight: 72.4,
        timelineWeeks: 8,
        tdee: 2466,
        calculatedTargetCalories: 1834,
      });
      expect(risk.status).toBe("optimal");
    });

    it("Fixture 2: 77 kg -> 72.0 kg over 8 weeks", () => {
      const res72_8 = evaluateProtocolRisk({
        currentWeight: 77,
        targetWeight: 72.0,
        timelineWeeks: 8,
        tdee: 2466,
        calculatedTargetCalories: 1778,
      });
      expect(res72_8.weeklyRateKg).toBe(-0.63);
      expect(res72_8.weeklyRatePct).toBe(0.81);
      expect(res72_8.status).toBe("aggressive");
    });

    it("Fixture 3: 77 kg -> 72.5 kg over 8 weeks", () => {
      const res725_8 = evaluateProtocolRisk({
        currentWeight: 77,
        targetWeight: 72.5,
        timelineWeeks: 8,
        tdee: 2466,
        calculatedTargetCalories: 1847,
      });
      expect(res725_8.weeklyRateKg).toBe(-0.56);
      expect(res725_8.weeklyRatePct).toBe(0.73);
      expect(res725_8.status).toBe("optimal");
    });

    it("Fixture 4: 77 kg -> 72.0 kg over 4 weeks (Floor Breach)", () => {
      const res72_4 = evaluateProtocolRisk({
        currentWeight: 77,
        targetWeight: 72.0,
        timelineWeeks: 4,
        tdee: 2466,
        calculatedTargetCalories: 1200,
      });
      expect(res72_4.weeklyRateKg).toBe(-1.25);
      expect(res72_4.weeklyRatePct).toBe(1.62);
      expect(res72_4.rawRequiredCalories).toBe(1091);
      expect(res72_4.isFloorClamped).toBe(true);
      expect(res72_4.status).toBe("unsafe");
    });

    it("Fixture 5: 80 kg male / 5 days per week / Fat Loss / 12 weeks", () => {
      const res80 = runPhysiqueCore({
        firstName: "Test",
        weight: 80,
        height: 180,
        age: 30,
        gender: "male",
        activityLevel: "5 DAYS/WEEK",
        bodyFatPercentage: 18,
        goal: "Fat Loss",
        trainingExperience: "1–2 YEARS",
        biggestFrustrations: [],
        desiredPhysiqueStyle: "Lean aesthetic",
        targetTimeline: "12 Weeks",
      });
      expect(res80.tdee).toBe(2948);
      expect(res80.targetCalories).toBe(2452);
    });

    it("Fixture 6: Boundary Fixtures 77 kg / 8 weeks (Optimal limit is 72.38 kg)", () => {
      expect(evaluateProtocolRisk({ currentWeight: 77, targetWeight: 72.38, timelineWeeks: 8, tdee: 2466, calculatedTargetCalories: 1831 }).status).toBe("optimal");
      expect(evaluateProtocolRisk({ currentWeight: 77, targetWeight: 72.39, timelineWeeks: 8, tdee: 2466, calculatedTargetCalories: 1832 }).status).toBe("optimal");
      expect(evaluateProtocolRisk({ currentWeight: 77, targetWeight: 72.37, timelineWeeks: 8, tdee: 2466, calculatedTargetCalories: 1830 }).status).toBe("aggressive");
    });

    it("Fixture 7: Target equal to current weight", () => {
      const maint = evaluateProtocolRisk({ currentWeight: 77, targetWeight: 77.0, timelineWeeks: 8, tdee: 2466, calculatedTargetCalories: 2466 });
      expect(maint.status).toBe("optimal");
      expect(maint.reasonCode).toBe("MAINTENANCE");
    });

    it("Fixture 8: Missing target weight", () => {
      const noTarget = evaluateProtocolRisk({ currentWeight: 77, targetWeight: undefined, timelineWeeks: 8, tdee: 2466, calculatedTargetCalories: 2466 });
      expect(noTarget.status).toBe("optimal");
      expect(noTarget.reasonCode).toBe("NO_TARGET");
    });

    it("Fixture 9: Invalid timeline string", () => {
      expect(parseTimelineWeeks("invalid_text")).toBe(12);
      expect(parseTimelineWeeks(-4)).toBe(12);
    });

    it("Fixture 10: Long timeline (52 weeks and 1 Year)", () => {
      expect(parseTimelineWeeks("1 Year")).toBe(52);
      expect(parseTimelineWeeks("52 Weeks")).toBe(52);
    });

    it("Fixture 11: Extreme loss (100 kg -> 60 kg in 4 weeks)", () => {
      const extLoss = evaluateProtocolRisk({ currentWeight: 100, targetWeight: 60, timelineWeeks: 4, tdee: 2500, calculatedTargetCalories: 1200 });
      expect(extLoss.status).toBe("unsafe");
      expect(extLoss.weeklyRatePct).toBe(10.0);
    });

    it("Fixture 12: Extreme gain (60 kg -> 90 kg in 4 weeks)", () => {
      const extGain = evaluateProtocolRisk({ currentWeight: 60, targetWeight: 90, timelineWeeks: 4, tdee: 2000, calculatedTargetCalories: 4500 });
      expect(extGain.status).toBe("unsafe");
      expect(extGain.weeklyRatePct).toBe(12.5);
    });
  });

  describe("Protocol Safe-Timeline Recalculation & Invariants (Instruction 12)", () => {
    it("77 kg -> 65.5 kg over 15 weeks: requested pace exceeds safe limit, safe timeline is ~20 weeks, safe calories recalculated", () => {
      // 77 kg -> 65.5 kg in 15 weeks = -11.5 kg / 15 wks = -0.77 kg/wk (1.00% BW/wk)
      // TDEE = 2418 kcal, daily deficit = -843 kcal -> 1,575 kcal/day requested intake
      const res = evaluateProtocolRisk({
        currentWeight: 77,
        targetWeight: 65.5,
        targetTimeline: "15 Weeks",
        tdee: 2418,
        calculatedTargetCalories: 1575,
        rawRequiredCalories: 1575,
      });

      // 1. Requested pace exceeds safe 0.75% limit (0.996% BW/wk ~ 1.00%)
      expect(res.weeklyRateKg).toBe(-0.77);
      expect(res.weeklyRatePct).toBe(1.00);
      expect(res.status).not.toBe("optimal");

      // 2. Safe timeline mathematically respects <= 0.75% BW/week:
      // 77 * 0.0075 = 0.5775 kg/wk -> 11.5 / 0.5775 = 19.91 -> Math.ceil = 20 weeks
      expect(res.recommendedProtocol.timelineWeeks).toBe(20);
      expect(res.safeTimelineWeeks).toBe(20);

      // 3. Safe recommendation no longer equals the original aggressive 15-week intake (1,575 kcal)
      // Recalculated from 20-week pace: -11.5 / 20 = -0.575 kg/wk -> Math.round(-0.575 * 1100) = -632 kcal -> 2418 - 632 = 1,786 kcal
      expect(res.recommendedProtocol.calories).not.toBe(1575);
      expect(res.recommendedProtocol.calories).toBe(1786);
      expect(res.safeCalories).toBe(1786);
      expect(res.recommendedProtocol.weeklyRateKg).toBe(-0.57);
      expect(res.recommendedProtocol.weeklyRatePct).toBe(0.75);

      // 4. Adjusted protocol reports optimal status
      const adjusted = evaluateProtocolRisk({
        currentWeight: 77,
        targetWeight: 65.5,
        targetTimeline: `${res.recommendedProtocol.timelineWeeks} Weeks`,
        tdee: 2418,
        calculatedTargetCalories: res.recommendedProtocol.calories,
      });
      expect(adjusted.status).toBe("optimal");
      expect(adjusted.weeklyRatePct).toBeLessThanOrEqual(0.75);
    });

    it("verifies requested pace classification when unsafe (>1.00% BW/wk) for 77 kg -> 65.5 kg", () => {
      // 77 kg -> 65.5 kg in 10 weeks = -11.5 kg / 10 wks = -1.15 kg/wk = 1.49% BW/wk (>1.00% unsafe)
      const res = evaluateProtocolRisk({
        currentWeight: 77,
        targetWeight: 65.5,
        targetTimeline: "10 Weeks",
        tdee: 2418,
        calculatedTargetCalories: 1200,
        rawRequiredCalories: 1153,
      });

      expect(res.status).toBe("unsafe");
      expect(res.recommendedProtocol.timelineWeeks).toBe(20);
      expect(res.recommendedProtocol.calories).toBe(1786);
      expect(res.recommendedProtocol.calories).not.toBe(1200);
    });

    it("verifies calorie floor and ceiling remain independent constraints from pace safety", () => {
      // Floor constraint: optimal pace (20 wks for small delta 2kg = 0.10 kg/wk), but low TDEE forces floor clamp
      const floorBreach = evaluateProtocolRisk({
        currentWeight: 60,
        targetWeight: 58,
        timelineWeeks: 20,
        tdee: 1250,
        calculatedTargetCalories: 1200,
        rawRequiredCalories: 1140,
        isFloorClamped: true,
      });
      expect(floorBreach.isFloorClamped).toBe(true);
      expect(floorBreach.status).toBe("unsafe");
      expect(floorBreach.reasonCode).toBe("FLOOR_BREACH");

      // Ceiling constraint: optimal surplus (0.15% BW/wk), but high TDEE breaches ceiling
      const ceilingBreach = evaluateProtocolRisk({
        currentWeight: 120,
        targetWeight: 122,
        timelineWeeks: 12,
        tdee: 4400,
        calculatedTargetCalories: 4500,
        rawRequiredCalories: 4583,
      });
      expect(ceilingBreach.isCeilingClamped).toBe(true);
      expect(ceilingBreach.status).toBe("optimal");
      expect(ceilingBreach.recommendedCalories).toBe(4500);
    });
  });

  describe("Specification v2.0.0-SPEC — Section 12.1 Parametric Test Matrix (1,120 Scenarios)", () => {
    it("proves all 4 invariants across all 1,120 parameter grid permutations", () => {
      const weights = [40, 50, 60, 70, 77, 80, 90, 100, 120, 140];
      const workoutFreqs = ["1–2 DAYS/WEEK", "3–4 DAYS/WEEK", "5 DAYS/WEEK", "6–7 DAYS/WEEK"] as const;
      const goals = ["Fat Loss", "Muscle Gain", "Recomp", "Athletic Performance"] as const;
      const timelines = ["4 Weeks", "6 Weeks", "8 Weeks", "12 Weeks", "16 Weeks", "24 Weeks", "52 Weeks"];

      let scenarioCount = 0;
      for (const w of weights) {
        for (const freq of workoutFreqs) {
          for (const g of goals) {
            for (const tl of timelines) {
              scenarioCount++;
              const answers = {
                firstName: "ParametricUser",
                weight: w,
                height: 175,
                age: 28,
                gender: "male" as const,
                activityLevel: freq,
                bodyFatPercentage: 18,
                goal: g,
                trainingExperience: "1–2 YEARS" as const,
                biggestFrustrations: [],
                desiredPhysiqueStyle: "Lean aesthetic",
                targetTimeline: tl,
                massTargetMode: "suggested" as const,
              };

              const res = runPhysiqueCore(answers);

              // 1. 1200 <= targetCalories <= 4500
              expect(res.targetCalories).toBeGreaterThanOrEqual(1200);
              expect(res.targetCalories).toBeLessThanOrEqual(4500);

              // 2. targetCalories === (proteinGrams * 4) + (fatGrams * 9) + (carbGrams * 4)
              const macroSum = (res.macros.protein.grams * 4) + (res.macros.fats.grams * 9) + (res.macros.carbs.grams * 4);
              expect(res.targetCalories).toBe(macroSum);

              // 3. If rawTargetCalories < 1200, isFloorClamped === true and status === 'unsafe'
              if (res.rawTargetCalories < 1200) {
                expect(res.isFloorClamped).toBe(true);
                expect(res.protocolRisk.status).toBe("unsafe");
              }

              // 4. If massTargetMode === 'suggested', status === 'optimal' (Invariant 1)
              expect(res.protocolRisk.status).toBe("optimal");
            }
          }
        }
      }
      expect(scenarioCount).toBe(1120);
    });
  });

  describe("Task 42 Invariants & Recommendation Integrity", () => {
    it("preserves direct protocolType for feasible, unconstrained recommendations", () => {
      // Input has unsafe floor breach (e.g. 80 -> 60 in 4 weeks, raw cals < 1200)
      const res = evaluateProtocolRisk({
        currentWeight: 80,
        targetWeight: 60,
        timelineWeeks: 4,
        tdee: 2200,
        calculatedTargetCalories: 1200,
        rawTargetCalories: 550, // raw required calories breach floor
      });

      expect(res.status).toBe("unsafe");
      expect(res.reasonCode).toBe("FLOOR_BREACH");
      // Recommended protocol extends timeline to a safe pace where safeCalories >= 1200 and <= 4500
      expect(res.recommendedProtocol).toBeDefined();
      expect(res.recommendedProtocol.calories).toBeGreaterThanOrEqual(1200);
      expect(res.recommendedProtocol.calories).toBeLessThanOrEqual(4500);
      // The recommendation itself is unconstrained and feasible, so protocolType MUST be "direct", not inherited "floor_limited"
      expect(res.recommendedProtocol.protocolType).toBe("direct");
    });

    it("does not allow contradictory caller-supplied isFloorClamped: false to suppress a raw required calorie floor breach", () => {
      // Caller falsely claims isFloorClamped is false when raw required calories < 1200
      const res = evaluateProtocolRisk({
        currentWeight: 80,
        targetWeight: 65,
        timelineWeeks: 4,
        tdee: 2000,
        calculatedTargetCalories: 1200,
        rawTargetCalories: 900, // < 1200
        isFloorClamped: false,  // Contradictory flag
      });

      // Risk engine derives floor breach from raw calories internally; caller flag cannot suppress it
      expect(res.status).toBe("unsafe");
      expect(res.reasonCode).toBe("FLOOR_BREACH");
    });
  });
});
