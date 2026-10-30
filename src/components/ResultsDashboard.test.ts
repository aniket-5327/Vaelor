import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { NUMERIC } from "../styles/typography";
import { button } from "../styles/buttons";
import { normalizeWorkoutFrequency } from "../utils/bioCalculators";
import { computeRecoveryData } from "../utils/recoveryEngine";
import { installFakeLocalStorage } from "../test/fakeLocalStorage";
import { saveHealthDataConsent, createHealthDataConsentRecord } from "../utils/consent";
import { getAdherenceDateStr, resolveAdherenceDay } from "../utils/timeTracker";
import type { FoodLog, SleepLog } from "../types";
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
        subtext: "Log sleep & food",
      });

      expect(computeReadinessCardState({ hasData: false, finalScore: NaN })).toEqual({
        type: "missing",
        value: "--",
        unit: "",
        statusPill: "Needs Data",
        subtext: "Log sleep & food",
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
      expect(state.subtext).toBe("Paused (>14d)");
      expect(state.subtext).toContain("14d");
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
      expect(state.subtext).toBe("Building baseline");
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
      expect(state.subtext).toBe("Recovery score");
      expect(state.subtext).not.toContain("Readiness");
    });

    it("renders readiness card subtext with line-clamp-2 layout and desktop tooltip without truncate", () => {
      expect(dashboardSource).toContain("leading-tight line-clamp-2");
      expect(dashboardSource).toContain("title={readinessCardState.subtext}");
      const readinessSubtextBlock = dashboardSource.match(
        /<p[^>]*leading-tight line-clamp-2[^>]*>[\s\S]*?\{readinessCardState\.subtext\}[\s\S]*?<\/p>/
      );
      expect(readinessSubtextBlock).not.toBeNull();
      expect(readinessSubtextBlock![0]).not.toContain("truncate");
      expect(readinessSubtextBlock![0]).toContain("title={readinessCardState.subtext}");
    });

    it("differentiates genuine empty account (Needs Data) vs genuinely stale account (Paused) using runtime computeRecoveryData outputs", () => {
      installFakeLocalStorage();
      saveHealthDataConsent(createHealthDataConsentRecord(true));

      const NOW = Date.UTC(2026, 7, 5, 12, 0, 0);
      const DAY = 24 * 60 * 60 * 1000;
      const dayStr = (d: number) => getAdherenceDateStr(NOW - d * DAY);

      const baseInputs = {
        currentTime: NOW,
        targetCals: 2000,
        targetPro: 150,
        targetCarbs: 200,
        targetFats: 60,
        strategy: "Cut",
        bodyweightFallback: 75,
      };

      // 1. Genuinely empty account: no logs ever
      const emptyRecovery = computeRecoveryData({
        foodLogs: [],
        sleepLogs: [],
        weightLogs: [],
        ...baseInputs,
      });

      // Verify producer output contract for empty account:
      expect(emptyRecovery.hasData).toBe(false);
      expect(emptyRecovery.isStale).toBe(true); // mostRecentLogTs === 0 produces fallback isStale: true
      expect(emptyRecovery.calibrationProgressDays).toBe(0);
      expect(emptyRecovery.hasSleepData).toBe(false);
      expect(emptyRecovery.hasFoodData).toBe(false);

      // Verify readiness card correctly classifies as Needs Data (NOT Paused)
      const emptyState = computeReadinessCardState(emptyRecovery);
      expect(emptyState).toEqual({
        type: "missing",
        value: "--",
        unit: "",
        statusPill: "Needs Data",
        subtext: "Log sleep & food",
      });

      // 2. Genuinely stale account: logged 7 consecutive days, but last log was 16 days ago (>14d)
      const staleSleep: SleepLog[] = [16, 17, 18, 19, 20, 21, 22].map(d => ({
        id: `s${d}`,
        totalMinutes: 480,
        quality: "Good",
        timestamp: NOW - d * DAY,
        adherenceDay: dayStr(d),
      }));
      const staleFood: FoodLog[] = [16, 17, 18, 19, 20, 21, 22].map(d => ({
        id: `f${d}`,
        name: "meal",
        calories: 2000,
        protein: 150,
        carbs: 200,
        fats: 60,
        timestamp: NOW - d * DAY,
        adherenceDay: dayStr(d),
      }));

      const staleRecovery = computeRecoveryData({
        foodLogs: staleFood,
        sleepLogs: staleSleep,
        weightLogs: [],
        ...baseInputs,
      });

      // Verify producer output contract for stale account:
      expect(staleRecovery.hasData).toBe(false); // 0 logs in trailing 7 days
      expect(staleRecovery.isStale).toBe(true); // last log > 14 days ago
      expect(staleRecovery.calibrationProgressDays).toBe(7); // historical calibration preserved in 28-day window

      // Verify readiness card correctly classifies as Paused (>14d)
      const staleState = computeReadinessCardState(staleRecovery);
      expect(staleState).toEqual({
        type: "stale",
        value: "--",
        unit: "",
        statusPill: "Paused",
        subtext: "Paused (>14d)",
      });

      // 3. Genuinely stale calibrating account: logged 3 consecutive days 16..18 days ago
      const staleCalibratingRecovery = computeRecoveryData({
        foodLogs: staleFood.slice(0, 3),
        sleepLogs: staleSleep.slice(0, 3),
        weightLogs: [],
        ...baseInputs,
      });
      expect(staleCalibratingRecovery.hasData).toBe(false);
      expect(staleCalibratingRecovery.isStale).toBe(true);
      expect(staleCalibratingRecovery.calibrationProgressDays).toBe(3);

      const staleCalibratingState = computeReadinessCardState(staleCalibratingRecovery);
      expect(staleCalibratingState).toEqual({
        type: "stale",
        value: "--",
        unit: "",
        statusPill: "Paused",
        subtext: "Paused (>14d)",
      });

      // 4. Realistic active calibrating account: logged 3 consecutive days recently (1..3 days ago)
      const activeSleep: SleepLog[] = [1, 2, 3].map(d => ({
        id: `as${d}`,
        totalMinutes: 480,
        quality: "Good",
        timestamp: NOW - d * DAY,
        adherenceDay: dayStr(d),
      }));
      const activeFood: FoodLog[] = [1, 2, 3].map(d => ({
        id: `af${d}`,
        name: "meal",
        calories: 2000,
        protein: 150,
        carbs: 200,
        fats: 60,
        timestamp: NOW - d * DAY,
        adherenceDay: dayStr(d),
      }));

      const activeCalibratingRecovery = computeRecoveryData({
        foodLogs: activeFood,
        sleepLogs: activeSleep,
        weightLogs: [],
        ...baseInputs,
      });
      expect(activeCalibratingRecovery.hasData).toBe(true);
      expect(activeCalibratingRecovery.isStale).toBe(false);
      expect(activeCalibratingRecovery.calibrationProgressDays).toBe(3);
      expect(activeCalibratingRecovery.isLocked).toBe(true);

      const activeCalibratingState = computeReadinessCardState(activeCalibratingRecovery);
      expect(activeCalibratingState).toEqual({
        type: "calibrating",
        value: "3/7",
        unit: "Days",
        statusPill: "Calibrating",
        subtext: "Building baseline",
      });

      // 5. Realistic active unlocked account: logged 7 consecutive days recently (0..6 days ago)
      const unlockedSleep: SleepLog[] = [0, 1, 2, 3, 4, 5, 6].map(d => ({
        id: `us${d}`,
        totalMinutes: 480,
        quality: "Good",
        timestamp: NOW - d * DAY,
        adherenceDay: dayStr(d),
      }));
      const unlockedFood: FoodLog[] = [0, 1, 2, 3, 4, 5, 6].map(d => ({
        id: `uf${d}`,
        name: "meal",
        calories: 2000,
        protein: 150,
        carbs: 200,
        fats: 60,
        timestamp: NOW - d * DAY,
        adherenceDay: dayStr(d),
      }));

      const unlockedRecovery = computeRecoveryData({
        foodLogs: unlockedFood,
        sleepLogs: unlockedSleep,
        weightLogs: [],
        ...baseInputs,
      });
      expect(unlockedRecovery.hasData).toBe(true);
      expect(unlockedRecovery.isStale).toBe(false);
      expect(unlockedRecovery.calibrationProgressDays).toBe(7);
      expect(unlockedRecovery.isLocked).toBe(false);

      const unlockedState = computeReadinessCardState(unlockedRecovery);
      expect(unlockedState).toEqual({
        type: "unlocked",
        value: `${Math.round(unlockedRecovery.finalScore)}`,
        unit: "%",
        statusPill: "Optimal",
        subtext: "Recovery score",
      });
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

    it("verifies workout counts for 0, 1, 4 and more than 4 logged sessions", () => {
      const intended = 4;
      // 0 sessions
      const zero = computeWorkoutCardState(intended, 0);
      expect(zero.statusPill).toBe("On Track");

      // 1 session
      const one = computeWorkoutCardState(intended, 1);
      expect(one.statusPill).toBe("On Track");

      // 4 sessions (exact target met)
      const four = computeWorkoutCardState(intended, 4);
      expect(four.statusPill).toBe("Completed");

      // 5 sessions (more than target)
      const five = computeWorkoutCardState(intended, 5);
      expect(five.statusPill).toBe("Completed");

      // 7 sessions (maximum daily frequency)
      const seven = computeWorkoutCardState(intended, 7);
      expect(seven.statusPill).toBe("Completed");
    });

    it("confirms only completed logged sessions (distinct adherence days) are counted, not exercises", () => {
      const now = Date.UTC(2026, 7, 10, 12, 0, 0);
      const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;
      const day = 24 * 60 * 60 * 1000;

      // User logged 5 distinct exercises on the same day (single workout session)
      const singleSessionExercises = [
        { id: "w1", exerciseName: "Squat", timestamp: now, adherenceDay: "Mon Aug 10 2026" },
        { id: "w2", exerciseName: "Bench", timestamp: now + 1000, adherenceDay: "Mon Aug 10 2026" },
        { id: "w3", exerciseName: "Row", timestamp: now + 2000, adherenceDay: "Mon Aug 10 2026" },
        { id: "w4", exerciseName: "Overhead Press", timestamp: now + 3000, adherenceDay: "Mon Aug 10 2026" },
        { id: "w5", exerciseName: "Curl", timestamp: now + 4000, adherenceDay: "Mon Aug 10 2026" },
      ];

      const validRecent = singleSessionExercises.filter(w => w.timestamp >= oneWeekAgo && w.timestamp <= now);
      const sessionCount = new Set(validRecent.map(w => resolveAdherenceDay(w))).size;
      expect(sessionCount).toBe(1); // 5 logged exercises = exactly 1 session

      // 4 distinct daily sessions across the week
      const fourDays = [
        { id: "w1", timestamp: now - 3 * day, adherenceDay: "Fri Aug 07 2026" },
        { id: "w2", timestamp: now - 2 * day, adherenceDay: "Sat Aug 08 2026" },
        { id: "w3", timestamp: now - 1 * day, adherenceDay: "Sun Aug 09 2026" },
        { id: "w4", timestamp: now, adherenceDay: "Mon Aug 10 2026" },
      ];
      const fourValid = fourDays.filter(w => w.timestamp >= oneWeekAgo && w.timestamp <= now);
      expect(new Set(fourValid.map(w => resolveAdherenceDay(w))).size).toBe(4);

      // Session older than 7 days is not counted
      const olderSession = [
        { id: "w0", timestamp: now - 8 * day, adherenceDay: "Sun Aug 02 2026" },
        ...fourDays,
      ];
      const filteredRecent = olderSession.filter(w => w.timestamp >= oneWeekAgo && w.timestamp <= now);
      expect(new Set(filteredRecent.map(w => resolveAdherenceDay(w))).size).toBe(4);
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

    it("verifies surplus warning transitions strictly when surplus > +100 kcal (boundary test)", () => {
      // Exactly +100 kcal surplus must NOT trigger the surplus warning
      const exact100 = computeCalorieBarState(2000, 2100);
      expect(exact100.isCalorieOverTarget).toBe(true);
      expect(exact100.isSurplusOver100).toBe(false);

      // +101 kcal surplus (> +100 kcal) MUST trigger the surplus warning
      const over100 = computeCalorieBarState(2000, 2101);
      expect(over100.isCalorieOverTarget).toBe(true);
      expect(over100.isSurplusOver100).toBe(true);

      // Zero-progress and zero target are safe and do not trigger surplus warning
      const zeroProgress = computeCalorieBarState(2000, 0);
      expect(zeroProgress.isSurplusOver100).toBe(false);

      const zeroTarget = computeCalorieBarState(0, 500);
      expect(zeroTarget.isSurplusOver100).toBe(false);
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
    it("renders target timeline, planned pace, and navigation to ${basePath}progress", () => {
      expect(dashboardSource).toContain("Zone 5: Progress Pathway Card");
      expect(dashboardSource).toContain("navigate(`${basePath}progress`)");
      expect(dashboardSource).toContain("View Full Progress & Trend Analysis");
    });

    it("renders trajectory rate heading as Planned Pace without whitespace-nowrap", () => {
      expect(dashboardSource).toContain("Planned Pace");
      expect(dashboardSource).not.toContain("Planned Weekly Scale");
      const trajectoryHeadingBlock = dashboardSource.match(
        /<span[^>]*TYPE\.label[^>]*>Planned Pace<\/span>/
      );
      expect(trajectoryHeadingBlock).not.toBeNull();
      expect(trajectoryHeadingBlock![0]).not.toContain("whitespace-nowrap");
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

  // 12. UI Consistency & Acceptance Suite
  describe("12. UI Consistency & Acceptance Suite", () => {
    it("renders Log Meal button with white text and white icon", () => {
      expect(dashboardSource).toContain('className={`${button("primary", "md")} text-white');
      expect(dashboardSource).toContain('<Plus className="w-4 h-4 shrink-0 text-white" />');
    });

    it("renders calorie progress bar in normal state with bg-[var(--text-primary)] and surplus warning strictly on isSurplusOver100", () => {
      expect(dashboardSource).toContain('isSurplusOver100');
      expect(dashboardSource).toContain('? COLOR.warning.solid');
      expect(dashboardSource).toContain(': "bg-[var(--text-primary)]"');
    });

    it("verifies protein completion percentage data contract at 0%, 50%, and 100%", () => {
      const zero = computeProteinCardState(0, 160);
      expect(zero.todayProtein).toBe(0);
      expect(zero.target).toBe(160);
      expect(zero.ratio).toBe(0);
      expect(zero.remaining).toBe(160);

      const half = computeProteinCardState(80, 160);
      expect(half.todayProtein).toBe(80);
      expect(half.target).toBe(160);
      expect(half.ratio).toBe(50);
      expect(half.remaining).toBe(80);

      const full = computeProteinCardState(160, 160);
      expect(full.todayProtein).toBe(160);
      expect(full.target).toBe(160);
      expect(full.ratio).toBe(100);
      expect(full.remaining).toBe(0);

      // Verify dashboard renders completion percentage beside Protein heading
      expect(dashboardSource).toContain('{Math.round(proteinProgressRatio)}%');
    });

    it("renders Readiness card metric as prominent percentage without Score label when unlocked", () => {
      expect(dashboardSource).toContain("text-3xl sm:text-4xl");
      expect(dashboardSource).toContain("readinessCardState.value");
      expect(dashboardSource).not.toContain('{readinessCardState.type === "unlocked" ? "Score" : readinessCardState.subtext}');
    });

    it("renders Workouts card with Sessions label and without 'this week' in supporting label", () => {
      expect(dashboardSource).toContain('Sessions');
      const workoutCardMatch = dashboardSource.match(/Card 3: Weekly Workout[\s\S]*?<\/motion\.button>/);
      expect(workoutCardMatch).not.toBeNull();
      expect(workoutCardMatch![0]).not.toContain("this week");
    });

    it("standardizes all primary card headings to CARD_HEADING", () => {
      expect(dashboardSource).toContain('const CARD_HEADING = `${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.secondary}`;');
      expect(dashboardSource).toContain('${CARD_HEADING} shrink-0');
      expect(dashboardSource).toContain('${CARD_HEADING} truncate');
      expect(dashboardSource).toContain('${CARD_HEADING}');
      expect(dashboardSource).toContain('${CARD_HEADING} block');
    });
  });
});
