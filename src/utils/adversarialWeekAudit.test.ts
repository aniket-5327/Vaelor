import { describe, it, expect } from "vitest";
import {
  getCalendarWeekBounds,
  getCompletedCalendarWeeks,
  getCurrentCalendarWeekDays,
} from "./calendarWeek";
import {
  getAdherenceDateStr,
  resolveAdherenceDay,
} from "./timeTracker";
import { weeklySnapshotDocId } from "./firebase";
import { getWeeklySnapshotUniqueKey, executeReconnectSync } from "./reconcileSync";
import type { WeeklySnapshot } from "../types";

describe("Adversarial Verification Suite — Canonical Monday 04:30 Calendar-Week Architecture", () => {
  // ---------------------------------------------------------------------------
  // 1. EXACT MONDAY 04:30 BOUNDARY SIMULATIONS
  // ---------------------------------------------------------------------------
  describe("1. Monday 04:29:59.999 vs 04:30:00.000 Boundary", () => {
    // Reference: Monday Sep 7, 2026.
    // 04:29:59.999 is the very last millisecond of the previous week (Week 36, Aug 31 - Sep 6).
    // 04:30:00.000 is the very first millisecond of the new week (Week 37, Sep 7 - Sep 13).
    const mon429 = new Date(2026, 8, 7, 4, 29, 59, 999).getTime(); // 2026-09-07 04:29:59.999
    const mon430 = new Date(2026, 8, 7, 4, 30, 0, 0).getTime();     // 2026-09-07 04:30:00.000

    it("assigns Monday 04:29:59.999 to Sunday adherence day and previous ISO week", () => {
      const adhDateStr = getAdherenceDateStr(mon429);
      expect(adhDateStr).toBe(new Date(2026, 8, 6).toDateString()); // Sun Sep 06 2026

      const bounds = getCalendarWeekBounds(mon429);
      expect(bounds.weekKey).toBe("2026-W36");
      expect(bounds.startDate).toBe("2026-08-31");
      expect(bounds.endDate).toBe("2026-09-06");
      expect(bounds.startTimestamp).toBe(new Date(2026, 7, 31, 4, 30, 0, 0).getTime());
      expect(bounds.endTimestampExclusive).toBe(new Date(2026, 8, 7, 4, 30, 0, 0).getTime());
      expect(mon429 < bounds.endTimestampExclusive).toBe(true);
    });

    it("assigns Monday 04:30:00.000 to Monday adherence day and new ISO week", () => {
      const adhDateStr = getAdherenceDateStr(mon430);
      expect(adhDateStr).toBe(new Date(2026, 8, 7).toDateString()); // Mon Sep 07 2026

      const bounds = getCalendarWeekBounds(mon430);
      expect(bounds.weekKey).toBe("2026-W37");
      expect(bounds.startDate).toBe("2026-09-07");
      expect(bounds.endDate).toBe("2026-09-13");
      expect(bounds.startTimestamp).toBe(new Date(2026, 8, 7, 4, 30, 0, 0).getTime());
      expect(bounds.endTimestampExclusive).toBe(new Date(2026, 8, 14, 4, 30, 0, 0).getTime());
      expect(mon430 >= bounds.startTimestamp).toBe(true);
    });

    it("ensures endTimestampExclusive of W36 exactly equals startTimestamp of W37", () => {
      const bounds36 = getCalendarWeekBounds(mon429);
      const bounds37 = getCalendarWeekBounds(mon430);
      expect(bounds36.endTimestampExclusive).toBe(bounds37.startTimestamp);
      // Zero gap, zero overlap between consecutive weeks
      expect(bounds37.startTimestamp - bounds36.endTimestampExclusive).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // 2. MIDNIGHT-TO-04:30 CROSSOVER SIMULATIONS ACROSS EVERY WEEKDAY
  // ---------------------------------------------------------------------------
  describe("2. Midnight-to-04:30 Crossovers for Every Weekday", () => {
    // Days in Week 37: Mon Sep 7 to Sun Sep 13, 2026
    const days = [
      { name: "Monday", day: 7, prevAdhDayName: "Sun", currAdhDayName: "Mon" },
      { name: "Tuesday", day: 8, prevAdhDayName: "Mon", currAdhDayName: "Tue" },
      { name: "Wednesday", day: 9, prevAdhDayName: "Tue", currAdhDayName: "Wed" },
      { name: "Thursday", day: 10, prevAdhDayName: "Wed", currAdhDayName: "Thu" },
      { name: "Friday", day: 11, prevAdhDayName: "Thu", currAdhDayName: "Fri" },
      { name: "Saturday", day: 12, prevAdhDayName: "Fri", currAdhDayName: "Sat" },
      { name: "Sunday", day: 13, prevAdhDayName: "Sat", currAdhDayName: "Sun" },
    ];

    for (const d of days) {
      it(`correctly shifts 02:00 AM on ${d.name} to ${d.prevAdhDayName} adherence day`, () => {
        const at2am = new Date(2026, 8, d.day, 2, 0, 0, 0).getTime();
        const adh = getAdherenceDateStr(at2am);
        expect(adh.startsWith(d.prevAdhDayName)).toBe(true);
      });

      it(`correctly keeps 05:00 AM on ${d.name} on ${d.currAdhDayName} adherence day`, () => {
        const at5am = new Date(2026, 8, d.day, 5, 0, 0, 0).getTime();
        const adh = getAdherenceDateStr(at5am);
        expect(adh.startsWith(d.currAdhDayName)).toBe(true);
      });
    }
  });

  // ---------------------------------------------------------------------------
  // 3. MONTH AND YEAR BOUNDARIES, ISO WEEK 52/53, LEAP YEARS
  // ---------------------------------------------------------------------------
  describe("3. Month, Year, ISO Week 52/53, and Leap Year Transitions", () => {
    it("handles month boundary correctly (Aug 31 - Sep 6, 2026)", () => {
      const bounds = getCalendarWeekBounds(new Date(2026, 8, 2, 12, 0, 0)); // Sep 2, 2026 (Wed)
      expect(bounds.startDate).toBe("2026-08-31");
      expect(bounds.endDate).toBe("2026-09-06");
      expect(bounds.dayRange).toBe("Aug 31 – Sep 6, 2026");
      expect(bounds.adherenceDays).toHaveLength(7);
      expect(bounds.adherenceDays[0]).toBe(new Date(2026, 7, 31).toDateString());
      expect(bounds.adherenceDays[6]).toBe(new Date(2026, 8, 6).toDateString());
    });

    it("handles year boundary and ISO 53-week transition in 2026", () => {
      // 2026 starts on Thursday Jan 1, meaning 2026 has 53 ISO weeks!
      // Week 53 is Monday Dec 28, 2026 through Sunday Jan 3, 2027.
      const dec31 = new Date(2026, 11, 31, 12, 0, 0);
      const bounds53 = getCalendarWeekBounds(dec31);
      expect(bounds53.isoWeekNumber).toBe(53);
      expect(bounds53.year).toBe(2026);
      expect(bounds53.weekKey).toBe("2026-W53");
      expect(bounds53.startDate).toBe("2026-12-28");
      expect(bounds53.endDate).toBe("2027-01-03");
      expect(bounds53.dayRange).toBe("Dec 28, 2026 – Jan 3, 2027");

      // First week of 2027: Monday Jan 4, 2027
      const jan4 = new Date(2027, 0, 4, 12, 0, 0);
      const bounds01 = getCalendarWeekBounds(jan4);
      expect(bounds01.isoWeekNumber).toBe(1);
      expect(bounds01.year).toBe(2027);
      expect(bounds01.weekKey).toBe("2027-W01");
      expect(bounds01.startDate).toBe("2027-01-04");
      expect(bounds01.endDate).toBe("2027-01-10");
    });

    it("handles leap year Feb 29 correctly (2024 & 2028)", () => {
      // Feb 29, 2024 was Thursday
      const feb29_2024 = new Date(2024, 1, 29, 12, 0, 0);
      const bounds2024 = getCalendarWeekBounds(feb29_2024);
      expect(bounds2024.startDate).toBe("2024-02-26");
      expect(bounds2024.endDate).toBe("2024-03-03");
      expect(bounds2024.adherenceDays).toContain(new Date(2024, 1, 29).toDateString());

      // Feb 29, 2028 will be Tuesday
      const feb29_2028 = new Date(2028, 1, 29, 12, 0, 0);
      const bounds2028 = getCalendarWeekBounds(feb29_2028);
      expect(bounds2028.startDate).toBe("2028-02-28");
      expect(bounds2028.endDate).toBe("2028-03-05");
      expect(bounds2028.adherenceDays).toContain(new Date(2028, 1, 29).toDateString());
    });
  });

  // ---------------------------------------------------------------------------
  // 4. DAYLIGHT SAVING TIME (DST) INVARIANTS
  // ---------------------------------------------------------------------------
  describe("4. DST Transitions", () => {
    it("anchors week start and end to exactly 04:30:00 local time across DST transitions", () => {
      // Spring forward week in US: Sunday Mar 8, 2026. Week: Mon Mar 2 - Sun Mar 8, 2026.
      const marchWeek = getCalendarWeekBounds(new Date(2026, 2, 4, 12, 0, 0));
      const startD = new Date(marchWeek.startTimestamp);
      const endD = new Date(marchWeek.endTimestampExclusive);
      expect(startD.getHours()).toBe(4);
      expect(startD.getMinutes()).toBe(30);
      expect(startD.getSeconds()).toBe(0);
      expect(endD.getHours()).toBe(4);
      expect(endD.getMinutes()).toBe(30);
      expect(endD.getSeconds()).toBe(0);

      // Fall back week in US: Sunday Nov 1, 2026. Week: Mon Oct 26 - Sun Nov 1, 2026.
      const novWeek = getCalendarWeekBounds(new Date(2026, 9, 28, 12, 0, 0));
      const novStart = new Date(novWeek.startTimestamp);
      const novEnd = new Date(novWeek.endTimestampExclusive);
      expect(novStart.getHours()).toBe(4);
      expect(novStart.getMinutes()).toBe(30);
      expect(novStart.getSeconds()).toBe(0);
      expect(novEnd.getHours()).toBe(4);
      expect(novEnd.getMinutes()).toBe(30);
      expect(novEnd.getSeconds()).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // 5. SIGNUP TIMING AND ONBOARDING RAMP ELIGIBILITY
  // ---------------------------------------------------------------------------
  describe("5. Signup Timing on Every Weekday (Before/After 04:30) & Tenure Fairness", () => {
    // Week 37 bounds: Mon Sep 7, 04:30 to Mon Sep 14, 04:30.
    const week37Bounds = getCalendarWeekBounds(new Date(2026, 8, 8, 12, 0, 0));

    function evaluateTenure(signupTs: number) {
      const signupAdh = resolveAdherenceDay({ timestamp: signupTs });
      const signupIdx = week37Bounds.adherenceDays.indexOf(signupAdh);
      const isInitialWeek = signupIdx >= 0;
      const availableDays = isInitialWeek ? Math.max(1, 7 - signupIdx) : 7;
      const qualifiesByTenure = availableDays >= 4;
      return { signupAdh, signupIdx, isInitialWeek, availableDays, qualifiesByTenure };
    }

    it("Monday 03:00 signup is in previous week, not Week 37", () => {
      const mon3am = new Date(2026, 8, 7, 3, 0, 0, 0).getTime();
      const evalResult = evaluateTenure(mon3am);
      // Monday 03:00 has adherence day Sun Sep 06 2026, which is not in Week 37
      expect(evalResult.signupIdx).toBe(-1);
      expect(evalResult.isInitialWeek).toBe(false);
    });

    it("Monday 10:00 signup has 7 available days in Week 37", () => {
      const mon10am = new Date(2026, 8, 7, 10, 0, 0, 0).getTime();
      const evalResult = evaluateTenure(mon10am);
      expect(evalResult.signupIdx).toBe(0); // Monday
      expect(evalResult.availableDays).toBe(7);
      expect(evalResult.qualifiesByTenure).toBe(true);
    });

    it("Tuesday 10:00 signup has 6 available days in Week 37", () => {
      const tue10am = new Date(2026, 8, 8, 10, 0, 0, 0).getTime();
      const evalResult = evaluateTenure(tue10am);
      expect(evalResult.signupIdx).toBe(1); // Tuesday
      expect(evalResult.availableDays).toBe(6);
      expect(evalResult.qualifiesByTenure).toBe(true);
    });

    it("Wednesday 10:00 signup has 5 available days in Week 37", () => {
      const wed10am = new Date(2026, 8, 9, 10, 0, 0, 0).getTime();
      const evalResult = evaluateTenure(wed10am);
      expect(evalResult.signupIdx).toBe(2); // Wednesday
      expect(evalResult.availableDays).toBe(5);
      expect(evalResult.qualifiesByTenure).toBe(true);
    });

    it("Thursday 10:00 signup has 4 available days in Week 37", () => {
      const thu10am = new Date(2026, 8, 10, 10, 0, 0, 0).getTime();
      const evalResult = evaluateTenure(thu10am);
      expect(evalResult.signupIdx).toBe(3); // Thursday
      expect(evalResult.availableDays).toBe(4);
      expect(evalResult.qualifiesByTenure).toBe(true);
    });

    it("Friday 10:00 signup has 3 available days and is WITHHELD by onboarding ramp", () => {
      const fri10am = new Date(2026, 8, 11, 10, 0, 0, 0).getTime();
      const evalResult = evaluateTenure(fri10am);
      expect(evalResult.signupIdx).toBe(4); // Friday
      expect(evalResult.availableDays).toBe(3);
      expect(evalResult.qualifiesByTenure).toBe(false); // Withheld!
    });

    it("Saturday 10:00 signup has 2 available days and is WITHHELD by onboarding ramp", () => {
      const sat10am = new Date(2026, 8, 12, 10, 0, 0, 0).getTime();
      const evalResult = evaluateTenure(sat10am);
      expect(evalResult.signupIdx).toBe(5); // Saturday
      expect(evalResult.availableDays).toBe(2);
      expect(evalResult.qualifiesByTenure).toBe(false); // Withheld!
    });

    it("Sunday 10:00 signup has 1 available day and is WITHHELD by onboarding ramp", () => {
      const sun10am = new Date(2026, 8, 13, 10, 0, 0, 0).getTime();
      const evalResult = evaluateTenure(sun10am);
      expect(evalResult.signupIdx).toBe(6); // Sunday
      expect(evalResult.availableDays).toBe(1);
      expect(evalResult.qualifiesByTenure).toBe(false); // Withheld!
    });
  });

  // ---------------------------------------------------------------------------
  // 6. NEW USER LOGGING THRESHOLDS (0, 1, 2, 3+ DAYS) & BEHAVIORAL GATING
  // ---------------------------------------------------------------------------
  describe("6. Meaningful Evidence Gate (0, 1, 2, 3+ Logged Days)", () => {
    function checkEligibility(availableDays: number, totalLogged: number, behavioralLogged: number) {
      const isInitial = availableDays < 7;
      if (isInitial && (availableDays < 4 || totalLogged < 3 || behavioralLogged === 0)) {
        return false;
      }
      return true;
    }

    it("withholds initial week snapshot if user has 0 logs", () => {
      expect(checkEligibility(5, 0, 0)).toBe(false);
    });

    it("withholds initial week snapshot if user has only 1 logged day", () => {
      expect(checkEligibility(5, 1, 1)).toBe(false);
    });

    it("withholds initial week snapshot if user has only 2 logged days", () => {
      expect(checkEligibility(5, 2, 2)).toBe(false);
    });

    it("withholds initial week snapshot if user has 3 weight-only logs and 0 behavioral logs", () => {
      // 3 weight weigh-ins alone without food/sleep/workouts cannot generate an intelligence report
      expect(checkEligibility(5, 3, 0)).toBe(false);
    });

    it("permits initial week snapshot when user has 4 available days, 3 logged days with food/sleep", () => {
      expect(checkEligibility(4, 3, 3)).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // 7. IN-PROGRESS WEEKS NEVER GENERATE COMPLETED SNAPSHOTS
  // ---------------------------------------------------------------------------
  describe("7. getCompletedCalendarWeeks Temporal Safety", () => {
    it("returns empty array when currentTime is during the week", () => {
      const start = new Date(2026, 8, 7, 4, 30, 0, 0).getTime(); // Mon 04:30
      const midWeek = new Date(2026, 8, 11, 18, 0, 0, 0).getTime(); // Fri 18:00
      const completed = getCompletedCalendarWeeks(start, midWeek);
      expect(completed).toHaveLength(0);
    });

    it("returns empty array at Sunday 23:59:59.999", () => {
      const start = new Date(2026, 8, 7, 4, 30, 0, 0).getTime();
      const sunEnd = new Date(2026, 8, 13, 23, 59, 59, 999).getTime();
      const completed = getCompletedCalendarWeeks(start, sunEnd);
      expect(completed).toHaveLength(0);
    });

    it("returns empty array at Monday 04:29:59.999", () => {
      const start = new Date(2026, 8, 7, 4, 30, 0, 0).getTime();
      const mon429 = new Date(2026, 8, 14, 4, 29, 59, 999).getTime();
      const completed = getCompletedCalendarWeeks(start, mon429);
      expect(completed).toHaveLength(0);
    });

    it("returns exactly 1 week at Monday 04:30:00.000", () => {
      const start = new Date(2026, 8, 7, 4, 30, 0, 0).getTime();
      const mon430 = new Date(2026, 8, 14, 4, 30, 0, 0).getTime();
      const completed = getCompletedCalendarWeeks(start, mon430);
      expect(completed).toHaveLength(1);
      expect(completed[0].weekKey).toBe("2026-W37");
    });
  });

  // ---------------------------------------------------------------------------
  // 8. IDEMPOTENCY & REPORT RE-GENERATION
  // ---------------------------------------------------------------------------
  describe("8. Snapshot Idempotency and Deduplication", () => {
    it("generates deterministic document IDs that prevent duplicate records in Firestore", () => {
      const v2Snap: WeeklySnapshot = {
        snapshotVersion: 2,
        weekKey: "2026-W37",
        weekNumber: 37,
        label: "Week 37, 2026",
        dayRange: "Sep 7 – 13, 2026",
        timestamp: Date.now(),
        finalScore: 88,
        oneSentence: "Strong week.",
        coachParagraph: "Great job.",
        dataConfidencePct: 85,
        sleepScore: 85,
        nutritionScore: 90,
        consistencyScore: 88,
        weightTrendScore: 50,
        avgDailyCals: 2200,
        targetCals: 2200,
        calDelta: 0,
        calAdherenceDays: 6,
        avgDailyPro: 170,
        targetPro: 170,
        proDelta: 0,
        proAdherenceDays: 6,
        avgDailyCarbs: 220,
        targetCarbs: 220,
        avgDailyFats: 70,
        targetFats: 70,
        avgSleepHours: 7.8,
        weeklyWeightDelta: 0,
        recentWeight: [],
        strategy: "Maintain",
        cnsStatus: "High Readiness",
        cnsSub: "",
        cnsColor: "text-emerald-400",
        warnings: [],
        topActions: [],
      };

      const docId1 = weeklySnapshotDocId(v2Snap);
      const docId2 = weeklySnapshotDocId(v2Snap);
      expect(docId1).toBe("cw-2026-W37");
      expect(docId2).toBe("cw-2026-W37");

      // Deduplication key in reconciliation
      const dedupeKey = getWeeklySnapshotUniqueKey(v2Snap);
      expect(dedupeKey).toBe("cw-2026-W37");
    });

    it("distinguishes v1 legacy snapshots from v2 calendar week snapshots", () => {
      const legacySnap: WeeklySnapshot = {
        weekNumber: 37,
        label: "Week 37",
        dayRange: "Days 253-259",
        timestamp: Date.now(),
        finalScore: 70,
        oneSentence: "Legacy report.",
        coachParagraph: "",
        dataConfidencePct: 70,
        sleepScore: 70,
        nutritionScore: 70,
        consistencyScore: 70,
        weightTrendScore: 50,
        avgDailyCals: 2000,
        targetCals: 2000,
        calDelta: 0,
        calAdherenceDays: 5,
        avgDailyPro: 150,
        targetPro: 150,
        proDelta: 0,
        proAdherenceDays: 5,
        avgDailyCarbs: 200,
        targetCarbs: 200,
        avgDailyFats: 60,
        targetFats: 60,
        avgSleepHours: 7.0,
        weeklyWeightDelta: 0,
        recentWeight: [],
        strategy: "Maintain",
        cnsStatus: "Moderate Readiness",
        cnsSub: "",
        cnsColor: "text-white",
        warnings: [],
        topActions: [],
      };

      const docId = weeklySnapshotDocId(legacySnap);
      expect(docId).toBe("week-0037");

      const dedupeKey = getWeeklySnapshotUniqueKey(legacySnap);
      expect(dedupeKey).toBe("v1-37");

      // Cannot collide with v2 snapshot of the same number
      expect(docId).not.toBe("cw-2026-W37");
      expect(dedupeKey).not.toBe("cw-2026-W37");
    });
  });

  // ---------------------------------------------------------------------------
  // 9. RECONNECT SYNCHRONIZATION GUARANTEES
  // ---------------------------------------------------------------------------
  describe("9. Reconnect / Synchronization Invariants", () => {
    it("never writes under previous user if account switches before sync", async () => {
      let writesToUser: string[] = [];

      const result = await executeReconnectSync("user_A", {
        isOnline: () => true,
        isStillActiveUser: () => false, // Active user switched before sync
        loadFoodLogs: () => [{ id: "f1", name: "Apple", calories: 95, protein: 0.5, carbs: 25, fats: 0.3, timestamp: Date.now() }],
        fetchUserFoodLogs: async () => [],
        saveUserFoodLog: async (uid) => { writesToUser.push(uid); },
      });

      expect(writesToUser).toHaveLength(0);
      expect(result.completed).toBe(false);
      expect(result.totalOps).toBe(0);
    });

    it("never writes under previous user if account switches in flight during domain fetch", async () => {
      let isInitialCall = true;
      let writesToUser: string[] = [];

      const result = await executeReconnectSync("user_A", {
        isOnline: () => true,
        isStillActiveUser: () => {
          if (isInitialCall) {
            isInitialCall = false;
            return true; // Still active at start
          }
          return false; // Switched while fetching
        },
        loadFoodLogs: () => [{ id: "f1", name: "Apple", calories: 95, protein: 0.5, carbs: 25, fats: 0.3, timestamp: Date.now() }],
        fetchUserFoodLogs: async () => [],
        saveUserFoodLog: async (uid) => { writesToUser.push(uid); },
      });

      expect(writesToUser).toHaveLength(0);
      expect(result.domains.foodLogs.status).toBe("skipped");
      expect(result.domains.foodLogs.reason).toBe("active_user_changed");
    });

    it("isolates domain failures so unreadable foodLogs does not block sleepLogs sync", async () => {
      let savedSleepUid = "";

      const result = await executeReconnectSync("test_user", {
        isOnline: () => true,
        isStillActiveUser: () => true,
        loadFoodLogs: () => null, // Corrupt/unreadable local food storage
        loadSleepLogs: () => [{ id: "s1", totalMinutes: 480, quality: "Good", timestamp: Date.now() }],
        fetchUserSleepLogs: async () => [],
        saveUserSleepLog: async (uid) => { savedSleepUid = uid; },
      });

      expect(result.domains.foodLogs.status).toBe("skipped");
      expect(result.domains.foodLogs.reason).toBe("local_read_failed");
      expect(result.domains.sleepLogs.status).toBe("synced");
      expect(result.domains.sleepLogs.uploadedCount).toBe(1);
      expect(savedSleepUid).toBe("test_user");
    });

    it("never resurrects deleted records when tombstones exist", async () => {
      const uploaded: string[] = [];
      const deletedFromCloud: string[] = [];

      await executeReconnectSync("user_tombstone", {
        isOnline: () => true,
        isStillActiveUser: () => true,
        loadFoodLogs: () => [
          { id: "active_food", name: "Banana", calories: 105, protein: 1.3, carbs: 27, fats: 0.3, timestamp: Date.now() },
          { id: "deleted_food", name: "Old Soda", calories: 140, protein: 0, carbs: 39, fats: 0, timestamp: Date.now() },
        ],
        loadDeletedLogIds: () => new Set(["deleted_food"]),
        fetchUserFoodLogs: async () => [
          { id: "deleted_food", name: "Old Soda", calories: 140, protein: 0, carbs: 39, fats: 0, timestamp: Date.now() },
        ],
        saveUserFoodLog: async (_, log) => { uploaded.push(log.id); },
        deleteUserFoodLog: async (_, logId) => { deletedFromCloud.push(logId); },
      });

      // deleted_food is NEVER uploaded
      expect(uploaded).toEqual(["active_food"]);
      // deleted_food is purged from cloud
      expect(deletedFromCloud).toEqual(["deleted_food"]);
    });
  });

  // ---------------------------------------------------------------------------
  // 10. PROGRESS SCREEN 7-DAY GRIDS
  // ---------------------------------------------------------------------------
  describe("10. Progress Screen 7-Day Grid Calendar Integrity", () => {
    it("returns 7 days starting from Monday and ending on Sunday", () => {
      const testTime = new Date(2026, 8, 9, 14, 0, 0).getTime(); // Wed Sep 9, 2026
      const weekDays = getCurrentCalendarWeekDays(testTime);

      expect(weekDays).toHaveLength(7);
      expect(weekDays[0].dayLabel).toBe("Mon");
      expect(weekDays[0].isoDate).toBe("2026-09-07");
      expect(weekDays[6].dayLabel).toBe("Sun");
      expect(weekDays[6].isoDate).toBe("2026-09-13");

      // Wed Sep 9 is current adherence day; Mon and Tue are past (isFuture === false);
      // Thu, Fri, Sat, Sun are future (isFuture === true).
      expect(weekDays[0].isFuture).toBe(false); // Mon
      expect(weekDays[1].isFuture).toBe(false); // Tue
      expect(weekDays[2].isFuture).toBe(false); // Wed
      expect(weekDays[3].isFuture).toBe(true);  // Thu
      expect(weekDays[4].isFuture).toBe(true);  // Fri
      expect(weekDays[5].isFuture).toBe(true);  // Sat
      expect(weekDays[6].isFuture).toBe(true);  // Sun
    });
  });
});
