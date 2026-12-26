import { FoodLog, SleepLog, WeightLog, WorkoutLog, WeeklySnapshot } from "../types";

export const VAELOR_ID_KEY_PREFIX = "vaelor_id_";

export const LOCAL_STORAGE_KEYS = {
  FOOD_LOGS: "vaelor_food_logs",
  SLEEP_LOGS: "vaelor_sleep_logs",
  WEIGHT_LOGS: "vaelor_weight_logs",
  WORKOUT_LOGS: "vaelor_workout_logs",
  LAST_ACTIVE: "vaelor_last_active_date",
  ONBOARDING_ANSWERS: "vaelor_onboarding_answers",
  ONBOARDING_ANALYSIS: "vaelor_onboarding_analysis",
  DELETED_LOG_IDS: "vaelor_deleted_log_ids",
  WEEKLY_SNAPSHOTS: "vaelor_weekly_snapshots",
  JOURNEY_START: "vaelor_journey_start",
  SUBSCRIPTION_STATE: "vaelor_subscription_state",
  USAGE_REFERENCE_TIMEZONE: "vaelor_usage_reference_timezone",
  NOTIFICATION_PREFS: "vaelor_notification_prefs",
  HEALTH_DATA_CONSENT: "vaelor_health_data_consent",
  BARCODE_BETA_ACKNOWLEDGED: "vaelor_barcode_beta_ack"
};

export function hasAcknowledgedBarcodeBeta(): boolean {
  try {
    return localStorage.getItem(LOCAL_STORAGE_KEYS.BARCODE_BETA_ACKNOWLEDGED) === "true";
  } catch {
    return false;
  }
}

export function setBarcodeBetaAcknowledged(): void {
  safeSetItem(LOCAL_STORAGE_KEYS.BARCODE_BETA_ACKNOWLEDGED, "true");
}

export interface NotificationMealSetting {
  enabled: boolean;
  hour: number;
  minute: number;
}

export interface NotificationPrefs {
  breakfast: NotificationMealSetting;
  lunch: NotificationMealSetting;
  dinner: NotificationMealSetting;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  breakfast: { enabled: true, hour: 9, minute: 0 },
  lunch: { enabled: true, hour: 14, minute: 0 },
  dinner: { enabled: true, hour: 20, minute: 0 }
};



/**
 * Shared single source of truth for per-entry food-log nutrient ceilings.
 *
 * MAX_CALORIES and MAX_MACRO_GRAMS match firestore.rules foodLogValid()
 * (10,000 kcal / 1,000 g per macro) so no entry accepted into localStorage can
 * be silently rejected on Firestore upload. MANUAL_MAX_* preserve the stricter
 * manual-entry input guard shown in FoodLoggerPage.tsx.
 */
export const FOOD_LOG_LIMITS = {
  MAX_CALORIES: 10000,
  MAX_MACRO_GRAMS: 1000,
  MANUAL_MAX_CALORIES: 5000,
  MANUAL_MAX_MACRO_GRAMS: 500,
} as const;

/** Finite, non-negative, and within the plausible ceiling for one entry. */
const isValidNutrient = (value: any, maxValue: number): boolean =>
  typeof value === "number" && isFinite(value) && value >= 0 && value <= maxValue;

export function cleanFoodLogs(logs: any[]): FoodLog[] {
  if (!Array.isArray(logs)) return [];
  return logs.filter((log) => {
    if (!log || typeof log !== "object") return false;
    if (typeof log.id !== "string") return false;
    if (!isValidNutrient(log.calories, FOOD_LOG_LIMITS.MAX_CALORIES)) return false;
    if (!isValidNutrient(log.protein, FOOD_LOG_LIMITS.MAX_MACRO_GRAMS)) return false;
    if (!isValidNutrient(log.carbs, FOOD_LOG_LIMITS.MAX_MACRO_GRAMS)) return false;
    if (!isValidNutrient(log.fats, FOOD_LOG_LIMITS.MAX_MACRO_GRAMS)) return false;
    if (typeof log.timestamp !== "number" || isNaN(log.timestamp)) return false;
    return true;
  });
}

export function cleanSleepLogs(logs: any[]): SleepLog[] {
  if (!Array.isArray(logs)) return [];
  
  const migrated = logs.map(log => {
      if (log && typeof log.durationHours === "number" && typeof log.totalMinutes !== "number") {
          log.totalMinutes = log.durationHours * 60;
      }
      return log;
  });

  return migrated.filter((log) => {
    if (!log || typeof log !== "object") return false;
    if (typeof log.id !== "string") return false;
    if (typeof log.totalMinutes !== "number" || isNaN(log.totalMinutes) || log.totalMinutes < 30 || log.totalMinutes > 960) return false;
    if (!['Poor', 'Fair', 'Good', 'Optimal'].includes(log.quality)) return false;
    if (typeof log.timestamp !== "number" || isNaN(log.timestamp)) return false;
    return true;
  });
}

export function cleanWeightLogs(logs: any[]): WeightLog[] {
  if (!Array.isArray(logs)) return [];
  return logs.filter((log) => {
    if (!log || typeof log !== "object") return false;
    if (typeof log.id !== "string") return false;
    if (typeof log.weight !== "number" || isNaN(log.weight) || log.weight < 20 || log.weight > 500) return false;
    if (typeof log.timestamp !== "number" || isNaN(log.timestamp)) return false;
    return true;
  });
}

export function loadFoodLogs(): FoodLog[] | null {
  try {
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
    if (!local) return [];
    return cleanFoodLogs(JSON.parse(local));
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${LOCAL_STORAGE_KEYS.FOOD_LOGS}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

export function loadSleepLogs(): SleepLog[] | null {
  try {
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
    if (!local) return [];
    return cleanSleepLogs(JSON.parse(local));
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${LOCAL_STORAGE_KEYS.SLEEP_LOGS}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

export function loadWeightLogs(): WeightLog[] | null {
  try {
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
    if (!local) return [];
    return cleanWeightLogs(JSON.parse(local));
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${LOCAL_STORAGE_KEYS.WEIGHT_LOGS}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

export function cleanWorkoutLogs(logs: any[]): WorkoutLog[] {
  if (!Array.isArray(logs)) return [];
  return logs.filter((log) => {
    if (!log || typeof log !== "object") return false;
    if (typeof log.id !== "string") return false;
    if (typeof log.exerciseName !== "string" || !log.exerciseName) return false;
    if (typeof log.setsPerformed !== "number" || isNaN(log.setsPerformed) || log.setsPerformed < 0) return false;
    if (typeof log.recommendedSets !== "number" || isNaN(log.recommendedSets)) return false;
    if (typeof log.timestamp !== "number" || isNaN(log.timestamp)) return false;
    if (log.setLoads !== undefined) {
      if (!Array.isArray(log.setLoads)) return false;
      if (log.setLoads.length !== log.setsPerformed) return false;
      const validLoads = log.setLoads.every(
        (w: any) =>
          typeof w === "number" &&
          Number.isFinite(w) &&
          w >= 0 &&
          w <= 500 &&
          // Accept 0.01 kg precision so lbs-converted loads (displayLoadToKg) survive persistence.
          Math.abs(w * 100 - Math.round(w * 100)) < 1e-6
      );
      if (!validLoads) return false;
    }
    if (log.intensity !== undefined) {
      if (
        typeof log.intensity !== "number" ||
        !Number.isInteger(log.intensity) ||
        log.intensity < 1 ||
        log.intensity > 5
      ) {
        return false;
      }
    }
    return true;
  });
}

export function loadWorkoutLogs(): WorkoutLog[] | null {
  try {
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.WORKOUT_LOGS);
    if (!local) return [];
    return cleanWorkoutLogs(JSON.parse(local));
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${LOCAL_STORAGE_KEYS.WORKOUT_LOGS}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

export function saveWorkoutLogs(logs: WorkoutLog[]): boolean {
  const cleanLogs = cleanWorkoutLogs(logs);
  return safeSetItem(LOCAL_STORAGE_KEYS.WORKOUT_LOGS, JSON.stringify(cleanLogs));
}

type StorageFailureHandler = (key: string, error: unknown) => void;
let onStorageFailure: StorageFailureHandler | null = null;
let hasReportedFailure = false;

/** Registered once by App.tsx. Fired on the FIRST failed write only. */
export function setStorageFailureHandler(fn: StorageFailureHandler | null): void {
  onStorageFailure = fn;
}

/**
 * Defensive localStorage writer. Never throws — protects user actions from
 * QuotaExceededError, fully-unavailable storage (SSR / disabled cookies), and
 * Safari Private Mode (where setItem throws on every call). A failed persist is
 * non-fatal: React state remains the source of truth for the session, and the
 * cloud sync layer still attempts its own write independently.
 *
 * @returns true if the write succeeded, false if it was safely swallowed.
 */
export function safeSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    const name = e instanceof Error ? e.name : "UnknownError";
    console.warn(`[Vaelor Storage] Persist failed for "${key}" (${name}). Continuing with in-memory state.`, e);
    if (!hasReportedFailure && onStorageFailure) {
      hasReportedFailure = true;
      try {
        onStorageFailure(key, e);
      } catch {
        // Reporting must never break a write path. safeSetItem's whole contract
        // is that it does not throw.
      }
    }
    return false;
  }
}

export function saveFoodLogs(logs: FoodLog[]): boolean {
  const cleanLogs = cleanFoodLogs(logs);
  return safeSetItem(LOCAL_STORAGE_KEYS.FOOD_LOGS, JSON.stringify(cleanLogs));
}

export function saveSleepLogs(logs: SleepLog[]): boolean {
  const cleanLogs = cleanSleepLogs(logs);
  return safeSetItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS, JSON.stringify(cleanLogs));
}

export function saveWeightLogs(logs: WeightLog[]): boolean {
  const cleanLogs = cleanWeightLogs(logs);
  return safeSetItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS, JSON.stringify(cleanLogs));
}

/**
 * Merges two log arrays (local and cloud) into a single deduplicated, chronologically-sorted union.
 *
 * Strategy:
 *  - Identity key: `id` (client-generated UUID, used as the Firestore document ID).
 *  - Deduplication: if the same `id` appears in both arrays, the entry with the higher
 *    `timestamp` is kept. Since logs are immutable after creation the timestamps should
 *    be identical in practice; the tiebreaker exists only as a safety net for clock-skew
 *    edge cases.
 *  - Local-only entries are preserved and must be uploaded to Firestore by the caller.
 *  - Cloud-only entries are preserved and are written to localStorage by the caller.
 *
 * @param localLogs - Current entries from localStorage (already cleaned by the load* helpers).
 * @param cloudLogs - Entries returned from the Firestore fetch.
 * @returns A new array containing the union of both sets, sorted by timestamp ascending.
 */
export function mergeLogs<T extends { id: string; timestamp: number }>(
  localLogs: T[],
  cloudLogs: T[]
): T[] {
  // Load tombstoned IDs to prevent resurrection of offline-deleted entries.
  const deletedIds = loadDeletedLogIds();

  if (deletedIds === null) {
    // Corrupt tombstone payload — return only local logs to prevent resurrection of deleted cloud entries.
    return [...localLogs].sort((a, b) => a.timestamp - b.timestamp);
  }

  const map = new Map<string, T>();

  // Seed with local entries first — they are the authoritative offline baseline.
  for (const log of localLogs) {
    if (!deletedIds.has(log.id)) map.set(log.id, log);
  }

  // Merge cloud entries: skip tombstoned IDs, resolve collisions by keeping higher timestamp.
  for (const log of cloudLogs) {
    if (deletedIds.has(log.id)) continue;
    const existing = map.get(log.id);
    if (!existing || log.timestamp > existing.timestamp) {
      map.set(log.id, log);
    }
  }

  // Return sorted chronologically so UI consumers receive a stable ordered list.
  return Array.from(map.values()).sort((a, b) => a.timestamp - b.timestamp);
}

// Tombstone helpers (Issue 3.1 - offline deletion resurrection fix)
export function loadDeletedLogIds(): Set<string> | null {
  let raw: string | null;
  try {
    raw = localStorage.getItem(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS);
  } catch (e) {
    // Storage itself is unreadable (disabled WebView, SecurityError). That is
    // NOT evidence that there are no tombstones — it is evidence we cannot
    // know, which is the same "unknown" state as a corrupt payload. Returning
    // an empty Set here (the pre-null-return behaviour) would tell mergeLogs
    // nothing was ever deleted and resurrect every deleted log.
    console.warn(`[Vaelor Storage] Tombstone payload for "${LOCAL_STORAGE_KEYS.DELETED_LOG_IDS}" could not be read. Treating tombstone state as unknown.`, e);
    return null;
  }
  if (!raw) return new Set();
  try {
    const ids = JSON.parse(raw);
    if (!Array.isArray(ids)) {
      console.warn(`[Vaelor Storage] Tombstone payload for "${LOCAL_STORAGE_KEYS.DELETED_LOG_IDS}" is not an array. Preserving raw value for diagnosis.`, raw);
      return null;
    }
    return new Set(ids as string[]);
  } catch (e) {
    console.warn(`[Vaelor Storage] Tombstone payload for "${LOCAL_STORAGE_KEYS.DELETED_LOG_IDS}" is corrupt (JSON parse failure). Preserving raw value for diagnosis.`, raw, e);
    return null;
  }
}

// A tombstone only needs to outlive the window where an offline-queued delete
// could otherwise be undone by a slow/late cloud sync — it doesn't need to be
// permanent. Without a cap this list (never pruned, JSON-parsed on every
// mergeLogs() call at every login) grows forever for any long-lived account.
// Sets preserve insertion order, so dropping from the front evicts the oldest.
const MAX_TRACKED_DELETED_LOG_IDS = 500;

export function addToDeletedLogs(id: string): void {
  try {
    const ids = loadDeletedLogIds();
    if (ids === null) {
      console.warn(`[Vaelor Storage] Tombstone payload for "${LOCAL_STORAGE_KEYS.DELETED_LOG_IDS}" is corrupt. Preserving corrupt payload for diagnosis; write skipped.`);
      return;
    }
    ids.add(id);
    while (ids.size > MAX_TRACKED_DELETED_LOG_IDS) {
      const oldest = ids.values().next().value;
      if (oldest === undefined) break;
      ids.delete(oldest);
    }
    safeSetItem(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS, JSON.stringify(Array.from(ids)));
  } catch {
    // Non-fatal
  }
}

/**
 * Removes a tombstone ID only after its corresponding Firestore delete is confirmed,
 * preventing the 500-ID FIFO cap from evicting still-pending offline deletes.
 * Preserves corrupt tombstone payloads untouched.
 */
export function removeFromDeletedLogs(id: string): boolean {
  try {
    const ids = loadDeletedLogIds();
    if (ids === null) return false;
    if (!ids.has(id)) return true;
    ids.delete(id);
    return safeSetItem(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS, JSON.stringify(Array.from(ids)));
  } catch {
    return false;
  }
}

/**
 * Safely re-hydrates a corrupt local log key (`localLogs === null`) from a
 * confirmed, online, non-timed-out Firestore fetch so one corrupt key never
 * permanently deadlocks logging or deleting for that domain.
 */
export function recoverCorruptLogKey<T extends { id: string }>(
  localLogs: T[] | null,
  cloudLogs: T[],
  options: {
    cloudFetchSucceeded: boolean;
    isOnline: boolean;
    saveLogs: (logs: T[]) => boolean;
  }
): { recovered: boolean; logs: T[] | null } {
  if (localLogs !== null) return { recovered: false, logs: localLogs };
  if (!options.cloudFetchSucceeded || !options.isOnline) {
    return { recovered: false, logs: null };
  }
  const deletedIds = loadDeletedLogIds();
  const filtered = deletedIds ? cloudLogs.filter((l) => !deletedIds.has(l.id)) : cloudLogs;
  if (!options.saveLogs(filtered)) {
    return { recovered: false, logs: null };
  }
  return { recovered: true, logs: filtered };
}

export function cleanWeeklySnapshots(snapshots: any[]): WeeklySnapshot[] {
  if (!Array.isArray(snapshots)) return [];
  return snapshots.filter((snap) => {
    if (!snap || typeof snap !== "object") return false;
    if (typeof snap.weekNumber !== "number") return false;
    if (typeof snap.finalScore !== "number") return false;
    if (typeof snap.oneSentence !== "string") return false;
    if (typeof snap.coachParagraph !== "string") return false;
    if (snap.snapshotVersion === 2) {
      if (typeof snap.weekKey !== "string" || !/^\d{4}-W\d{2}$/.test(snap.weekKey)) {
        return false;
      }
    }
    return true;
  });
}

export function loadWeeklySnapshots(): WeeklySnapshot[] | null {
  try {
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS);
    if (!local) return [];
    return cleanWeeklySnapshots(JSON.parse(local));
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

export function saveWeeklySnapshots(snapshots: WeeklySnapshot[]) {
  const cleanSnaps = cleanWeeklySnapshots(snapshots);
  safeSetItem(LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS, JSON.stringify(cleanSnaps));
}

function cleanMealSetting(setting: any, defaultSetting: NotificationMealSetting): NotificationMealSetting {
  if (!setting || typeof setting !== "object") return defaultSetting;
  const enabled = typeof setting.enabled === "boolean" ? setting.enabled : defaultSetting.enabled;
  const hour = typeof setting.hour === "number" && Number.isInteger(setting.hour) && setting.hour >= 0 && setting.hour <= 23
    ? setting.hour
    : defaultSetting.hour;
  const minute = typeof setting.minute === "number" && Number.isInteger(setting.minute) && setting.minute >= 0 && setting.minute <= 59
    ? setting.minute
    : defaultSetting.minute;
  return { enabled, hour, minute };
}

export function cleanNotificationPrefs(raw: any): NotificationPrefs {
  if (!raw || typeof raw !== "object") return DEFAULT_NOTIFICATION_PREFS;
  return {
    breakfast: cleanMealSetting(raw.breakfast, DEFAULT_NOTIFICATION_PREFS.breakfast),
    lunch: cleanMealSetting(raw.lunch, DEFAULT_NOTIFICATION_PREFS.lunch),
    dinner: cleanMealSetting(raw.dinner, DEFAULT_NOTIFICATION_PREFS.dinner),
  };
}

export function loadNotificationPrefs(): NotificationPrefs | null {
  try {
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.NOTIFICATION_PREFS);
    if (!local) return DEFAULT_NOTIFICATION_PREFS;
    return cleanNotificationPrefs(JSON.parse(local));
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${LOCAL_STORAGE_KEYS.NOTIFICATION_PREFS}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

export function saveNotificationPrefs(prefs: NotificationPrefs) {
  const clean = cleanNotificationPrefs(prefs);
  safeSetItem(LOCAL_STORAGE_KEYS.NOTIFICATION_PREFS, JSON.stringify(clean));
}


