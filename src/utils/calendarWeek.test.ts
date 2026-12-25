import { describe, it, expect } from 'vitest';
import {
  getCalendarWeekBounds,
  getCompletedCalendarWeeks,
  getCurrentCalendarWeekDays,
  getTrailingAdherenceDays,
  aggregateSleepLogsByDay,
  getWeeklyWeightTrend,
  getIsoWeek,
  formatDayRange,
  formatYmd,
} from './calendarWeek';

describe('calendarWeek.ts test suite', () => {
  describe('Group 1 — ISO 8601 week calculation', () => {
    it('computes correct ISO week for standard weeks (2026-W36)', () => {
      // 2026-08-31 is Monday
      const monday = new Date(2026, 7, 31); // month is 0-indexed: 7 = August
      const res = getIsoWeek(monday);
      expect(res.year).toBe(2026);
      expect(res.week).toBe(36);
    });

    it('defensively normalizes arbitrary non-Monday input dates to their Monday', () => {
      // All dates in the week Aug 31 – Sep 6, 2026 must return identical ISO week 36, 2026
      const monday = new Date(2026, 7, 31);
      const tuesday = new Date(2026, 8, 1);
      const wednesday = new Date(2026, 8, 2);
      const thursday = new Date(2026, 8, 3);
      const friday = new Date(2026, 8, 4);
      const saturday = new Date(2026, 8, 5);
      const sunday = new Date(2026, 8, 6);

      const expected = { year: 2026, week: 36 };
      expect(getIsoWeek(monday)).toEqual(expected);
      expect(getIsoWeek(tuesday)).toEqual(expected);
      expect(getIsoWeek(wednesday)).toEqual(expected);
      expect(getIsoWeek(thursday)).toEqual(expected);
      expect(getIsoWeek(friday)).toEqual(expected);
      expect(getIsoWeek(saturday)).toEqual(expected);
      expect(getIsoWeek(sunday)).toEqual(expected);
    });

    it('handles week 1 of a year starting in previous year (2025-W01 starts Dec 30, 2024)', () => {
      // 2024-12-30 is Monday. Thursday is 2025-01-02.
      const monday = new Date(2024, 11, 30);
      const res = getIsoWeek(monday);
      expect(res.year).toBe(2025);
      expect(res.week).toBe(1);
    });

    it('handles week 53 of a year ending in next year (2026-W53 starts Dec 28, 2026)', () => {
      // 2026-12-28 is Monday. Thursday is 2026-12-31.
      const monday = new Date(2026, 11, 28);
      const res = getIsoWeek(monday);
      expect(res.year).toBe(2026);
      expect(res.week).toBe(53);
    });

    it('handles week 1 of 2027 (starts Jan 4, 2027)', () => {
      const monday = new Date(2027, 0, 4);
      const res = getIsoWeek(monday);
      expect(res.year).toBe(2027);
      expect(res.week).toBe(1);
    });
  });

  describe('Group 2 — formatDayRange and formatYmd', () => {
    it('formats ranges in the same month with en-dash', () => {
      const mon = new Date(2026, 8, 7); // Sep 7, 2026
      const sun = new Date(2026, 8, 13); // Sep 13, 2026
      expect(formatDayRange(mon, sun)).toBe('Sep 7 – 13, 2026');
    });

    it('formats ranges across different months in the same year', () => {
      const mon = new Date(2026, 7, 31); // Aug 31, 2026
      const sun = new Date(2026, 8, 6); // Sep 6, 2026
      expect(formatDayRange(mon, sun)).toBe('Aug 31 – Sep 6, 2026');
    });

    it('formats ranges across different years', () => {
      const mon = new Date(2026, 11, 28); // Dec 28, 2026
      const sun = new Date(2027, 0, 3); // Jan 3, 2027
      expect(formatDayRange(mon, sun)).toBe('Dec 28, 2026 – Jan 3, 2027');
    });

    it('formats ISO dates correctly as YYYY-MM-DD', () => {
      expect(formatYmd(new Date(2026, 7, 31))).toBe('2026-08-31');
      expect(formatYmd(new Date(2026, 8, 6))).toBe('2026-09-06');
    });
  });

  describe('Group 3 — 04:30 AM adherence boundary semantics', () => {
    it('Monday at 04:30:00.000 is the exact first millisecond of the new calendar week', () => {
      const mon430 = new Date(2026, 7, 31, 4, 30, 0, 0);
      const bounds = getCalendarWeekBounds(mon430);
      expect(bounds.weekKey).toBe('2026-W36');
      expect(bounds.startDate).toBe('2026-08-31');
      expect(bounds.endDate).toBe('2026-09-06');
      expect(bounds.startTimestamp).toBe(mon430.getTime());
    });

    it('Monday at 04:29:59.999 belongs to Sunday adherence day of previous week (2026-W35)', () => {
      const mon429 = new Date(2026, 7, 31, 4, 29, 59, 999);
      const bounds = getCalendarWeekBounds(mon429);
      expect(bounds.weekKey).toBe('2026-W35');
      expect(bounds.startDate).toBe('2026-08-24');
      expect(bounds.endDate).toBe('2026-08-30');
      expect(bounds.endTimestampExclusive).toBe(new Date(2026, 7, 31, 4, 30, 0, 0).getTime());
    });

    it('verifies explicit adherence & week assignments across the boundary spectrum', () => {
      // Sunday 23:00
      expect(getCalendarWeekBounds(new Date(2026, 7, 30, 23, 0, 0, 0)).weekKey).toBe('2026-W35');
      // Monday 00:30
      expect(getCalendarWeekBounds(new Date(2026, 7, 31, 0, 30, 0, 0)).weekKey).toBe('2026-W35');
      // Monday 02:00
      expect(getCalendarWeekBounds(new Date(2026, 7, 31, 2, 0, 0, 0)).weekKey).toBe('2026-W35');
      // Monday 04:29:59.999
      expect(getCalendarWeekBounds(new Date(2026, 7, 31, 4, 29, 59, 999)).weekKey).toBe('2026-W35');
      // Monday 04:30:00.000
      expect(getCalendarWeekBounds(new Date(2026, 7, 31, 4, 30, 0, 0)).weekKey).toBe('2026-W36');
      // Monday 10:00 (daytime)
      expect(getCalendarWeekBounds(new Date(2026, 7, 31, 10, 0, 0, 0)).weekKey).toBe('2026-W36');
      // Tuesday 12:00
      expect(getCalendarWeekBounds(new Date(2026, 8, 1, 12, 0, 0, 0)).weekKey).toBe('2026-W36');
      // Wednesday 12:00
      expect(getCalendarWeekBounds(new Date(2026, 8, 2, 12, 0, 0, 0)).weekKey).toBe('2026-W36');
      // Friday 18:00
      expect(getCalendarWeekBounds(new Date(2026, 8, 4, 18, 0, 0, 0)).weekKey).toBe('2026-W36');
      // Sunday 23:59:59
      expect(getCalendarWeekBounds(new Date(2026, 8, 6, 23, 59, 59, 999)).weekKey).toBe('2026-W36');
    });

    it('contains the exact 7 adherence day strings from Monday to Sunday', () => {
      const midWeek = new Date(2026, 8, 2, 12, 0, 0, 0); // Wednesday
      const bounds = getCalendarWeekBounds(midWeek);
      expect(bounds.adherenceDays).toHaveLength(7);
      expect(bounds.adherenceDays[0]).toBe(new Date(2026, 7, 31).toDateString()); // Mon Aug 31 2026
      expect(bounds.adherenceDays[1]).toBe(new Date(2026, 8, 1).toDateString());  // Tue Sep 01 2026
      expect(bounds.adherenceDays[2]).toBe(new Date(2026, 8, 2).toDateString());  // Wed Sep 02 2026
      expect(bounds.adherenceDays[3]).toBe(new Date(2026, 8, 3).toDateString());  // Thu Sep 03 2026
      expect(bounds.adherenceDays[4]).toBe(new Date(2026, 8, 4).toDateString());  // Fri Sep 04 2026
      expect(bounds.adherenceDays[5]).toBe(new Date(2026, 8, 5).toDateString());  // Sat Sep 05 2026
      expect(bounds.adherenceDays[6]).toBe(new Date(2026, 8, 6).toDateString());  // Sun Sep 06 2026
    });

    it('preserves exact 04:30:00.000 local boundaries across DST transitions', () => {
      // US DST Spring Forward 2026: Sunday March 8, 2026
      // The week containing March 8 is 2026-W11 (Monday March 9) or 2026-W10 (Monday March 2)
      const weekBeforeDst = getCalendarWeekBounds(new Date(2026, 2, 4, 12, 0, 0, 0)); // March 4, 2026
      const startD = new Date(weekBeforeDst.startTimestamp);
      const endD = new Date(weekBeforeDst.endTimestampExclusive);

      expect(startD.getHours()).toBe(4);
      expect(startD.getMinutes()).toBe(30);
      expect(endD.getHours()).toBe(4);
      expect(endD.getMinutes()).toBe(30);
    });
  });

  describe('Group 4 — getCompletedCalendarWeeks', () => {
    it('returns empty array if startTs >= endTs', () => {
      const now = Date.now();
      expect(getCompletedCalendarWeeks(now, now)).toEqual([]);
      expect(getCompletedCalendarWeeks(now, now - 1000)).toEqual([]);
    });

    it('Monday daytime signup (10:00 AM) includes Week 36 when week completes', () => {
      // Monday Aug 31, 2026 at 10:00:00.000 (daytime signup)
      const signupTs = new Date(2026, 7, 31, 10, 0, 0, 0).getTime();
      // Probe on Tuesday Sep 8, 2026 at 10:00 (after 2026-W36 has completed on Sep 7 at 04:30)
      const probeTs = new Date(2026, 8, 8, 10, 0, 0, 0).getTime();

      const weeks = getCompletedCalendarWeeks(signupTs, probeTs);
      // Week 36 (Aug 31 to Sep 6) has fully elapsed and must NOT be discarded
      expect(weeks).toHaveLength(1);
      expect(weeks[0].weekKey).toBe('2026-W36');
      expect(weeks[0].startDate).toBe('2026-08-31');
      expect(weeks[0].endDate).toBe('2026-09-06');
    });

    it('Monday pre-04:30 signup (02:00 AM) enters Week 35 and returns both Week 35 and Week 36 once elapsed', () => {
      // Monday Aug 31, 2026 at 02:00:00.000 (adherence day is Sun Aug 30 -> Week 35)
      const signupTs = new Date(2026, 7, 31, 2, 0, 0, 0).getTime();
      // Probe on Tuesday Sep 8, 2026 at 10:00 (both Week 35 and Week 36 have completed)
      const probeTs = new Date(2026, 8, 8, 10, 0, 0, 0).getTime();

      const weeks = getCompletedCalendarWeeks(signupTs, probeTs);
      expect(weeks).toHaveLength(2);
      expect(weeks[0].weekKey).toBe('2026-W35');
      expect(weeks[1].weekKey).toBe('2026-W36');
    });

    it('Tuesday and Wednesday signups include Week 36 once elapsed for evidence evaluation', () => {
      // Tuesday Sep 1, 2026 at 14:00
      const tueSignup = new Date(2026, 8, 1, 14, 0, 0, 0).getTime();
      // Wednesday Sep 2, 2026 at 11:00
      const wedSignup = new Date(2026, 8, 2, 11, 0, 0, 0).getTime();

      const probeTs = new Date(2026, 8, 8, 10, 0, 0, 0).getTime();

      const tueWeeks = getCompletedCalendarWeeks(tueSignup, probeTs);
      expect(tueWeeks).toHaveLength(1);
      expect(tueWeeks[0].weekKey).toBe('2026-W36');

      const wedWeeks = getCompletedCalendarWeeks(wedSignup, probeTs);
      expect(wedWeeks).toHaveLength(1);
      expect(wedWeeks[0].weekKey).toBe('2026-W36');
    });

    it('returns empty array while the week is still in progress', () => {
      // Wednesday Sep 2, 2026 at 11:00
      const wedSignup = new Date(2026, 8, 2, 11, 0, 0, 0).getTime();
      // Probe on Friday Sep 4, 2026 at 18:00 (week in progress, completes Sep 7 at 04:30)
      const fridayProbe = new Date(2026, 8, 4, 18, 0, 0, 0).getTime();

      expect(getCompletedCalendarWeeks(wedSignup, fridayProbe)).toHaveLength(0);
    });

    it('does not complete the current week until Monday 04:30:00 local time', () => {
      const signupTs = new Date(2026, 7, 31, 4, 30, 0, 0).getTime();
      // Sunday Sep 6 at 23:00
      const sundayNight = new Date(2026, 8, 6, 23, 0, 0, 0).getTime();
      expect(getCompletedCalendarWeeks(signupTs, sundayNight)).toHaveLength(0);

      // Monday Sep 7 at 04:29:59 (1 ms before 04:30 cutoff)
      const monday429 = new Date(2026, 8, 7, 4, 29, 59, 999).getTime();
      expect(getCompletedCalendarWeeks(signupTs, monday429)).toHaveLength(0);

      // Monday Sep 7 at 04:30:00 (exact cutoff)
      const monday430 = new Date(2026, 8, 7, 4, 30, 0, 0).getTime();
      const completed = getCompletedCalendarWeeks(signupTs, monday430);
      expect(completed).toHaveLength(1);
      expect(completed[0].weekKey).toBe('2026-W36');
    });

    it('accumulates multiple completed weeks in chronological order', () => {
      const signupTs = new Date(2026, 7, 31, 4, 30, 0, 0).getTime();
      // 3 weeks later: Sep 22, 2026
      const probeTs = new Date(2026, 8, 22, 12, 0, 0, 0).getTime();
      const weeks = getCompletedCalendarWeeks(signupTs, probeTs);
      expect(weeks).toHaveLength(3);
      expect(weeks.map(w => w.weekKey)).toEqual(['2026-W36', '2026-W37', '2026-W38']);
    });
  });

  describe('Group 5 — getCurrentCalendarWeekDays', () => {
    it('returns 7 days with correct weekday labels Mon through Sun', () => {
      const wednesdayTime = new Date(2026, 8, 2, 14, 0, 0, 0).getTime(); // Wed Sep 2
      const days = getCurrentCalendarWeekDays(wednesdayTime);
      expect(days).toHaveLength(7);
      expect(days.map(d => d.dayLabel)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
      expect(days[0].isoDate).toBe('2026-08-31');
      expect(days[6].isoDate).toBe('2026-09-06');
    });

    it('marks future days correctly on Wednesday afternoon', () => {
      const wednesdayTime = new Date(2026, 8, 2, 14, 0, 0, 0).getTime(); // Wed Sep 2
      const days = getCurrentCalendarWeekDays(wednesdayTime);
      // Mon, Tue, Wed are past/current -> isFuture: false
      expect(days[0].isFuture).toBe(false); // Mon
      expect(days[1].isFuture).toBe(false); // Tue
      expect(days[2].isFuture).toBe(false); // Wed
      // Thu, Fri, Sat, Sun are future -> isFuture: true
      expect(days[3].isFuture).toBe(true);  // Thu
      expect(days[4].isFuture).toBe(true);  // Fri
      expect(days[5].isFuture).toBe(true);  // Sat
      expect(days[6].isFuture).toBe(true);  // Sun
    });

    it('marks all 7 days as non-future on Sunday evening', () => {
      const sundayTime = new Date(2026, 8, 6, 21, 0, 0, 0).getTime(); // Sun Sep 6
      const days = getCurrentCalendarWeekDays(sundayTime);
      expect(days.every(d => !d.isFuture)).toBe(true);
    });
  });

  describe('Group 6 — getWeeklyWeightTrend (genuine weekly weight trends)', () => {
    it('returns N consecutive calendar week buckets ending with current week', () => {
      // Wednesday Sep 2, 2026 (2026-W36)
      const currentTime = new Date(2026, 8, 2, 14, 0, 0, 0).getTime();
      const result = getWeeklyWeightTrend([], currentTime, 7);

      expect(result.buckets).toHaveLength(7);
      expect(result.buckets.map(b => b.weekKey)).toEqual([
        '2026-W30',
        '2026-W31',
        '2026-W32',
        '2026-W33',
        '2026-W34',
        '2026-W35',
        '2026-W36',
      ]);
      expect(result.buckets.map(b => b.weekLabel)).toEqual([
        'Jul 20', 'Jul 27', 'Aug 3', 'Aug 10', 'Aug 17', 'Aug 24', 'Now'
      ]);
      expect(result.buckets.map(b => b.displayLabel)).toEqual([
        'Week of Jul 20',
        'Week of Jul 27',
        'Week of Aug 3',
        'Week of Aug 10',
        'Week of Aug 17',
        'Week of Aug 24',
        'This week',
      ]);

      // Only the last bucket is the current week
      expect(result.buckets[6].isCurrentWeek).toBe(true);
      expect(result.buckets.slice(0, 6).every(b => !b.isCurrentWeek)).toBe(true);
    });

    it('averages intraday weigh-ins within an adherence day before computing weekly mean', () => {
      const currentTime = new Date(2026, 8, 2, 14, 0, 0, 0).getTime(); // Wed in 2026-W36

      // On Tuesday Sep 1: morning 80.0 kg, evening 81.0 kg -> daily avg = 80.5 kg
      const tueMorning = new Date(2026, 8, 1, 8, 0, 0, 0).getTime();
      const tueEvening = new Date(2026, 8, 1, 20, 0, 0, 0).getTime();

      // On Wednesday Sep 2: morning 79.5 kg -> daily avg = 79.5 kg
      const wedMorning = new Date(2026, 8, 2, 8, 0, 0, 0).getTime();

      const weightLogs = [
        { weight: 80.0, timestamp: tueMorning },
        { weight: 81.0, timestamp: tueEvening },
        { weight: 79.5, timestamp: wedMorning },
      ];

      const result = getWeeklyWeightTrend(weightLogs, currentTime, 7);
      const currentBucket = result.buckets[6];

      expect(currentBucket.weekKey).toBe('2026-W36');
      expect(currentBucket.entriesCount).toBe(2); // 2 distinct adherence days
      // Weekly average: (80.5 + 79.5) / 2 = 80.0 kg
      expect(currentBucket.weight).toBe(80.0);
      expect(result.entriesThisWeek).toBe(2);
      expect(result.hasData).toBe(true);
    });

    it('handles multiple historical weeks with sparse logging correctly', () => {
      const currentTime = new Date(2026, 8, 2, 14, 0, 0, 0).getTime(); // 2026-W36

      // Log in W34 (Aug 18, 2026): 82.0 kg
      const w34Log = new Date(2026, 7, 18, 10, 0, 0, 0).getTime();
      // Log in W35 (Aug 26, 2026): 81.2 kg
      const w35Log = new Date(2026, 7, 26, 10, 0, 0, 0).getTime();
      // Log in W36 (Sep 1, 2026): 80.4 kg
      const w36Log = new Date(2026, 8, 1, 10, 0, 0, 0).getTime();

      const result = getWeeklyWeightTrend([
        { weight: 82.0, timestamp: w34Log },
        { weight: 81.2, timestamp: w35Log },
        { weight: 80.4, timestamp: w36Log },
      ], currentTime, 7);

      // W30..W33 have no logs -> weight = 0, entriesCount = 0
      expect(result.buckets[0].weight).toBe(0);
      expect(result.buckets[1].weight).toBe(0);
      expect(result.buckets[2].weight).toBe(0);
      expect(result.buckets[3].weight).toBe(0);

      // W34
      expect(result.buckets[4].weekKey).toBe('2026-W34');
      expect(result.buckets[4].weight).toBe(82.0);
      expect(result.buckets[4].entriesCount).toBe(1);

      // W35
      expect(result.buckets[5].weekKey).toBe('2026-W35');
      expect(result.buckets[5].weight).toBe(81.2);
      expect(result.buckets[5].entriesCount).toBe(1);

      // W36
      expect(result.buckets[6].weekKey).toBe('2026-W36');
      expect(result.buckets[6].weight).toBe(80.4);
      expect(result.buckets[6].entriesCount).toBe(1);

      // Chart bounds padded nicely around 80.4 - 82.0:
      // minW: floor(80.4) - 1 = 79, maxW: ceil(82.0) + 1 = 83
      expect(result.minW).toBe(79);
      expect(result.maxW).toBe(83);
    });

    it('respects 04:30 AM adherence day cutoff across calendar week boundaries', () => {
      // Monday Sep 7 at 02:00 AM (still Sunday adherence day of 2026-W36)
      const lateSundayLog = new Date(2026, 8, 7, 2, 0, 0, 0).getTime();
      // Monday Sep 7 at 05:00 AM (Monday adherence day of 2026-W37)
      const earlyMondayLog = new Date(2026, 8, 7, 5, 0, 0, 0).getTime();

      // Probe time: Tuesday Sep 8 (2026-W37)
      const probeTime = new Date(2026, 8, 8, 12, 0, 0, 0).getTime();

      const result = getWeeklyWeightTrend([
        { weight: 75.0, timestamp: lateSundayLog },
        { weight: 74.0, timestamp: earlyMondayLog },
      ], probeTime, 3);

      expect(result.buckets).toHaveLength(3);
      // Buckets: W35, W36, W37
      const w36 = result.buckets.find(b => b.weekKey === '2026-W36');
      const w37 = result.buckets.find(b => b.weekKey === '2026-W37');

      expect(w36?.weight).toBe(75.0); // 02:00 AM Monday assigned to W36 Sunday
      expect(w37?.weight).toBe(74.0); // 05:00 AM Monday assigned to W37 Monday
    });

    it('handles year rollover (e.g. 2026-W53 -> 2027-W01) seamlessly with human-readable labels', () => {
      // Thursday Jan 7, 2027 (2027-W01)
      const probeTime = new Date(2027, 0, 7, 12, 0, 0, 0).getTime();
      const result = getWeeklyWeightTrend([], probeTime, 5);

      expect(result.buckets.map(b => b.weekKey)).toEqual([
        '2026-W50',
        '2026-W51',
        '2026-W52',
        '2026-W53',
        '2027-W01',
      ]);
      expect(result.buckets.map(b => b.weekLabel)).toEqual([
        'Dec 7',
        'Dec 14',
        'Dec 21',
        'Dec 28',
        'Now',
      ]);
      expect(result.buckets.map(b => b.displayLabel)).toEqual([
        'Week of Dec 7',
        'Week of Dec 14',
        'Week of Dec 21',
        'Week of Dec 28',
        'This week',
      ]);
      expect(result.buckets.every(b => !/^W\d+$/.test(b.weekLabel))).toBe(true);

      // Inside 2026-W53 (Dec 29, 2026): current week must say "Now" / "This week", never "W53"
      const w53Probe = new Date(2026, 11, 29, 12, 0, 0, 0).getTime();
      const w53Trend = getWeeklyWeightTrend([], w53Probe, 3);
      expect(w53Trend.buckets.map(b => b.weekKey)).toEqual([
        '2026-W51',
        '2026-W52',
        '2026-W53',
      ]);
      expect(w53Trend.buckets.map(b => b.weekLabel)).toEqual([
        'Dec 14',
        'Dec 21',
        'Now',
      ]);
      expect(w53Trend.buckets.map(b => b.displayLabel)).toEqual([
        'Week of Dec 14',
        'Week of Dec 21',
        'This week',
      ]);
    });

    it('preserves full precision in weekly average so lbs values round-trip with 0.0 lb drift', () => {
      const LBS_PER_KG = 2.20462;
      const toCanonicalKg = (displayLbs: number) => Math.round((displayLbs / LBS_PER_KG) * 1000) / 1000;
      const probeTime = new Date(2026, 11, 25, 15, 30, 0, 0).getTime();

      for (const lbs of [150.0, 154.0, 160.0, 165.0, 180.0]) {
        const storedKg = toCanonicalKg(lbs);
        const trend = getWeeklyWeightTrend([{ weight: storedKg, timestamp: probeTime }], probeTime, 1);
        const renderedLbs = (trend.buckets[0].weight * LBS_PER_KG).toFixed(1);
        expect(renderedLbs).toBe(lbs.toFixed(1));
      }
    });

    it('handles completely empty logs with hasData: false and minW/maxW = 0', () => {
      const result = getWeeklyWeightTrend([], Date.now(), 7);
      expect(result.hasData).toBe(false);
      expect(result.minW).toBe(0);
      expect(result.maxW).toBe(0);
      expect(result.entriesThisWeek).toBe(0);
      expect(result.buckets.every(b => b.weight === 0)).toBe(true);
    });

    it('produces identical weekly weight trend regardless of intraday weigh-in insertion order', () => {
      // Test reference: probe on Friday Sep 11, 2026 (2026-W37)
      const probeTime = new Date(2026, 8, 11, 12, 0, 0, 0).getTime();

      // Three weigh-ins on Tuesday Sep 8 (same adherence day):
      // Morning (07:00), Afternoon (14:00), Evening (21:00)
      // Daily average: (76.2 + 76.8 + 76.5) / 3 = 76.5 kg
      const tueMorning = { weight: 76.2, timestamp: new Date(2026, 8, 8, 7, 0, 0, 0).getTime() };
      const tueAfternoon = { weight: 76.8, timestamp: new Date(2026, 8, 8, 14, 0, 0, 0).getTime() };
      const tueEvening = { weight: 76.5, timestamp: new Date(2026, 8, 8, 21, 0, 0, 0).getTime() };

      // Two weigh-ins on Thursday Sep 10 (same adherence day):
      // Morning (06:30), Evening (20:00)
      // Daily average: (75.8 + 76.2) / 2 = 76.0 kg
      const thuMorning = { weight: 75.8, timestamp: new Date(2026, 8, 10, 6, 30, 0, 0).getTime() };
      const thuEvening = { weight: 76.2, timestamp: new Date(2026, 8, 10, 20, 0, 0, 0).getTime() };

      // Expected week average for W37: (76.5 + 76.0) / 2 = 76.25 kg (unrounded; 2 distinct adherence days)

      // 1. Chronological order
      const chronologicalLogs = [tueMorning, tueAfternoon, tueEvening, thuMorning, thuEvening];
      const resChronological = getWeeklyWeightTrend(chronologicalLogs, probeTime, 3);

      // 2. Reverse chronological order
      const reverseLogs = [thuEvening, thuMorning, tueEvening, tueAfternoon, tueMorning];
      const resReverse = getWeeklyWeightTrend(reverseLogs, probeTime, 3);

      // 3. Shuffled / interleaved order
      const shuffledLogs = [tueAfternoon, thuEvening, tueMorning, thuMorning, tueEvening];
      const resShuffled = getWeeklyWeightTrend(shuffledLogs, probeTime, 3);

      // Assert complete structural and numerical identity
      expect(resChronological).toEqual(resReverse);
      expect(resChronological).toEqual(resShuffled);

      // Verify specific calculated values in W37
      const currentWeekBucket = resChronological.buckets[resChronological.buckets.length - 1];
      expect(currentWeekBucket.weekKey).toBe('2026-W37');
      expect(currentWeekBucket.weight).toBe(76.25);
      expect(currentWeekBucket.entriesCount).toBe(2);
      expect(resChronological.entriesThisWeek).toBe(2);
    });

    it('honors stamped adherenceDay over live timestamp timezone recomputation', () => {
      // Probe on Tuesday Sep 8, 2026 (2026-W37).
      // Timestamp falls in W37 (Monday Sep 7 at 10:00 AM), but stamped adherenceDay is Sunday Sep 6 (2026-W36).
      const probeTime = new Date(2026, 8, 8, 12, 0, 0, 0).getTime();
      const mondayTimestamp = new Date(2026, 8, 7, 10, 0, 0, 0).getTime();
      const stampedSunday = new Date(2026, 8, 6, 0, 0, 0, 0).toDateString();

      const result = getWeeklyWeightTrend(
        [{ weight: 78.4, timestamp: mondayTimestamp, adherenceDay: stampedSunday }],
        probeTime,
        3
      );

      const w36 = result.buckets.find(b => b.weekKey === '2026-W36');
      const w37 = result.buckets.find(b => b.weekKey === '2026-W37');
      expect(w36?.weight).toBe(78.4);
      expect(w36?.entriesCount).toBe(1);
      expect(w37?.weight).toBe(0);
      expect(w37?.entriesCount).toBe(0);
    });
  });

  describe('Group 7 — getTrailingAdherenceDays & aggregateSleepLogsByDay', () => {
    it('returns 7 trailing adherence days ending on today with isFuture = false', () => {
      // Monday Sep 7, 2026 — must NOT wipe to 1 day + 6 future placeholders
      const mondayTime = new Date(2026, 8, 7, 10, 0, 0, 0).getTime();
      const days = getTrailingAdherenceDays(mondayTime, 7);

      expect(days).toHaveLength(7);
      expect(days[0].isoDate).toBe('2026-09-01');
      expect(days[0].dayLabel).toBe('Tue');
      expect(days[6].isoDate).toBe('2026-09-07');
      expect(days[6].dayLabel).toBe('Mon');
      expect(days.every(d => d.isFuture === false)).toBe(true);
    });

    it('sums daily sleep duration while keeping the longest entry quality (nap cannot overwrite night sleep)', () => {
      const refTime = new Date(2026, 8, 7, 12, 0, 0, 0).getTime();
      const days = getTrailingAdherenceDays(refTime, 7);
      const todayTs = new Date(2026, 8, 7, 8, 0, 0, 0).getTime();
      const todayAdh = new Date(2026, 8, 7, 0, 0, 0, 0).toDateString();

      const res = aggregateSleepLogsByDay(
        [
          { totalMinutes: 300, quality: 'Poor', timestamp: todayTs, adherenceDay: todayAdh },
          { totalMinutes: 25, quality: 'Optimal', timestamp: todayTs + 3600000, adherenceDay: todayAdh },
        ],
        days
      );

      expect(res.hasData).toBe(true);
      expect(res.arr[6].minutes).toBe(325);
      expect(res.arr[6].quality).toBe('Poor');
    });
  });
});

