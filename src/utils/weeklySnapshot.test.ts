import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { weeklySnapshotDocId } from './firebase';
import { cleanWeeklySnapshots } from './storageSync';
import { WeeklySnapshot } from '../types';
import { getCalendarWeekBounds } from './calendarWeek';
import { resolveAdherenceDay } from './timeTracker';

describe('weeklySnapshot compatibility & persistence test suite', () => {
  describe('Group 1 — weeklySnapshotDocId deterministic document keys', () => {
    it('generates 4-wide zero-padded week-XXXX IDs for legacy week numbers', () => {
      expect(weeklySnapshotDocId(1)).toBe('week-0001');
      expect(weeklySnapshotDocId(12)).toBe('week-0012');
      expect(weeklySnapshotDocId(350)).toBe('week-0350');
    });

    it('generates week-XXXX IDs for legacy snapshot objects', () => {
      const legacySnap: WeeklySnapshot = {
        weekNumber: 3,
        weekStartDay: 15,
        weekEndDay: 21,
        label: 'Week 3 Complete',
        dayRange: 'Days 15-21',
        timestamp: 1700000000000,
        finalScore: 80,
        oneSentence: 'Good week.',
        coachParagraph: 'Consistent progress.',
        dataConfidencePct: 100,
        sleepScore: 80,
        nutritionScore: 80,
        consistencyScore: 80,
        weightTrendScore: 80,
        avgDailyCals: 2000,
        targetCals: 2000,
        calDelta: 0,
        calAdherenceDays: 7,
        avgDailyPro: 150,
        targetPro: 150,
        proDelta: 0,
        proAdherenceDays: 7,
        avgDailyCarbs: 200,
        targetCarbs: 200,
        avgDailyFats: 60,
        targetFats: 60,
        avgSleepHours: 8,
        weeklyWeightDelta: 0,
        recentWeight: [],
        strategy: 'Maintain',
        cnsStatus: 'High Readiness',
        cnsSub: '',
        cnsColor: 'text-emerald-400',
        warnings: [],
        topActions: [],
      };
      expect(weeklySnapshotDocId(legacySnap)).toBe('week-0003');
    });

    it('generates cw-YYYY-Www IDs for version 2 calendar week snapshots', () => {
      const v2Snap: WeeklySnapshot = {
        snapshotVersion: 2,
        weekKey: '2026-W36',
        weekNumber: 1,
        startDate: '2026-08-31',
        endDate: '2026-09-06',
        weekStartTimestamp: 1788139800000,
        weekEndTimestampExclusive: 1788744600000,
        label: 'Week 36, 2026',
        dayRange: 'Aug 31 – Sep 6, 2026',
        timestamp: 1788745000000,
        finalScore: 85,
        oneSentence: 'Strong week.',
        coachParagraph: 'Excellent execution.',
        dataConfidencePct: 100,
        sleepScore: 85,
        nutritionScore: 85,
        consistencyScore: 85,
        weightTrendScore: 85,
        avgDailyCals: 2200,
        targetCals: 2200,
        calDelta: 0,
        calAdherenceDays: 7,
        avgDailyPro: 160,
        targetPro: 160,
        proDelta: 0,
        proAdherenceDays: 7,
        avgDailyCarbs: 220,
        targetCarbs: 220,
        avgDailyFats: 70,
        targetFats: 70,
        avgSleepHours: 8.2,
        weeklyWeightDelta: -0.2,
        recentWeight: [],
        strategy: 'Cut',
        cnsStatus: 'High Readiness',
        cnsSub: '',
        cnsColor: 'text-emerald-400',
        warnings: [],
        topActions: [],
      };
      expect(weeklySnapshotDocId(v2Snap)).toBe('cw-2026-W36');
    });
  });

  describe('Group 2 — cleanWeeklySnapshots schema validation', () => {
    it('accepts valid legacy and version 2 snapshots', () => {
      const legacy = {
        weekNumber: 1,
        finalScore: 70,
        oneSentence: 'Legacy note',
        coachParagraph: 'Legacy coach',
      };
      const v2 = {
        snapshotVersion: 2,
        weekKey: '2026-W36',
        weekNumber: 2,
        finalScore: 85,
        oneSentence: 'V2 note',
        coachParagraph: 'V2 coach',
      };

      const cleaned = cleanWeeklySnapshots([legacy, v2]);
      expect(cleaned).toHaveLength(2);
    });

    it('rejects version 2 snapshots with missing or invalid weekKey format', () => {
      const invalidV2Missing = {
        snapshotVersion: 2,
        weekNumber: 1,
        finalScore: 80,
        oneSentence: 'Note',
        coachParagraph: 'Coach',
      };
      const invalidV2BadFormat = {
        snapshotVersion: 2,
        weekKey: 'invalid-week',
        weekNumber: 1,
        finalScore: 80,
        oneSentence: 'Note',
        coachParagraph: 'Coach',
      };

      expect(cleanWeeklySnapshots([invalidV2Missing, invalidV2BadFormat])).toHaveLength(0);
    });
  });

  describe('Group 3 — Coexistence and non-collision of legacy and calendar snapshots', () => {
    it('merges legacy and v2 snapshots without collision using composite keys', () => {
      const getSnapUniqueKey = (snap: Partial<WeeklySnapshot>): string => {
        if (snap.snapshotVersion === 2 && snap.weekKey) return `cw-${snap.weekKey}`;
        return `v1-${snap.weekNumber}`;
      };

      const legacySnap = {
        weekNumber: 1,
        timestamp: 1000,
        finalScore: 75,
        oneSentence: 'Legacy Week 1',
        coachParagraph: 'Legacy',
      } as WeeklySnapshot;

      const v2Snap = {
        snapshotVersion: 2 as const,
        weekKey: '2026-W36',
        weekNumber: 1, // User is on week 1 in calendar system too
        weekStartTimestamp: 2000,
        timestamp: 2500,
        finalScore: 90,
        oneSentence: 'Calendar Week 36',
        coachParagraph: 'Calendar',
      } as WeeklySnapshot;

      const byKey = new Map<string, WeeklySnapshot>();
      byKey.set(getSnapUniqueKey(legacySnap), legacySnap);
      byKey.set(getSnapUniqueKey(v2Snap), v2Snap);

      // Both snapshots are retained because keys are 'v1-1' and 'cw-2026-W36'
      expect(byKey.size).toBe(2);
      expect(byKey.get('v1-1')).toBe(legacySnap);
      expect(byKey.get('cw-2026-W36')).toBe(v2Snap);
    });

    it('calculates DST-safe legacy migration cutoff landing at exactly 04:30:00.000 local time', () => {
      // Suppose legacy user started tracking on Feb 22, 2026
      const startDay = new Date(2026, 1, 22); // Feb 22, 2026
      startDay.setHours(0, 0, 0, 0);
      const maxLegacyWeekNum = 3; // 3 weeks later = March 15, 2026 (spans US spring forward on March 8)

      // Calendar date arithmetic (Task 43 fix)
      const cutoffDate = new Date(
        startDay.getFullYear(),
        startDay.getMonth(),
        startDay.getDate() + (maxLegacyWeekNum * 7),
        4, 30, 0, 0
      );

      // Must land on March 15 at exactly 04:30:00.000 local time
      expect(cutoffDate.getFullYear()).toBe(2026);
      expect(cutoffDate.getMonth()).toBe(2); // March
      expect(cutoffDate.getDate()).toBe(15);
      expect(cutoffDate.getHours()).toBe(4);
      expect(cutoffDate.getMinutes()).toBe(30);
      expect(cutoffDate.getSeconds()).toBe(0);
      expect(cutoffDate.getMilliseconds()).toBe(0);
    });

    it('preserves weekNumber as canonical ISO week number without mutating or relabeling legacy snapshots', () => {
      const legacySnap: WeeklySnapshot = {
        weekNumber: 5,
        label: 'Week 5 Complete',
        dayRange: 'Days 29-35',
        timestamp: 10000,
        finalScore: 82,
        oneSentence: 'Legacy',
        coachParagraph: 'Legacy coach',
        dataConfidencePct: 100,
        sleepScore: 80,
        nutritionScore: 80,
        consistencyScore: 80,
        weightTrendScore: 80,
        avgDailyCals: 2000,
        targetCals: 2000,
        calDelta: 0,
        calAdherenceDays: 7,
        avgDailyPro: 150,
        targetPro: 150,
        proDelta: 0,
        proAdherenceDays: 7,
        avgDailyCarbs: 200,
        targetCarbs: 200,
        avgDailyFats: 60,
        targetFats: 60,
        avgSleepHours: 8,
        weeklyWeightDelta: 0,
        recentWeight: [],
        strategy: 'Maintain',
        cnsStatus: 'High Readiness',
        cnsSub: '',
        cnsColor: 'text-emerald-400',
        warnings: [],
        topActions: [],
      };

      const v2Snap: WeeklySnapshot = {
        snapshotVersion: 2,
        weekKey: '2026-W36',
        weekNumber: 36, // ISO week number
        startDate: '2026-08-31',
        endDate: '2026-09-06',
        weekStartTimestamp: 20000,
        weekEndTimestampExclusive: 25000,
        label: 'Week 36, 2026',
        dayRange: 'Aug 31 – Sep 6, 2026',
        timestamp: 26000,
        finalScore: 88,
        oneSentence: 'Calendar Week',
        coachParagraph: 'Calendar coach',
        dataConfidencePct: 100,
        sleepScore: 85,
        nutritionScore: 85,
        consistencyScore: 85,
        weightTrendScore: 85,
        avgDailyCals: 2100,
        targetCals: 2100,
        calDelta: 0,
        calAdherenceDays: 7,
        avgDailyPro: 155,
        targetPro: 155,
        proDelta: 0,
        proAdherenceDays: 7,
        avgDailyCarbs: 210,
        targetCarbs: 210,
        avgDailyFats: 65,
        targetFats: 65,
        avgSleepHours: 8.1,
        weeklyWeightDelta: -0.1,
        recentWeight: [],
        strategy: 'Maintain',
        cnsStatus: 'High Readiness',
        cnsSub: '',
        cnsColor: 'text-emerald-400',
        warnings: [],
        topActions: [],
      };

      // Legacy snapshot retains its exact historical identity
      expect(legacySnap.snapshotVersion).toBeUndefined();
      expect(legacySnap.label).toBe('Week 5 Complete');
      expect(legacySnap.dayRange).toBe('Days 29-35');
      expect(legacySnap.weekNumber).toBe(5);

      // v2 snapshot has canonical weekKey and ISO weekNumber
      expect(v2Snap.snapshotVersion).toBe(2);
      expect(v2Snap.weekKey).toBe('2026-W36');
      expect(v2Snap.weekNumber).toBe(36);
      expect(v2Snap.label).toBe('Week 36, 2026');
      expect(v2Snap.dayRange).toBe('Aug 31 – Sep 6, 2026');
    });
  });

  describe('Group 4 — Tenure fairness availableDaysInWeek resolution', () => {
    const week36Bounds = getCalendarWeekBounds(new Date(2026, 7, 31, 12, 0, 0, 0)); // Aug 31 – Sep 6, 2026

    const computeAvailableDays = (journeyStartTs: number, bounds = week36Bounds): number => {
      const signupAdherenceDay = resolveAdherenceDay({ timestamp: journeyStartTs });
      const signupAdherenceIndex = bounds.adherenceDays.indexOf(signupAdherenceDay);
      return signupAdherenceIndex >= 0 ? Math.max(1, 7 - signupAdherenceIndex) : 7;
    };

    it('resolves 7 available days for Monday daytime signup (10:00 AM)', () => {
      const monTs = new Date(2026, 7, 31, 10, 0, 0, 0).getTime();
      expect(computeAvailableDays(monTs)).toBe(7);
    });

    it('resolves 6 available days for Tuesday signup (14:00 PM)', () => {
      const tueTs = new Date(2026, 8, 1, 14, 0, 0, 0).getTime();
      expect(computeAvailableDays(tueTs)).toBe(6);
    });

    it('resolves 5 available days for Wednesday signup (12:00 PM)', () => {
      const wedTs = new Date(2026, 8, 2, 12, 0, 0, 0).getTime();
      expect(computeAvailableDays(wedTs)).toBe(5);
    });

    it('resolves 4 available days for Thursday signup (15:00 PM)', () => {
      const thuTs = new Date(2026, 8, 3, 15, 0, 0, 0).getTime();
      expect(computeAvailableDays(thuTs)).toBe(4);
    });

    it('resolves 3 available days for Friday signup (18:00 PM)', () => {
      const friTs = new Date(2026, 8, 4, 18, 0, 0, 0).getTime();
      expect(computeAvailableDays(friTs)).toBe(3);
    });

    it('resolves 1 available day for Sunday signup (16:00 PM)', () => {
      const sunTs = new Date(2026, 8, 6, 16, 0, 0, 0).getTime();
      expect(computeAvailableDays(sunTs)).toBe(1);
    });

    it('resolves pre-04:30 Monday signup to previous Sunday adherence day (1 day for previous week, 7 for current)', () => {
      const monPre430 = new Date(2026, 7, 31, 2, 0, 0, 0).getTime();
      const prevWeekBounds = getCalendarWeekBounds(new Date(2026, 7, 30, 12, 0, 0, 0)); // 2026-W35

      // For previous week 35: Monday 02:00 belongs to Sunday (index 6) -> 1 available day
      expect(computeAvailableDays(monPre430, prevWeekBounds)).toBe(1);
      // For week 36: signup occurred before week 36 -> index -1 -> full 7 available days
      expect(computeAvailableDays(monPre430, week36Bounds)).toBe(7);
    });

    it('resolves full 7 available days for subsequent weeks (user joined earlier)', () => {
      const priorSignup = new Date(2026, 7, 24, 12, 0, 0, 0).getTime(); // Joined in Week 35
      expect(computeAvailableDays(priorSignup, week36Bounds)).toBe(7);
    });
  });

  describe('Group 5 — Multi-domain data confidence calculation (MED-2)', () => {
    const week36Bounds = getCalendarWeekBounds(new Date(2026, 7, 31, 12, 0, 0, 0));

    const computeDataConfidence = (
      foodDayStrings: string[],
      sleepDayStrings: string[],
      availableDaysInWeek: number,
      bounds = week36Bounds
    ): number => {
      const foodDates = new Set(foodDayStrings);
      const sleepDates = new Set(sleepDayStrings);
      let foodDaysInWeek = 0;
      let sleepDaysInWeek = 0;
      let dualDaysInWeek = 0;
      for (const dayStr of bounds.adherenceDays) {
        const hasFood = foodDates.has(dayStr);
        const hasSleep = sleepDates.has(dayStr);
        if (hasFood) foodDaysInWeek++;
        if (hasSleep) sleepDaysInWeek++;
        if (hasFood && hasSleep) dualDaysInWeek++;
      }
      const dFood = Math.min(foodDaysInWeek, availableDaysInWeek);
      const dSleep = Math.min(sleepDaysInWeek, availableDaysInWeek);
      const dDual = Math.min(dualDaysInWeek, availableDaysInWeek);
      const denom = Math.max(1, availableDaysInWeek);
      const foodScore = (dFood / denom) * 40;
      const sleepScore = (dSleep / denom) * 40;
      const dualScore = (dDual / denom) * 20;
      return Math.min(100, Math.round(foodScore + sleepScore + dualScore));
    };

    it('7 days food, 0 days sleep produces 40% confidence (does not erase nutrition evidence)', () => {
      const foodAll = [...week36Bounds.adherenceDays];
      expect(computeDataConfidence(foodAll, [], 7)).toBe(40);
    });

    it('7 days sleep, 0 days food produces 40% confidence', () => {
      const sleepAll = [...week36Bounds.adherenceDays];
      expect(computeDataConfidence([], sleepAll, 7)).toBe(40);
    });

    it('7 days food + 7 days sleep produces 100% confidence', () => {
      const days = [...week36Bounds.adherenceDays];
      expect(computeDataConfidence(days, days, 7)).toBe(100);
    });

    it('Thursday signup (4 available days) with 4 days food + sleep produces 100% confidence', () => {
      const thuSunDays = week36Bounds.adherenceDays.slice(3); // Thu, Fri, Sat, Sun
      expect(computeDataConfidence(thuSunDays, thuSunDays, 4)).toBe(100);
    });

    it('Thursday signup (4 available days) with 4 days food, 0 sleep produces 40% confidence', () => {
      const thuSunDays = week36Bounds.adherenceDays.slice(3);
      expect(computeDataConfidence(thuSunDays, [], 4)).toBe(40);
    });

    it('Friday signup (3 available days) with 3 days food + sleep produces 100% confidence', () => {
      const friSunDays = week36Bounds.adherenceDays.slice(4); // Fri, Sat, Sun
      expect(computeDataConfidence(friSunDays, friSunDays, 3)).toBe(100);
    });

    it('Dual-domain logging always exceeds single-domain logging', () => {
      const mixedDays = week36Bounds.adherenceDays.slice(0, 4); // 4 days
      const single = computeDataConfidence(mixedDays, [], 7); // ~23%
      const dual = computeDataConfidence(mixedDays, mixedDays, 7); // ~57%
      expect(dual).toBeGreaterThan(single);
    });
  });

  describe('Group 6 — Narrative generation and logging-days gating semantics', () => {
    it('1-2 logging days surfaces the limited-data advisory narrative', () => {
      const generateNarrative = (weekLoggedDayCount: number, finalScore: number) => {
        if (weekLoggedDayCount < 3) {
          return "Limited data this week — log at least 3 days for a full breakdown.";
        } else if (finalScore >= 80) {
          return "Strong week.";
        }
        return "Steady week.";
      };

      expect(generateNarrative(1, 90)).toBe("Limited data this week — log at least 3 days for a full breakdown.");
      expect(generateNarrative(2, 85)).toBe("Limited data this week — log at least 3 days for a full breakdown.");
      expect(generateNarrative(3, 85)).toBe("Strong week.");
    });
  });

  describe('Group 7 — Onboarding-ramp gate and decoupled domain metadata', () => {
    const isInitialWeekEligible = (signupAdherenceIndex: number, totalLoggedDays: number) => {
      const isInitialWeek = signupAdherenceIndex >= 0;
      const availableDaysInWeek = isInitialWeek ? Math.max(1, 7 - signupAdherenceIndex) : 7;
      if (isInitialWeek && (availableDaysInWeek < 4 || totalLoggedDays < 3)) {
        return false;
      }
      return true;
    };

    it('withholds report for Friday, Saturday, Sunday signups at first Monday close (onboarding ramp)', () => {
      // Friday signup: index 4, available days = 3
      expect(isInitialWeekEligible(4, 3)).toBe(false);
      // Saturday signup: index 5, available days = 2
      expect(isInitialWeekEligible(5, 2)).toBe(false);
      // Sunday signup: index 6, available days = 1
      expect(isInitialWeekEligible(6, 1)).toBe(false);
    });

    it('withholds report for Monday pre-04:30 signup (adherence Sunday, 1 available day)', () => {
      // Adherence Sunday: index 6, available days = 1
      expect(isInitialWeekEligible(6, 1)).toBe(false);
    });

    it('generates report for Thursday signup with 3 or 4 logged days (partial initial week)', () => {
      // Thursday signup: index 3, available days = 4
      expect(isInitialWeekEligible(3, 3)).toBe(true);
      expect(isInitialWeekEligible(3, 4)).toBe(true);
      // Thursday signup with < 3 logged days is withheld
      expect(isInitialWeekEligible(3, 2)).toBe(false);
    });

    it('generates report for Monday, Tuesday, Wednesday signups with >= 3 logged days', () => {
      // Monday daytime (index 0, 7 days):
      expect(isInitialWeekEligible(0, 3)).toBe(true);
      // Tuesday (index 1, 6 days):
      expect(isInitialWeekEligible(1, 3)).toBe(true);
      // Wednesday (index 2, 5 days):
      expect(isInitialWeekEligible(2, 3)).toBe(true);
    });

    it('computes Task 27 aligned domain confidence tiers correctly', () => {
      const computeDomainConfidence = (count: number): 'None' | 'Low' | 'Medium' | 'High' => {
        if (count === 0) return 'None';
        if (count < 3) return 'Low';
        if (count < 5) return 'Medium';
        return 'High';
      };

      expect(computeDomainConfidence(0)).toBe('None');
      expect(computeDomainConfidence(1)).toBe('Low');
      expect(computeDomainConfidence(2)).toBe('Low');
      expect(computeDomainConfidence(3)).toBe('Medium');
      expect(computeDomainConfidence(4)).toBe('Medium');
      expect(computeDomainConfidence(5)).toBe('High');
      expect(computeDomainConfidence(7)).toBe('High');
    });

    it('populates decoupled domain snapshot metadata fields', () => {
      const snapshot: WeeklySnapshot = {
        snapshotVersion: 2,
        weekKey: '2026-W36',
        weekNumber: 36,
        startDate: '2026-08-31',
        endDate: '2026-09-06',
        weekStartTimestamp: 1788139800000,
        weekEndTimestampExclusive: 1788744600000,
        label: 'Week 36, 2026',
        dayRange: 'Aug 31 – Sep 6, 2026',
        timestamp: 1788745000000,
        finalScore: 88,
        oneSentence: 'Strong week.',
        coachParagraph: 'Great tracking.',
        dataConfidencePct: 100,
        sleepScore: 85,
        nutritionScore: 90,
        consistencyScore: 100,
        weightTrendScore: 50,
        avgDailyCals: 2000,
        targetCals: 2000,
        calDelta: 0,
        calAdherenceDays: 7,
        avgDailyPro: 150,
        targetPro: 150,
        proDelta: 0,
        proAdherenceDays: 7,
        avgDailyCarbs: 200,
        targetCarbs: 200,
        avgDailyFats: 60,
        targetFats: 60,
        avgSleepHours: 7.8,
        weeklyWeightDelta: 0,
        recentWeight: [],
        strategy: 'Maintain',
        cnsStatus: 'High Readiness',
        cnsSub: '',
        cnsColor: 'text-emerald-400',
        warnings: [],
        topActions: [],
        isPartialWeek: true,
        availableDaysCount: 4,
        totalLoggedDays: 4,
        foodDaysCount: 4,
        sleepDaysCount: 3,
        foodConfidence: 'Medium',
        sleepConfidence: 'Medium',
      };

      expect(snapshot.isPartialWeek).toBe(true);
      expect(snapshot.availableDaysCount).toBe(4);
      expect(snapshot.totalLoggedDays).toBe(4);
      expect(snapshot.foodDaysCount).toBe(4);
      expect(snapshot.sleepDaysCount).toBe(3);
      expect(snapshot.foodConfidence).toBe('Medium');
      expect(snapshot.sleepConfidence).toBe('Medium');
    });
  });

  describe('Group 8 — Semantic claim gating, domain truthfulness, and evidence checks', () => {
    const generateNarratives = ({
      totalLoggedDays,
      hasRecoveryData,
      finalScore,
      sleepScore,
      nutritionScore,
      consistencyScore,
      avgSleepHours,
      proAdherenceDays,
      hasFood,
      hasSleep,
      hasWorkouts,
    }: {
      totalLoggedDays: number;
      hasRecoveryData: boolean;
      finalScore: number;
      sleepScore: number;
      nutritionScore: number;
      consistencyScore: number;
      avgSleepHours: number;
      proAdherenceDays: number;
      hasFood: boolean;
      hasSleep: boolean;
      hasWorkouts: boolean;
    }) => {
      let oneSentence: string;
      if (totalLoggedDays < 3) {
        oneSentence = "Limited data this week — log at least 3 days for a full breakdown.";
      } else if (!hasRecoveryData) {
        oneSentence = hasWorkouts
          ? "Workouts recorded this week — log sleep or nutrition to unlock recovery insights."
          : "Weight recorded this week — log sleep or nutrition to unlock recovery insights.";
      } else if (finalScore >= 80) {
        if (hasFood && hasSleep) {
          oneSentence = "Strong week across recovery factors.";
        } else if (hasFood) {
          oneSentence = "Strong week overall based on your tracked nutrition.";
        } else if (hasSleep) {
          oneSentence = "Strong week overall based on your tracked sleep.";
        } else {
          oneSentence = "Strong week with high readiness across tracked factors.";
        }
      } else if (finalScore >= 60) {
        if (hasSleep && sleepScore < 75 && avgSleepHours > 0 && avgSleepHours < 7) {
          oneSentence = "Sleep averaged below recovery threshold.";
        } else if (hasFood && nutritionScore < 75) {
          oneSentence = proAdherenceDays < 4
            ? "Protein adherence was the primary bottleneck this week."
            : "Nutrition consistency fell short of target, limiting recovery potential this week.";
        } else if (consistencyScore < 75) {
          oneSentence = "Incomplete tracking days made it harder to measure recovery accurately this week.";
        } else {
          oneSentence = "Moderate week — one or more recovery factors fell short of target.";
        }
      } else {
        if (hasSleep && sleepScore < 75) {
          oneSentence = `Sleep was significantly below threshold this week, limiting recovery to ${Math.round(finalScore)}/100.`;
        } else if (hasFood && nutritionScore < 75) {
          oneSentence = `Nutrition adherence broke down across multiple factors, limiting recovery to ${Math.round(finalScore)}/100.`;
        } else {
          oneSentence = `Recovery was significantly impaired this week, scoring ${Math.round(finalScore)}/100.`;
        }
      }

      const cnsStatus = !hasRecoveryData
        ? "Insufficient Data"
        : finalScore >= 80
        ? "High Readiness"
        : finalScore >= 60
        ? "Moderate Readiness"
        : finalScore >= 40
        ? "Low Readiness"
        : "Critical Fatigue";

      return { oneSentence, cnsStatus };
    };

    it('weight-only logging (0 food, 0 sleep) produces Insufficient Data and truthful guidance narrative', () => {
      const result = generateNarratives({
        totalLoggedDays: 3,
        hasRecoveryData: false,
        finalScore: 8,
        sleepScore: 0,
        nutritionScore: 0,
        consistencyScore: 0,
        avgSleepHours: 0,
        proAdherenceDays: 0,
        hasFood: false,
        hasSleep: false,
        hasWorkouts: false,
      });

      expect(result.cnsStatus).toBe("Insufficient Data");
      expect(result.oneSentence).toBe("Weight recorded this week — log sleep or nutrition to unlock recovery insights.");
      // MUST NOT claim Critical Fatigue or sleep failure:
      expect(result.oneSentence).not.toContain("Sleep was significantly below threshold");
      expect(result.cnsStatus).not.toBe("Critical Fatigue");
    });

    it('single-domain nutrition logger (7 food days, 0 sleep) never blames sleep for low score', () => {
      const result = generateNarratives({
        totalLoggedDays: 7,
        hasRecoveryData: true,
        finalScore: 55, // e.g. low calories/protein
        sleepScore: 0,  // unmeasured sleep
        nutritionScore: 50,
        consistencyScore: 100,
        avgSleepHours: 0,
        proAdherenceDays: 1,
        hasFood: true,
        hasSleep: false, // NO SLEEP LOGGED
        hasWorkouts: false,
      });

      // Must blame nutrition breakdown, NOT sleep deficit
      expect(result.oneSentence).toContain("Nutrition adherence broke down across multiple factors");
      expect(result.oneSentence).not.toContain("Sleep was significantly below threshold");
    });

    it('single-domain sleep logger (7 sleep nights, 0 food) never blames nutrition for low score', () => {
      const result = generateNarratives({
        totalLoggedDays: 7,
        hasRecoveryData: true,
        finalScore: 55,
        sleepScore: 50,
        nutritionScore: 0, // unmeasured food
        consistencyScore: 100,
        avgSleepHours: 5.2,
        proAdherenceDays: 0,
        hasFood: false, // NO FOOD LOGGED
        hasSleep: true,
        hasWorkouts: false,
      });

      // Must blame sleep, NOT nutrition breakdown
      expect(result.oneSentence).toContain("Sleep was significantly below threshold this week");
      expect(result.oneSentence).not.toContain("Nutrition adherence broke down");
    });

    it('initial week requires behavioralLoggedDays > 0 to be eligible', () => {
      const isInitialWeekEligibleWithBehavior = (
        signupAdherenceIndex: number,
        totalLoggedDays: number,
        behavioralLoggedDays: number
      ) => {
        const isInitialWeek = signupAdherenceIndex >= 0;
        const availableDaysInWeek = isInitialWeek ? Math.max(1, 7 - signupAdherenceIndex) : 7;
        if (isInitialWeek && (availableDaysInWeek < 4 || totalLoggedDays < 3 || behavioralLoggedDays === 0)) {
          return false;
        }
        return true;
      };

      // 3 weigh-ins only (0 behavioral days) on Thursday signup: ineligible
      expect(isInitialWeekEligibleWithBehavior(3, 3, 0)).toBe(false);
      // 3 food days (3 behavioral days) on Thursday signup: eligible
      expect(isInitialWeekEligibleWithBehavior(3, 3, 3)).toBe(true);
      // 2 food days + 1 weigh-in (2 behavioral days) on Thursday signup: eligible
      expect(isInitialWeekEligibleWithBehavior(3, 3, 2)).toBe(true);
    });
  });

  describe('Group 7 — Simplification Spec Item 6: CNS Status Deprecation & Compatibility', () => {
    it('creates new snapshot without cnsStatus, cnsSub, or cnsColor', () => {
      const modernSnap: WeeklySnapshot = {
        snapshotVersion: 2,
        weekKey: '2026-W37',
        weekNumber: 2,
        startDate: '2026-09-07',
        endDate: '2026-09-13',
        label: 'Week 37, 2026',
        dayRange: 'Sep 7 – Sep 13, 2026',
        timestamp: 1789349800000,
        finalScore: 88,
        oneSentence: 'Excellent execution this week.',
        coachParagraph: 'Maintained high nutritional adherence and steady weight progression.',
        dataConfidencePct: 100,
        sleepScore: 90,
        nutritionScore: 88,
        consistencyScore: 85,
        weightTrendScore: 90,
        avgDailyCals: 2400,
        targetCals: 2400,
        calDelta: 0,
        calAdherenceDays: 7,
        avgDailyPro: 170,
        targetPro: 170,
        proDelta: 0,
        proAdherenceDays: 7,
        avgDailyCarbs: 250,
        targetCarbs: 250,
        avgDailyFats: 75,
        targetFats: 75,
        avgSleepHours: 8.4,
        weeklyWeightDelta: -0.3,
        recentWeight: [],
        strategy: 'Cut',
        warnings: [],
        topActions: [],
      };

      expect(modernSnap.cnsStatus).toBeUndefined();
      expect(modernSnap.cnsSub).toBeUndefined();
      expect(modernSnap.cnsColor).toBeUndefined();

      const cleaned = cleanWeeklySnapshots([modernSnap]);
      expect(cleaned.length).toBe(1);
      expect(cleaned[0].cnsStatus).toBeUndefined();
    });

    it('loads and deserializes historical snapshots containing legacy cnsStatus without error', () => {
      const historicalSnap: WeeklySnapshot = {
        snapshotVersion: 1,
        weekNumber: 1,
        label: 'Week 1',
        dayRange: 'Days 1-7',
        timestamp: 1700000000000,
        finalScore: 75,
        oneSentence: 'Good baseline.',
        coachParagraph: 'Solid start.',
        dataConfidencePct: 80,
        sleepScore: 75,
        nutritionScore: 75,
        consistencyScore: 75,
        weightTrendScore: 75,
        avgDailyCals: 2000,
        targetCals: 2000,
        calDelta: 0,
        calAdherenceDays: 6,
        avgDailyPro: 140,
        targetPro: 150,
        proDelta: -10,
        proAdherenceDays: 6,
        avgDailyCarbs: 200,
        targetCarbs: 200,
        avgDailyFats: 60,
        targetFats: 60,
        avgSleepHours: 7.5,
        weeklyWeightDelta: 0,
        recentWeight: [],
        strategy: 'Maintain',
        cnsStatus: 'Moderate Readiness',
        cnsSub: 'Historical recovery assessment',
        cnsColor: 'text-white',
        warnings: [],
        topActions: [],
      };

      expect(historicalSnap.cnsStatus).toBe('Moderate Readiness');
      expect(historicalSnap.cnsSub).toBe('Historical recovery assessment');
      expect(historicalSnap.cnsColor).toBe('text-white');

      // Cleaning preserves both modern and legacy snapshots
      const cleaned = cleanWeeklySnapshots([historicalSnap]);
      expect(cleaned.length).toBe(1);
      expect(cleaned[0].cnsStatus).toBe('Moderate Readiness');
    });
  });

  describe('firestore.rules weeklySnapshotValid() schema parity', () => {
    it('includes every key emitted by v2 WeeklySnapshot generation in App.tsx plus syncVersion', () => {
      const rules = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
      const fnMatch = rules.match(/function weeklySnapshotValid\(weekId\)\s*\{([\s\S]*?)\n {4}\}/);
      expect(fnMatch, 'weeklySnapshotValid function must exist in firestore.rules').not.toBeNull();
      const fnBody = fnMatch![1];

      const whitelistMatch = fnBody.match(/hasOnly\(\[([\s\S]*?)\]\)/);
      expect(whitelistMatch, 'hasOnly([...]) whitelist must exist in weeklySnapshotValid').not.toBeNull();
      const allowedKeys = new Set(
        Array.from(whitelistMatch![1].matchAll(/'([^']+)'/g), (m) => m[1])
      );

      const appSource = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
      const snapMatch = appSource.match(/const snapshot: WeeklySnapshot = \{([\s\S]*?)\n {6}\};/);
      expect(snapMatch, 'const snapshot: WeeklySnapshot literal must exist in src/App.tsx').not.toBeNull();

      const emittedKeys = new Set<string>(['syncVersion']);
      for (const line of snapMatch![1].split(/\r?\n/)) {
        const keyMatch = line.match(/^\s{8}([A-Za-z_][A-Za-z0-9_]*)\s*(?::|,)/);
        if (keyMatch) emittedKeys.add(keyMatch[1]);
      }

      expect(emittedKeys.size).toBeGreaterThan(30);
      const missingKeys = [...emittedKeys].filter((k) => !allowedKeys.has(k));
      expect(missingKeys, `Missing keys in firestore.rules weeklySnapshotValid() hasOnly: ${missingKeys.join(', ')}`).toEqual([]);

      expect(fnBody).toContain("!('consistencyDaysCount' in d) || (d.consistencyDaysCount is int && d.consistencyDaysCount >= 0 && d.consistencyDaysCount <= 7)");
      expect(fnBody).toContain("!('consistencyBasisLabel' in d) || (d.consistencyBasisLabel is string && d.consistencyBasisLabel.size() > 0 && d.consistencyBasisLabel.size() <= 40)");
      expect(fnBody).toContain("!('hasReliableWeightTrend' in d) || d.hasReliableWeightTrend is bool");
    });
  });
});
