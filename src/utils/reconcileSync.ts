import {
  FoodLog,
  SleepLog,
  WeightLog,
  WorkoutLog,
  WeeklySnapshot,
} from "../types";
import {
  loadFoodLogs,
  loadSleepLogs,
  loadWeightLogs,
  loadWorkoutLogs,
  loadWeeklySnapshots,
  loadDeletedLogIds,
  removeFromDeletedLogs,
} from "./storageSync";
import {
  CLOUD_SYNC_ENABLED,
  auth,
  fetchUserFoodLogs,
  saveUserFoodLog,
  deleteUserFoodLog,
  fetchUserSleepLogs,
  saveUserSleepLog,
  deleteUserSleepLog,
  fetchUserWeightLogs,
  saveUserWeightLog,
  deleteUserWeightLog,
  fetchUserWorkoutLogs,
  saveUserWorkoutLog,
  deleteUserWorkoutLog,
  fetchUserWeeklySnapshots,
  saveUserWeeklySnapshots,
} from "./firebase";

/**
 * Returns a unique, canonical key for a weekly snapshot.
 * - Version 2 calendar weeks: "cw-YYYY-Www" (e.g. "cw-2026-W36").
 * - Version 1 legacy journey weeks: "v1-N" (e.g. "v1-1").
 * Parallels App.tsx login snapshot hydration exactly.
 */
export function getWeeklySnapshotUniqueKey(snap: WeeklySnapshot): string {
  if (snap.snapshotVersion === 2 && snap.weekKey) {
    return `cw-${snap.weekKey}`;
  }
  return `v1-${snap.weekNumber}`;
}

export interface ReconcileDomainResult {
  domain: string;
  status: "synced" | "skipped" | "partial_failure";
  uploadedCount: number;
  deletedCount: number;
  reason?: string;
}

export interface ReconcileSyncResult {
  completed: boolean;
  domains: Record<string, ReconcileDomainResult>;
  totalOps: number;
}

export interface LogDomainConfig<T extends { id: string }> {
  name: string;
  loadLocal: () => T[] | null;
  fetchCloud: (uid: string) => Promise<T[]>;
  saveCloud: (uid: string, item: T) => Promise<void>;
  deleteCloud: (uid: string, id: string) => Promise<void>;
}

export interface ReconcileSyncDependencies {
  // Loaders
  loadFoodLogs?: () => FoodLog[] | null;
  loadSleepLogs?: () => SleepLog[] | null;
  loadWeightLogs?: () => WeightLog[] | null;
  loadWorkoutLogs?: () => WorkoutLog[] | null;
  loadWeeklySnapshots?: () => WeeklySnapshot[] | null;
  loadDeletedLogIds?: () => Set<string> | null;
  removeFromDeletedLogs?: (id: string) => boolean;

  // Cloud Fetchers
  fetchUserFoodLogs?: (uid: string) => Promise<FoodLog[]>;
  fetchUserSleepLogs?: (uid: string) => Promise<SleepLog[]>;
  fetchUserWeightLogs?: (uid: string) => Promise<WeightLog[]>;
  fetchUserWorkoutLogs?: (uid: string) => Promise<WorkoutLog[]>;
  fetchUserWeeklySnapshots?: (uid: string) => Promise<WeeklySnapshot[] | null>;

  // Cloud Writers / Deleters
  saveUserFoodLog?: (uid: string, log: FoodLog) => Promise<void>;
  deleteUserFoodLog?: (uid: string, logId: string) => Promise<void>;
  saveUserSleepLog?: (uid: string, log: SleepLog) => Promise<void>;
  deleteUserSleepLog?: (uid: string, logId: string) => Promise<void>;
  saveUserWeightLog?: (uid: string, log: WeightLog) => Promise<void>;
  deleteUserWeightLog?: (uid: string, logId: string) => Promise<void>;
  saveUserWorkoutLog?: (uid: string, log: WorkoutLog) => Promise<void>;
  deleteUserWorkoutLog?: (uid: string, logId: string) => Promise<void>;
  saveUserWeeklySnapshots?: (uid: string, snapshots: WeeklySnapshot[]) => Promise<void>;

  // Context Guards
  isStillActiveUser?: () => boolean;
  isOnline?: () => boolean;
  timeoutMs?: number;
}

/**
 * Lightweight promise timeout watchdog for cloud operations.
 * Rejects if the underlying promise does not settle within ms.
 */
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`[Vaelor Reconnect] Operation "${label}" timed out after ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
}

/**
 * Reconciles a single log domain (food, sleep, weight, or workout) in isolation.
 * Guarantees:
 * - Local storage is NEVER modified (strictly push-only).
 * - Local-read failure skips this domain without aborting others.
 * - Cloud-fetch failure skips this domain without destructive operations.
 * - Tombstones purge matching cloud docs, and locally tombstoned items are never uploaded.
 */
async function reconcileLogDomain<T extends { id: string }>(
  uid: string,
  config: LogDomainConfig<T>,
  deletedIds: Set<string> | null,
  isStillActiveUser: () => boolean,
  timeoutMs: number,
  isOnline: () => boolean,
  removeDeletedId: (id: string) => boolean
): Promise<ReconcileDomainResult> {
  // 1. Local read
  const localLogs = config.loadLocal();
  if (localLogs === null) {
    console.warn(`[Vaelor Reconnect] Local payload for "${config.name}" could not be read. Skipping domain.`);
    return {
      domain: config.name,
      status: "skipped",
      uploadedCount: 0,
      deletedCount: 0,
      reason: "local_read_failed",
    };
  }

  // 2. Cloud fetch with timeout
  let cloudLogs: T[];
  try {
    cloudLogs = await withTimeout(config.fetchCloud(uid), timeoutMs, `fetchUser${config.name}`);
  } catch (err) {
    console.warn(
      `[Vaelor Reconnect] Cloud fetch for "${config.name}" failed or timed out. Skipping domain to avoid incomplete reconciliation.`,
      err
    );
    return {
      domain: config.name,
      status: "skipped",
      uploadedCount: 0,
      deletedCount: 0,
      reason: "cloud_fetch_failed",
    };
  }

  if (!isStillActiveUser()) {
    return {
      domain: config.name,
      status: "skipped",
      uploadedCount: 0,
      deletedCount: 0,
      reason: "active_user_changed",
    };
  }

  const cloudIds = new Set(cloudLogs.map((l) => l.id));

  // Local logs absent from cloud and NOT tombstoned
  const toUpload = localLogs.filter(
    (l) => !cloudIds.has(l.id) && (deletedIds ? !deletedIds.has(l.id) : true)
  );

  // Cloud logs matching tombstone
  const toDelete = deletedIds ? cloudLogs.filter((l) => deletedIds.has(l.id)) : [];

  if (toUpload.length === 0 && toDelete.length === 0) {
    return {
      domain: config.name,
      status: "synced",
      uploadedCount: 0,
      deletedCount: 0,
    };
  }

  // Execute writes concurrently
  const uploadPromises = toUpload.map((item) => config.saveCloud(uid, item));
  const deletePromises = toDelete.map((item) => config.deleteCloud(uid, item.id));

  const results = await Promise.allSettled([...uploadPromises, ...deletePromises]);

  const uploadResults = results.slice(0, uploadPromises.length);
  const deleteResults = results.slice(uploadPromises.length);

  const uploadedCount = uploadResults.filter((r) => r.status === "fulfilled").length;
  const deletedCount = deleteResults.filter((r) => r.status === "fulfilled").length;
  const failedUploads = uploadResults.filter((r) => r.status === "rejected").length;
  const failedDeletes = deleteResults.filter((r) => r.status === "rejected").length;

  if (isOnline()) {
    deleteResults.forEach((res, idx) => {
      if (res.status === "fulfilled") {
        removeDeletedId(toDelete[idx].id);
      }
    });
  }

  const hasFailures = failedUploads > 0 || failedDeletes > 0;

  return {
    domain: config.name,
    status: hasFailures ? "partial_failure" : "synced",
    uploadedCount,
    deletedCount,
    ...(hasFailures ? { reason: `${failedUploads} upload(s) and ${failedDeletes} delete(s) failed` } : {}),
  };
}

/**
 * Reconciles weekly snapshots in isolation.
 * Guarantees:
 * - Local snapshots are NEVER overwritten or mutated.
 * - Missing cloud snapshots are backfilled to users/{uid}/weeklySnapshots.
 * - Idempotent upserts via deterministic snapshot keys.
 */
async function reconcileWeeklySnapshotsDomain(
  uid: string,
  loadLocal: () => WeeklySnapshot[] | null,
  fetchCloud: (uid: string) => Promise<WeeklySnapshot[] | null>,
  saveCloud: (uid: string, snapshots: WeeklySnapshot[]) => Promise<void>,
  isStillActiveUser: () => boolean,
  timeoutMs: number
): Promise<ReconcileDomainResult> {
  // 1. Local read
  const localSnapshots = loadLocal();
  if (localSnapshots === null) {
    console.warn("[Vaelor Reconnect] Local weekly snapshots could not be read. Skipping domain.");
    return {
      domain: "weeklySnapshots",
      status: "skipped",
      uploadedCount: 0,
      deletedCount: 0,
      reason: "local_read_failed",
    };
  }

  // If local is empty, there is nothing to push back
  if (localSnapshots.length === 0) {
    return {
      domain: "weeklySnapshots",
      status: "synced",
      uploadedCount: 0,
      deletedCount: 0,
    };
  }

  // 2. Cloud fetch with timeout
  let cloudSnapshots: WeeklySnapshot[] | null;
  try {
    cloudSnapshots = await withTimeout(fetchCloud(uid), timeoutMs, "fetchUserWeeklySnapshots");
  } catch (err) {
    console.warn("[Vaelor Reconnect] Cloud fetch for weekly snapshots failed or timed out. Skipping domain.", err);
    return {
      domain: "weeklySnapshots",
      status: "skipped",
      uploadedCount: 0,
      deletedCount: 0,
      reason: "cloud_fetch_failed",
    };
  }

  // null return means fetch failed inside firebase helper
  if (cloudSnapshots === null) {
    console.warn("[Vaelor Reconnect] Cloud snapshots returned null (unestablished state). Skipping domain.");
    return {
      domain: "weeklySnapshots",
      status: "skipped",
      uploadedCount: 0,
      deletedCount: 0,
      reason: "cloud_fetch_failed",
    };
  }

  if (!isStillActiveUser()) {
    return {
      domain: "weeklySnapshots",
      status: "skipped",
      uploadedCount: 0,
      deletedCount: 0,
      reason: "active_user_changed",
    };
  }

  const cloudKeys = new Set(cloudSnapshots.map((s) => getWeeklySnapshotUniqueKey(s)));
  const missingInCloud = localSnapshots.filter((s) => !cloudKeys.has(getWeeklySnapshotUniqueKey(s)));

  if (missingInCloud.length === 0) {
    return {
      domain: "weeklySnapshots",
      status: "synced",
      uploadedCount: 0,
      deletedCount: 0,
    };
  }

  try {
    await saveCloud(uid, missingInCloud);
    return {
      domain: "weeklySnapshots",
      status: "synced",
      uploadedCount: missingInCloud.length,
      deletedCount: 0,
    };
  } catch (err) {
    console.warn("[Vaelor Reconnect] Failed to backfill missing weekly snapshots to cloud:", err);
    return {
      domain: "weeklySnapshots",
      status: "partial_failure",
      uploadedCount: 0,
      deletedCount: 0,
      reason: "save_failed",
    };
  }
}

/**
 * Primary push-only reconciliation runner for network reconnect ('online') and
 * app foreground resume ('appStateChange').
 *
 * Covers all five user-data domains:
 * 1. foodLogs
 * 2. sleepLogs
 * 3. weightLogs
 * 4. workoutLogs
 * 5. weeklySnapshots
 */
export async function executeReconnectSync(
  uid: string,
  deps: ReconcileSyncDependencies = {}
): Promise<ReconcileSyncResult> {
  if (!CLOUD_SYNC_ENABLED) {
    return { completed: false, domains: {}, totalOps: 0 };
  }

  const isOnline = deps.isOnline ?? (() => (typeof navigator !== "undefined" ? navigator.onLine : true));
  if (!isOnline()) {
    console.log("[Vaelor Reconnect] Device is offline; aborting reconciliation pass.");
    return { completed: false, domains: {}, totalOps: 0 };
  }

  const isStillActiveUser = deps.isStillActiveUser ?? (() => auth.currentUser?.uid === uid);
  if (!isStillActiveUser()) {
    console.log("[Vaelor Reconnect] Active user changed before reconciliation started; aborting.");
    return { completed: false, domains: {}, totalOps: 0 };
  }

  const timeoutMs = deps.timeoutMs ?? 5000;

  // Load deleted log IDs once for all log domains
  const loadDeletedIds = deps.loadDeletedLogIds ?? loadDeletedLogIds;
  const removeDeletedId = deps.removeFromDeletedLogs ?? removeFromDeletedLogs;
  const deletedIds = loadDeletedIds();
  if (deletedIds === null) {
    console.warn(
      "[Vaelor Reconnect] Tombstone payload is unreadable or corrupt. Deletion reconciliation will be skipped across all domains to prevent unsafe deletions."
    );
  }

  // Domain configurations
  const foodConfig: LogDomainConfig<FoodLog> = {
    name: "foodLogs",
    loadLocal: deps.loadFoodLogs ?? loadFoodLogs,
    fetchCloud: deps.fetchUserFoodLogs ?? fetchUserFoodLogs,
    saveCloud: deps.saveUserFoodLog ?? saveUserFoodLog,
    deleteCloud: deps.deleteUserFoodLog ?? deleteUserFoodLog,
  };

  const sleepConfig: LogDomainConfig<SleepLog> = {
    name: "sleepLogs",
    loadLocal: deps.loadSleepLogs ?? loadSleepLogs,
    fetchCloud: deps.fetchUserSleepLogs ?? fetchUserSleepLogs,
    saveCloud: deps.saveUserSleepLog ?? saveUserSleepLog,
    deleteCloud: deps.deleteUserSleepLog ?? deleteUserSleepLog,
  };

  const weightConfig: LogDomainConfig<WeightLog> = {
    name: "weightLogs",
    loadLocal: deps.loadWeightLogs ?? loadWeightLogs,
    fetchCloud: deps.fetchUserWeightLogs ?? fetchUserWeightLogs,
    saveCloud: deps.saveUserWeightLog ?? saveUserWeightLog,
    deleteCloud: deps.deleteUserWeightLog ?? deleteUserWeightLog,
  };

  const workoutConfig: LogDomainConfig<WorkoutLog> = {
    name: "workoutLogs",
    loadLocal: deps.loadWorkoutLogs ?? loadWorkoutLogs,
    fetchCloud: deps.fetchUserWorkoutLogs ?? fetchUserWorkoutLogs,
    saveCloud: deps.saveUserWorkoutLog ?? saveUserWorkoutLog,
    deleteCloud: deps.deleteUserWorkoutLog ?? deleteUserWorkoutLog,
  };

  // Run all domain reconciliations in parallel with complete fault isolation
  const [foodRes, sleepRes, weightRes, workoutRes, snapshotsRes] = await Promise.all([
    reconcileLogDomain(uid, foodConfig, deletedIds, isStillActiveUser, timeoutMs, isOnline, removeDeletedId),
    reconcileLogDomain(uid, sleepConfig, deletedIds, isStillActiveUser, timeoutMs, isOnline, removeDeletedId),
    reconcileLogDomain(uid, weightConfig, deletedIds, isStillActiveUser, timeoutMs, isOnline, removeDeletedId),
    reconcileLogDomain(uid, workoutConfig, deletedIds, isStillActiveUser, timeoutMs, isOnline, removeDeletedId),
    reconcileWeeklySnapshotsDomain(
      uid,
      deps.loadWeeklySnapshots ?? loadWeeklySnapshots,
      deps.fetchUserWeeklySnapshots ?? fetchUserWeeklySnapshots,
      deps.saveUserWeeklySnapshots ?? saveUserWeeklySnapshots,
      isStillActiveUser,
      timeoutMs
    ),
  ]);

  const domains: Record<string, ReconcileDomainResult> = {
    foodLogs: foodRes,
    sleepLogs: sleepRes,
    weightLogs: weightRes,
    workoutLogs: workoutRes,
    weeklySnapshots: snapshotsRes,
  };

  let totalOps = 0;
  for (const res of Object.values(domains)) {
    totalOps += res.uploadedCount + res.deletedCount;
  }

  if (totalOps > 0) {
    console.log(
      `[Vaelor Reconnect] Reconciliation completed: ${totalOps} op(s) executed. (Food: +${foodRes.uploadedCount}/-${foodRes.deletedCount}, Sleep: +${sleepRes.uploadedCount}/-${sleepRes.deletedCount}, Weight: +${weightRes.uploadedCount}/-${weightRes.deletedCount}, Workout: +${workoutRes.uploadedCount}/-${workoutRes.deletedCount}, Snapshots: +${snapshotsRes.uploadedCount}).`
    );
  }

  return {
    completed: true,
    domains,
    totalOps,
  };
}
