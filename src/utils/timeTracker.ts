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

export function isSameAdherenceDay(ts1: number, ts2: number): boolean {
  return getAdherenceDateStr(ts1) === getAdherenceDateStr(ts2);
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
