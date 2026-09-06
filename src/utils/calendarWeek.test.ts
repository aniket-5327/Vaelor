import { describe, it, expect } from 'vitest';
import {
  getCalendarWeekBounds,
  getCompletedCalendarWeeks,
  getCurrentCalendarWeekDays,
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
});
