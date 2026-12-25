export function getAdherenceDate(timestamp: number = Date.now()): Date {
  const d = new Date(timestamp);
  // Reset at 4:30 AM local time. 
  // To make the "adherence day" match the calendar day before 4:30 AM, 
  // we subtract 4 hours and 30 minutes.
  d.setHours(d.getHours() - 4);
  d.setMinutes(d.getMinutes() - 30);
  return d;
}

export function getAdherenceDateStr(timestamp: number = Date.now()): string {
  return getAdherenceDate(timestamp).toDateString();
}

/**
 * Resolves a log's adherence-day string, preferring the value stamped at
 * creation time (App.tsx's handleAdd*Log) over recomputing getAdherenceDateStr
 * from the raw timestamp against whatever timezone the device is CURRENTLY
 * set to. Recomputing live is what let a device timezone change (travel, or a
 * DST transition) silently reshuffle which day a past log counted toward —
 * streaks and scores could jump or reset with no data having actually changed.
 * Falls back to the old recompute for logs synced before this field existed.
 */
export function resolveAdherenceDay(log: { timestamp: number; adherenceDay?: string }): string {
  return log.adherenceDay ?? getAdherenceDateStr(log.timestamp);
}

/** Whether a log's resolved adherence day matches the adherence day of `referenceTimestamp`. */
export function isLogOnAdherenceDay(
  log: { timestamp: number; adherenceDay?: string },
  referenceTimestamp: number
): boolean {
  return resolveAdherenceDay(log) === getAdherenceDateStr(referenceTimestamp);
}

/**
 * Exact calendar-day delta between two local Dates or timestamps using local
 * midnights, safe across 23h DST spring-forward and 25h fall-back transitions.
 */
export function calendarDaysBetween(from: Date | number, to: Date | number): number {
  const fromD = typeof from === "number" ? new Date(from) : from;
  const toD = typeof to === "number" ? new Date(to) : to;
  const fromMid = new Date(fromD.getFullYear(), fromD.getMonth(), fromD.getDate()).getTime();
  const toMid = new Date(toD.getFullYear(), toD.getMonth(), toD.getDate()).getTime();
  return Math.round((toMid - fromMid) / (24 * 60 * 60 * 1000));
}

/**
 * Shifts a timestamp by `days` calendar days while preserving local wall-clock
 * time across DST spring-forward (23h) and fall-back (25h) boundaries.
 */
export function shiftCalendarDays(timestamp: number, days: number): number {
  const d = new Date(timestamp);
  d.setDate(d.getDate() + days);
  return d.getTime();
}
