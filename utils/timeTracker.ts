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
