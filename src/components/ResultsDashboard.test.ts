import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { NUMERIC } from "../styles/typography";
import { button } from "../styles/buttons";
import { normalizeWorkoutFrequency } from "../utils/bioCalculators";
import {
  computeReadinessCardState,
  computeWorkoutCardState,
  computeCalorieBarState,
  computeProteinCardState,
  evaluateShouldShowActionFooter,
} from "./ResultsDashboard";

describe("ResultsDashboard Contract & Verification Suite (Task 46)", () => {
  const dashboardSource = fs.readFileSync(
    path.resolve(__dirname, "ResultsDashboard.tsx"),
    "utf8"
  );

  // 1. Primary Logging Action
  describe("1. Primary Logging Action (Cal AI Pattern)", () => {
    it("renders primary '+ Log Meal' button with min 44px touch target", () => {
      // Must use button('primary', 'md') which provides 44px (h-11) touch target
      const primaryMdClass = button("primary", "md");
      expect(primaryMdClass).toContain("h-11");
      expect(primaryMdClass).toContain("bg-[var(--color-success)]");

      // Verify ResultsDashboard renders + Log Meal button with this token
      expect(dashboardSource).toContain('button("primary", "md")');
      expect(dashboardSource).toContain('aria-label="+ Log Meal"');
      expect(dashboardSource).toMatch(/<span>Log Meal<\/span>/i);
    });

    it("navigates to ${basePath}nutrition/food-logger", () => {
      expect(dashboardSource).toContain("navigate(`${basePath}nutrition/food-logger`)");
    });
  });

  // 2. Numerical Typography System
  describe("2. Numerical Typography System (Tokens & Tabular Numerals)", () => {
    it("exports canonical NUMERIC tokens with tabular-nums", () => {
      expect(NUMERIC).toBeDefined();
      expect(NUMERIC.hero).toContain("tabular-nums");
      expect(NUMERIC.hero).toContain("font-heading");
      expect(NUMERIC.hero).toContain("text-4xl");

      expect(NUMERIC.secondary).toContain("tabular-nums");
      expect(NUMERIC.secondary).toContain("font-heading");

      expect(NUMERIC.compact).toContain("tabular-nums");
      expect(NUMERIC.compact).toContain("font-heading");

      expect(NUMERIC.inline).toContain("tabular-nums");
      expect(NUMERIC.unit).toBeDefined();
      expect(NUMERIC.denominator).toBeDefined();
    });

    it("uses NUMERIC.hero for dominant calorie consumed and NUMERIC.denominator for target", () => {
      expect(dashboardSource).toContain("{NUMERIC.hero}");
      expect(dashboardSource).toContain("{NUMERIC.denominator}");
      expect(dashboardSource).toContain("{NUMERIC.compact}");
    });
  });

  // 3. AnimatedCounter Tabular Numerals & Reduced Motion
  describe("3. AnimatedCounter Tabular Numerals & Reduced Motion", () => {
    it("enforces tabular-nums on AnimatedCounter rendered elements", () => {
      expect(dashboardSource).toContain("tabular-nums");
      expect(dashboardSource).toContain("<motion.span className={`tabular-nums ${className}`}>{rounded}</motion.span>");
    });

    it("respects prefers-reduced-motion without jitter", () => {
      expect(dashboardSource).toContain("useReducedMotion");
      expect(dashboardSource).toContain("if (prefersReducedMotion)");
    });
  });

  // 4. Calibration Gate & Readiness States
  describe("4. Calibration Gate & Readiness States (Precedence Guard)", () => {
    it("renders Needs Data when recoveryData is null, missing, or has NaN score", () => {
      expect(computeReadinessCardState(null)).toEqual({
        type: "missing",
        value: "--",
        unit: "",
        statusPill: "Needs Data",
        subtext: "Log sleep & food to calibrate",
      });

      expect(computeReadinessCardState({ hasData: false, finalScore: NaN })).toEqual({
        type: "missing",
        value: "--",
        unit: "",
        statusPill: "Needs Data",
        subtext: "Log sleep & food to calibrate",
      });
    });

    it("renders Paused when recovery data is stale", () => {
      const state = computeReadinessCardState({
        hasData: true,
        finalScore: 82,
        isStale: true,
        isLocked: false,
      });
      expect(state.type).toBe("stale");
      expect(state.value).toBe("--");
      expect(state.statusPill).toBe("Paused");
      expect(state.subtext).toContain("14 days");
    });

    it("renders Calibrating days progress when isLocked is true and never displays score percentage", () => {
      const state = computeReadinessCardState({
        hasData: true,
        finalScore: 78,
        isLocked: true,
        calibrationProgressDays: 3,
        calibrationRequiredDays: 7,
      });
      expect(state.type).toBe("calibrating");
      expect(state.value).toBe("3/7");
      expect(state.unit).toBe("Days");
      expect(state.statusPill).toBe("Calibrating");
      expect(state.value).not.toContain("%");
    });

    it("renders percentage score when unlocked and fresh", () => {
      const state = computeReadinessCardState({
        hasData: true,
        finalScore: 84.6,
        isLocked: false,
        isStale: false,
      });
      expect(state.type).toBe("unlocked");
      expect(state.value).toBe("85");
      expect(state.unit).toBe("%");
      expect(state.statusPill).toBe("Optimal");
    });
  });

  // 5. Protein Empty State & Proportional Bar
  describe("5. Daily Protein Progress Contract", () => {
    it("truthfully renders 0 / target with 0% fill when foodLogs is empty", () => {
      const foodLogs: Array<{ protein?: number }> = [];
      const todayProtein = Math.round(foodLogs.reduce((sum, l) => sum + (l.protein || 0), 0));
      const result = computeProteinCardState(todayProtein, 160);
      expect(result.todayProtein).toBe(0);
      expect(result.target).toBe(160);
      expect(result.ratio).toBe(0);
      expect(result.remaining).toBe(160);
    });

    it("calculates progress ratio and remaining grams accurately", () => {
      const foodLogs = [{ protein: 45 }, { protein: 35 }];
      const todayProtein = Math.round(foodLogs.reduce((sum, l) => sum + (l.protein || 0), 0));
      const result = computeProteinCardState(todayProtein, 160);
      expect(result.todayProtein).toBe(80);
      expect(result.ratio).toBe(50);
      expect(result.remaining).toBe(80);
    });
  });

  // 6. Workout Frequency Zero-Safety
  describe("6. Workout Frequency Zero-Safety", () => {
    function computeWorkoutState(activityLevel: string | number, weeklyWorkouts: number) {
      const rawIntended = normalizeWorkoutFrequency(activityLevel);
      const intendedFrequency = typeof rawIntended === "number" && Number.isFinite(rawIntended) ? rawIntended : 3;
      return computeWorkoutCardState(intendedFrequency, weeklyWorkouts);
    }

    it("handles activityLevel = 0 or Sedentary without division by zero or NaN", () => {
      const zeroWorkouts = computeWorkoutState("Sedentary", 0);
      expect(zeroWorkouts.value).toBe("Rest Schedule");
      expect(zeroWorkouts.statusPill).toBe("Active Recovery");
      expect(zeroWorkouts.value).not.toContain("0/0");
      expect(zeroWorkouts.value).not.toContain("NaN");

      const someWorkouts = computeWorkoutState(0, 2);
      expect(someWorkouts.value).toBe("2 Done");
      expect(someWorkouts.statusPill).toBe("Active Recovery");
    });

    it("handles active target frequencies properly", () => {
      const result = computeWorkoutState("3–4 DAYS/WEEK", 2);
      expect(result.value).toBe("2 / 3");
      expect(result.unit).toBe("sessions");
      expect(result.statusPill).toBe("On Track");
    });
  });

  // 7. Calorie Bar Edge Cases
  describe("7. Calorie Bar Edge Cases & Progress Bar Protection", () => {
    it("clamps bar fill to 0% and displays -- when target is 0, negative, or invalid", () => {
      const res1 = computeCalorieBarState(0, 1500);
      expect(res1.calorieProgressRatio).toBe(0);
      expect(res1.caloriesRemainingText).toBe("--");

      const res2 = computeCalorieBarState(-2000, 500);
      expect(res2.calorieProgressRatio).toBe(0);
      expect(res2.caloriesRemainingText).toBe("--");

      const res3 = computeCalorieBarState(NaN, 500);
      expect(res3.calorieProgressRatio).toBe(0);
      expect(res3.caloriesRemainingText).toBe("--");
    });

    it("clamps consumed to 0 when negative", () => {
      const res = computeCalorieBarState(2000, -300);
      expect(res.consumedCalsNum).toBe(0);
      expect(res.calorieProgressRatio).toBe(0);
      expect(res.caloriesRemainingText).toBe("2,000 kcal left");
    });

    it("clamps bar width to 100% and flags isCalorieOverTarget when consumption exceeds target", () => {
      const res = computeCalorieBarState(2000, 2450);
      expect(res.calorieProgressRatio).toBe(100);
      expect(res.isCalorieOverTarget).toBe(true);
      expect(res.caloriesRemainingText).toBe("450 kcal over target");
    });

    it("displays on target when consumed equals target", () => {
      const res = computeCalorieBarState(2000, 2000);
      expect(res.calorieProgressRatio).toBe(100);
      expect(res.isCalorieOverTarget).toBe(false);
      expect(res.caloriesRemainingText).toBe("on target");
    });
  });

  // 8. Single Actionable Daily Insight Card & Non-Overlapping Rule
  describe("8. Single Actionable Insight Card & Non-Overlapping Rule", () => {
    it("omits footer when primaryLabel duplicates Zone 2 or Zone 3 metrics", () => {
      expect(evaluateShouldShowActionFooter(85, "Readiness Score")).toBe(false);
      expect(evaluateShouldShowActionFooter("45g", "Protein Remaining")).toBe(false);
      expect(evaluateShouldShowActionFooter("3 / 4", "Sessions Done")).toBe(false);
      expect(evaluateShouldShowActionFooter("350 kcal", "Calories Left")).toBe(false);
      expect(evaluateShouldShowActionFooter("150 kcal", "Over Target")).toBe(false);
    });

    it("allows footer when primaryLabel is non-trio data", () => {
      expect(evaluateShouldShowActionFooter("8h", "Sleep Target")).toBe(true);
      expect(evaluateShouldShowActionFooter("7:30 AM", "Optimal Window")).toBe(true);
    });

    it("verifies single insight card is rendered in Zone 4 of ResultsDashboard", () => {
      expect(dashboardSource).toContain("Zone 4: Single Actionable Daily Insight Card");
      expect(dashboardSource).toContain("shouldShowActionFooter");
    });
  });

  // 9. Protocol-Risk Warning Visibility
  describe("9. Protocol-Risk Warning Visibility & Adoption CTA", () => {
    it("renders protocol risk advisory in Zone 2 with Adopt Timeline CTA", () => {
      expect(dashboardSource).toContain("protocolRisk.status !== \"optimal\" || protocolRisk.isCeilingClamped");
      expect(dashboardSource).toContain("handleAdoptRecommendedTimeline");
      expect(dashboardSource).toContain("Adopt ~{protocolRisk.recommendedProtocol.timelineWeeks}-Week Safe Timeline");
    });
  });

  // 10. Progress Pathway Card
  describe("10. Progress Pathway Card", () => {
    it("renders target timeline, planned weekly scale, and navigation to ${basePath}progress", () => {
      expect(dashboardSource).toContain("Zone 5: Progress Pathway Card");
      expect(dashboardSource).toContain("navigate(`${basePath}progress`)");
      expect(dashboardSource).toContain("View Full Progress & Trend Analysis");
    });
  });

  // 11. Preserved Modals & Biomechanical Sandbox
  describe("11. Preserved Modals & Biomechanical Sandbox", () => {
    it("retains all 4 baseline diagnostic modal openers", () => {
      expect(dashboardSource).toContain('setExpandedMetric("tdee")');
      expect(dashboardSource).toContain('setExpandedMetric("muscle")');
      expect(dashboardSource).toContain('setExpandedMetric("massIndex")');
      expect(dashboardSource).toContain('setExpandedMetric("bodyFat")');
      expect(dashboardSource).toContain("metricDetailModalContent");
      expect(dashboardSource).toContain("metricInfoModalContent");
      expect(dashboardSource).toContain("timelineModalContent");
    });

    it("houses Biomechanical Sandbox in collapsible panel titled 'Simulate Plan & Adjust Targets'", () => {
      expect(dashboardSource).toContain("Simulate Plan & Adjust Targets");
      expect(dashboardSource).toContain("ref={sandboxRef}");
      expect(dashboardSource).toContain("handleDiscardSandbox");
      expect(dashboardSource).toContain("handleApplySandbox");
      expect(dashboardSource).toContain("showSandbox");
    });

    it("preserves container query and bottom safe-area dock clearance", () => {
      expect(dashboardSource).toContain("@container");
      expect(dashboardSource).toContain("calc(5.5rem + env(safe-area-inset-bottom))");
    });
  });
});
