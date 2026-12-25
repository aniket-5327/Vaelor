import { getAdherenceDate, resolveAdherenceDay } from './timeTracker';

export interface CalendarWeekBounds {
  /** Canonical ISO week string: "YYYY-Www" (e.g. "2026-W36"). Unique identifier. */
  weekKey: string;
  /** ISO year for this week (e.g. 2026). */
  year: number;
  /** ISO week number (1..53). */
  isoWeekNumber: number;
  /** ISO date string of Monday 00:00: "YYYY-MM-DD". */
  startDate: string;
  /** ISO date string of Sunday 23:59: "YYYY-MM-DD". */
  endDate: string;
  /** Epoch ms of Monday 04:30:00.000 local time (inclusive start of the calendar week). */
  startTimestamp: number;
  /** Epoch ms of the following Monday 04:30:00.000 local time (exclusive end of Sunday adherence day). */
  endTimestampExclusive: number;
  /** User-facing label: "Week 36, 2026". */
  label: string;
  /** User-facing date range: "Aug 31 – Sep 6, 2026" or "Sep 7 – 13, 2026". */
  dayRange: string;
  /** 7 consecutive adherence date strings: ["Mon Aug 31 2026", ..., "Sun Sep 06 2026"]. */
  adherenceDays: string[];
  /** Monday 00:00:00 local Date. */
  mondayDate: Date;
  /** Sunday 00:00:00 local Date. */
  sundayDate: Date;
}

export interface CalendarWeekDay {
  /** Adherence day string: e.g. "Mon Aug 31 2026". Matches resolveAdherenceDay(). */
  dateStr: string;
  /** Short weekday label: "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun". */
  dayLabel: string;
  /** ISO date string: "2026-08-31". */
  isoDate: string;
  /** Whether this day is after the current adherence day. */
  isFuture: boolean;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SHORT_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Formats a Date object to "YYYY-MM-DD" in local time.
 */
export function formatYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Computes ISO 8601 week number and ISO year for any given Date.
 * Defensively normalizes any input date to its Monday before calculating Thursday and week offset.
 * In ISO 8601, the week belongs to the year containing its Thursday.
 */
export function getIsoWeek(date: Date): { year: number; week: number } {
  const day = date.getDay(); // 0 is Sunday, 1 is Monday ... 6 is Saturday
  const isoDay = day === 0 ? 7 : day; // 1 is Monday ... 7 is Sunday
  const diffToMonday = 1 - isoDay;

  const mondayDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() + diffToMonday);
  mondayDate.setHours(0, 0, 0, 0);

  const thursday = new Date(mondayDate.getFullYear(), mondayDate.getMonth(), mondayDate.getDate() + 3);
  const targetYear = thursday.getFullYear();
  const jan4 = new Date(targetYear, 0, 4);
  const jan4Day = jan4.getDay() === 0 ? 7 : jan4.getDay();
  const week1Monday = new Date(targetYear, 0, 4 - (jan4Day - 1));
  week1Monday.setHours(0, 0, 0, 0);

  const diffMs = mondayDate.getTime() - week1Monday.getTime();
  const weekNumber = 1 + Math.round(diffMs / (7 * 24 * 60 * 60 * 1000));
  return { year: targetYear, week: weekNumber };
}

/**
 * Formats a concise human-readable date range for Monday through Sunday.
 * - Same month: "Sep 7 – 13, 2026"
 * - Different months: "Aug 31 – Sep 6, 2026"
 * - Cross-year: "Dec 28, 2026 – Jan 3, 2027"
 */
export function formatDayRange(monday: Date, sunday: Date): string {
  const startMonth = MONTH_NAMES[monday.getMonth()];
  const endMonth = MONTH_NAMES[sunday.getMonth()];
  const startDate = monday.getDate();
  const endDate = sunday.getDate();
  const startYear = monday.getFullYear();
  const endYear = sunday.getFullYear();

  if (startYear !== endYear) {
    return `${startMonth} ${startDate}, ${startYear} – ${endMonth} ${endDate}, ${endYear}`;
  }
  if (startMonth !== endMonth) {
    return `${startMonth} ${startDate} – ${endMonth} ${endDate}, ${startYear}`;
  }
  return `${startMonth} ${startDate} – ${endDate}, ${startYear}`;
}

/**
 * Formats a user-facing date-based label for a weekly report snapshot
 * (e.g. "Week of Dec 28") without exposing ISO week numbers like "Week 53, 2026".
 * Falls back to dayRange, then snapshot.label when startDate is unavailable.
 */
export function formatWeekReportLabel(snapshot: {
  startDate?: string;
  dayRange?: string;
  label: string;
}): string {
  if (snapshot.startDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(snapshot.startDate);
    if (match) {
      const monthIdx = Number(match[2]) - 1;
      const day = Number(match[3]);
      if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
        return `Week of ${MONTH_NAMES[monthIdx]} ${day}`;
      }
    }
  }
  if (snapshot.dayRange) return snapshot.dayRange;
  return snapshot.label;
}

/**
 * Returns canonical Monday–Sunday calendar week bounds for any given timestamp or Date.
 * 
 * Boundary semantics:
 * - Uses Vaelor's 04:30 AM adherence day cutoff (getAdherenceDate).
 * - A log on Monday at 01:00 AM has an adherence day of Sunday, so it belongs to the previous week.
 * - The week start (inclusive) is Monday 04:30:00.000 local time.
 * - The week end (exclusive) is the following Monday 04:30:00.000 local time.
 */
export function getCalendarWeekBounds(dateOrTimestamp: Date | number): CalendarWeekBounds {
  const timestamp = typeof dateOrTimestamp === "number" ? dateOrTimestamp : dateOrTimestamp.getTime();
  const adhDate = getAdherenceDate(timestamp);
  adhDate.setHours(0, 0, 0, 0);

  const dayOfWeek = adhDate.getDay(); // 0 is Sunday, 1 is Monday ... 6 is Saturday
  const isoDay = dayOfWeek === 0 ? 7 : dayOfWeek; // 1 is Monday ... 7 is Sunday

  const monday = new Date(adhDate.getFullYear(), adhDate.getMonth(), adhDate.getDate() - (isoDay - 1));
  monday.setHours(0, 0, 0, 0);

  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  sunday.setHours(0, 0, 0, 0);

  const startTimestamp = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate(), 4, 30, 0, 0).getTime();
  const endTimestampExclusive = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7, 4, 30, 0, 0).getTime();

  const adherenceDays: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    d.setHours(0, 0, 0, 0);
    adherenceDays.push(d.toDateString());
  }

  const { year: isoYear, week: isoWeekNumber } = getIsoWeek(monday);
  const weekKey = `${isoYear}-W${String(isoWeekNumber).padStart(2, "0")}`;
  const label = `Week ${isoWeekNumber}, ${isoYear}`;
  const dayRange = formatDayRange(monday, sunday);

  return {
    weekKey,
    year: isoYear,
    isoWeekNumber,
    startDate: formatYmd(monday),
    endDate: formatYmd(sunday),
    startTimestamp,
    endTimestampExclusive,
    label,
    dayRange,
    adherenceDays,
    mondayDate: monday,
    sundayDate: sunday,
  };
}

/**
 * Returns all complete, elapsed Monday–Sunday canonical calendar weeks between startTs and endTs.
 * 
 * Canonical week model:
 * - A user enters the system during the canonical week containing startTs (whether Monday 04:30,
 *   Monday daytime, Wednesday, or Friday).
 * - A canonical week is completed if and only if endTs >= week.endTimestampExclusive (Monday 04:30 local time).
 * - This function returns all elapsed canonical weeks. Domain-specific weekly report eligibility
 *   and data sufficiency (e.g. >= 3 logged days for narratives, >= 3 workouts for volume adherence,
 *   reliable weight trend thresholds) are evaluated downstream by the intelligence engine.
 */
export function getCompletedCalendarWeeks(startTs: number, endTs: number): CalendarWeekBounds[] {
  if (startTs >= endTs) return [];

  const firstWeek = getCalendarWeekBounds(startTs);
  let currentProbeTs = firstWeek.startTimestamp + 12 * 60 * 60 * 1000;

  const completedWeeks: CalendarWeekBounds[] = [];

  while (true) {
    const bounds = getCalendarWeekBounds(currentProbeTs);
    if (endTs < bounds.endTimestampExclusive) {
      // Still in progress
      break;
    }
    completedWeeks.push(bounds);
    currentProbeTs = bounds.endTimestampExclusive + 12 * 60 * 60 * 1000;
  }

  return completedWeeks;
}

/**
 * Generates the 7 days of the current calendar week for Progress charts (Sleep, Weight, Calories).
 * Returns Monday through Sunday with their respective adherence day string and isFuture flag.
 */
export function getCurrentCalendarWeekDays(currentTime: number = Date.now()): CalendarWeekDay[] {
  const bounds = getCalendarWeekBounds(currentTime);
  const currentAdherenceDate = getAdherenceDate(currentTime);
  currentAdherenceDate.setHours(0, 0, 0, 0);
  const currentAdhTime = currentAdherenceDate.getTime();

  const days: CalendarWeekDay[] = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(bounds.mondayDate.getFullYear(), bounds.mondayDate.getMonth(), bounds.mondayDate.getDate() + i);
    d.setHours(0, 0, 0, 0);
    const dateStr = d.toDateString();
    const isFuture = d.getTime() > currentAdhTime;

    days.push({
      dateStr,
      dayLabel: WEEKDAY_LABELS[i],
      isoDate: formatYmd(d),
      isFuture,
    });
  }

  return days;
}

/**
 * Generates the trailing N adherence days ending with the current adherence day.
 * Aligns Progress charts with the rolling 7-day window used by computeRecoveryData.
 */
export function getTrailingAdherenceDays(
  currentTime: number = Date.now(),
  numDays: number = 7
): CalendarWeekDay[] {
  const count = Math.max(1, Math.round(numDays));
  const currentAdherenceDate = getAdherenceDate(currentTime);
  currentAdherenceDate.setHours(0, 0, 0, 0);

  const days: CalendarWeekDay[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(
      currentAdherenceDate.getFullYear(),
      currentAdherenceDate.getMonth(),
      currentAdherenceDate.getDate() - i
    );
    d.setHours(0, 0, 0, 0);
    days.push({
      dateStr: d.toDateString(),
      dayLabel: SHORT_DAY_NAMES[d.getDay()],
      isoDate: formatYmd(d),
      isFuture: false,
    });
  }

  return days;
}

export interface AggregatedSleepDay {
  dateStr: string;
  minutes: number;
  quality?: 'Poor' | 'Fair' | 'Good' | 'Optimal';
  longestEntryMinutes: number;
  dayOfWeek: string;
  isFuture: boolean;
}

/**
 * Aggregates sleep logs onto the provided adherence days.
 * Sums durations per day while preserving the quality label of the longest entry
 * so a short nap cannot overwrite a poor night's sleep quality.
 */
export function aggregateSleepLogsByDay(
  sleepLogs: { totalMinutes: number; quality?: 'Poor' | 'Fair' | 'Good' | 'Optimal'; timestamp: number; adherenceDay?: string }[],
  days: CalendarWeekDay[]
): { arr: AggregatedSleepDay[]; maxMins: number; hasData: boolean } {
  const arr: AggregatedSleepDay[] = days.map((d) => ({
    dateStr: d.dateStr,
    minutes: 0,
    longestEntryMinutes: 0,
    dayOfWeek: d.dayLabel,
    isFuture: d.isFuture,
  }));

  sleepLogs.forEach((log) => {
    const logDateStr = resolveAdherenceDay(log);
    const match = arr.find((a) => a.dateStr === logDateStr);
    if (!match) return;
    const mins = Number.isFinite(log.totalMinutes) ? Math.max(0, log.totalMinutes) : 0;
    match.minutes += mins;
    if (log.quality && mins >= match.longestEntryMinutes) {
      match.longestEntryMinutes = mins;
      match.quality = log.quality;
    }
  });

  let maxMins = 0;
  let hasData = false;
  arr.forEach((d) => {
    if (d.minutes > 0) {
      if (d.minutes > maxMins) maxMins = d.minutes;
      hasData = true;
    }
  });

  const chartMaxMins = Math.max(540, maxMins > 0 ? Math.ceil(maxMins / 60) * 60 + 60 : 540);
  return { arr, maxMins: chartMaxMins, hasData };
}

export interface CalendarWeekWeightBucket {
  /** Canonical ISO week string: "YYYY-Www" (e.g. "2026-W36"). */
  weekKey: string;
  /** ISO week number (1..53). */
  isoWeekNumber: number;
  /** Human-readable short label for chart x-axis: "Now" or "Aug 31". */
  weekLabel: string;
  /** Human-readable heading for inspection banner and accessibility: "This week" or "Week of Aug 31". */
  displayLabel: string;
  /** Full label: "Week 36, 2026". */
  fullLabel: string;
  /** ISO date string of Monday: "YYYY-MM-DD". */
  startDate: string;
  /** Human-readable date range: "Aug 31 – Sep 6, 2026". */
  dayRange: string;
  /** Start of week (Monday 04:30:00 local time). */
  startTimestamp: number;
  /** End of week (following Monday 04:30:00 local time exclusive). */
  endTimestampExclusive: number;
  /** Average weight across all distinct adherence days logged in this week (0 if none). */
  weight: number;
  /** Number of distinct adherence days logged in this week (0..7). */
  entriesCount: number;
  /** Whether this bucket represents the current active calendar week. */
  isCurrentWeek: boolean;
}

export interface WeeklyWeightTrendResult {
  /** Trailing weeks array in chronological order (oldest to newest/current). */
  buckets: CalendarWeekWeightBucket[];
  /** Minimum chart bound (kg). */
  minW: number;
  /** Maximum chart bound (kg). */
  maxW: number;
  /** Whether at least one week has logged weight data. */
  hasData: boolean;
  /** Number of distinct adherence days logged in the current calendar week. */
  entriesThisWeek: number;
}

/**
 * Computes genuine weekly weight trend buckets across trailing calendar weeks.
 * 
 * - Each bucket represents one canonical Monday 04:30 -> Monday 04:30 calendar week.
 * - Intraday weigh-ins within the same adherence day are averaged first to prevent distortion.
 * - Weekly weight is the arithmetic mean across all distinct logged adherence days in that week.
 * - Returns `numWeeks` chronological buckets ending with the current in-progress calendar week.
 */
export function getWeeklyWeightTrend(
  weightLogs: { weight: number; timestamp: number; adherenceDay?: string }[],
  currentTime: number = Date.now(),
  numWeeks: number = 7
): WeeklyWeightTrendResult {
  if (numWeeks < 1) numWeeks = 1;

  const currentBounds = getCalendarWeekBounds(currentTime);
  const buckets: CalendarWeekWeightBucket[] = [];

  // Step backwards from the current week's Monday to construct numWeeks consecutive calendar weeks
  for (let i = numWeeks - 1; i >= 0; i--) {
    const monday = new Date(
      currentBounds.mondayDate.getFullYear(),
      currentBounds.mondayDate.getMonth(),
      currentBounds.mondayDate.getDate() - i * 7
    );
    // Probe at Monday noon to obtain canonical week bounds safely across DST and timezones
    const probeTs = monday.getTime() + 12 * 60 * 60 * 1000;
    const bounds = getCalendarWeekBounds(probeTs);
    const isCurrentWeek = (i === 0);

    // Filter logs belonging to this calendar week using adherence day matching
    const adherenceSet = new Set(bounds.adherenceDays);

    // Group by adherence day to average intraday weigh-ins
    const dayWeights = new Map<string, { sum: number; count: number }>();
    for (const log of weightLogs) {
      if (log && typeof log.weight === "number" && isFinite(log.weight) && log.weight > 0) {
        const adhDay = resolveAdherenceDay(log);
        if (adherenceSet.has(adhDay)) {
          const entry = dayWeights.get(adhDay);
          if (entry) {
            entry.sum += log.weight;
            entry.count += 1;
          } else {
            dayWeights.set(adhDay, { sum: log.weight, count: 1 });
          }
        }
      }
    }

    let weeklyWeight = 0;
    if (dayWeights.size > 0) {
      let totalDailyAvg = 0;
      for (const entry of dayWeights.values()) {
        totalDailyAvg += entry.sum / entry.count;
      }
      // Keep full precision so display-unit conversion (e.g. lbs) never double-rounds.
      weeklyWeight = totalDailyAvg / dayWeights.size;
    }

    const shortMondayLabel = `${MONTH_NAMES[bounds.mondayDate.getMonth()]} ${bounds.mondayDate.getDate()}`;
    buckets.push({
      weekKey: bounds.weekKey,
      isoWeekNumber: bounds.isoWeekNumber,
      weekLabel: isCurrentWeek ? "Now" : shortMondayLabel,
      displayLabel: isCurrentWeek ? "This week" : `Week of ${shortMondayLabel}`,
      fullLabel: bounds.label,
      startDate: bounds.startDate,
      dayRange: bounds.dayRange,
      startTimestamp: bounds.startTimestamp,
      endTimestampExclusive: bounds.endTimestampExclusive,
      weight: weeklyWeight,
      entriesCount: dayWeights.size,
      isCurrentWeek,
    });
  }

  let minW = 999;
  let maxW = 0;
  let hasData = false;

  for (const b of buckets) {
    if (b.weight > 0) {
      hasData = true;
      if (b.weight < minW) minW = b.weight;
      if (b.weight > maxW) maxW = b.weight;
    }
  }

  if (!hasData) {
    minW = 0;
    maxW = 0;
  } else {
    let chartMin = Math.floor(minW) - 1;
    let chartMax = Math.ceil(maxW) + 1;
    if (chartMax <= chartMin) {
      chartMax = chartMin + 2;
    }
    minW = chartMin;
    maxW = chartMax;
  }

  const currentWeekBucket = buckets[buckets.length - 1];
  const entriesThisWeek = currentWeekBucket ? currentWeekBucket.entriesCount : 0;

  return {
    buckets,
    minW,
    maxW,
    hasData,
    entriesThisWeek,
  };
}
