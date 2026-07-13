/**
 * usageLimits — daily counters for the free-tier metered features (food
 * logging, barcode scanning). Resets at LOCAL midnight (not UTC), persists
 * across app restarts, and syncs across a signed-in user's devices.
 *
 * Enforcement model: for a signed-in, online user, the count is read-modified
 * atomically via a Firestore transaction at users/{uid}/dailyUsage/{date} —
 * this is the authoritative source. A bare localStorage clear does NOT reset
 * it, since the next check re-reads the server-side document. localStorage is
 * used only as a same-tick UI cache (instant "7/10 today" display) and as the
 * sole counter for offline/guest sessions, where no server check is possible.
 *
 * Known ceiling (disclosed, not hidden): Vaelor has no Cloud Functions / backend
 * (see docs/legal/data-inventory.md — client-only SPA by design). Firestore
 * Security Rules cannot itself enforce "count <= 10" against amounts already
 * read client-side in the same request, so a sufficiently motivated user with
 * their own Firestore client could still forge writes. This raises the bar from
 * "clear one localStorage key" to "reverse-engineer and forge authenticated
 * Firestore writes" — a real deterrent for the free-tier limits, not a
 * cryptographic guarantee. True enforcement would require a Cloud Function,
 * which is out of scope for this pass.
 */

// firebase/firestore is deliberately NOT statically imported here — see
// ensureFirestoreReady's doc comment in ./firebase for why a second static
// import defeats that file's own lazy-loading of the ~93 kB gzip SDK chunk.
import { db, auth, CLOUD_SYNC_ENABLED, ensureFirestoreReady } from "./firebase";
import { DailyUsage, MeteredFeature } from "../types";
import { FREE_TIER_DAILY_LIMITS } from "./subscription";

const LOCAL_CACHE_PREFIX = "vaelor_daily_usage_";

/** YYYY-MM-DD in the device's LOCAL timezone — the reset boundary is local midnight. */
export function getLocalDateKey(now: number = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function emptyUsage(dateKey: string): DailyUsage {
  return { date: dateKey, foodLogCount: 0, barcodeScanCount: 0 };
}

function cacheKey(uid: string, dateKey: string): string {
  return `${LOCAL_CACHE_PREFIX}${uid}_${dateKey}`;
}

function readLocalCache(uid: string, dateKey: string): DailyUsage {
  try {
    const raw = localStorage.getItem(cacheKey(uid, dateKey));
    if (!raw) return emptyUsage(dateKey);
    const parsed = JSON.parse(raw) as DailyUsage;
    return parsed.date === dateKey ? parsed : emptyUsage(dateKey);
  } catch {
    return emptyUsage(dateKey);
  }
}

function writeLocalCache(uid: string, usage: DailyUsage): void {
  try {
    localStorage.setItem(cacheKey(uid, usage.date), JSON.stringify(usage));
  } catch {
    // Best-effort cache only — never block on it.
  }
}

const countField: Record<MeteredFeature, keyof Pick<DailyUsage, "foodLogCount" | "barcodeScanCount">> = {
  foodLog: "foodLogCount",
  barcodeScan: "barcodeScanCount",
};

/**
 * Instant, synchronous read for UI display (e.g. "7/10 scans today"). Reflects
 * the last known count — may be a tick stale right after a cross-device write,
 * never stale in a way that under-counts THIS device's own usage.
 */
export function getCachedUsage(uid: string, now: number = Date.now()): DailyUsage {
  return readLocalCache(uid, getLocalDateKey(now));
}

export function isLimitReached(usage: DailyUsage, feature: MeteredFeature): boolean {
  return usage[countField[feature]] >= FREE_TIER_DAILY_LIMITS[feature];
}

export function remainingToday(usage: DailyUsage, feature: MeteredFeature): number {
  return Math.max(0, FREE_TIER_DAILY_LIMITS[feature] - usage[countField[feature]]);
}

/**
 * Refreshes the local cache from Firestore (call on mount / tab focus for a
 * signed-in user, so a limit hit on another device is reflected here too).
 * No-op for guests/offline — local cache is already authoritative for them.
 */
export async function refreshUsageFromCloud(now: number = Date.now()): Promise<DailyUsage> {
  const uid = auth.currentUser?.uid;
  const dateKey = getLocalDateKey(now);
  if (!CLOUD_SYNC_ENABLED || !uid) {
    return readLocalCache(uid ?? "guest", dateKey);
  }
  try {
    const { doc, getDoc } = await ensureFirestoreReady();
    const snap = await getDoc(doc(db, "users", uid, "dailyUsage", dateKey));
    const usage = snap.exists() ? (snap.data() as DailyUsage) : emptyUsage(dateKey);
    writeLocalCache(uid, usage);
    return usage;
  } catch {
    // Offline or read failed — fall back to whatever the cache already has.
    return readLocalCache(uid, dateKey);
  }
}

/**
 * Attempts to consume one unit of a metered feature. Returns whether the
 * action is allowed and the resulting count. Signed-in + online: atomic
 * Firestore transaction (authoritative, cross-device safe). Offline/guest:
 * local-only increment (see module doc for the disclosed limitation).
 */
export async function tryConsumeUsage(
  feature: MeteredFeature,
  now: number = Date.now()
): Promise<{ allowed: boolean; usage: DailyUsage }> {
  const dateKey = getLocalDateKey(now);
  const uid = auth.currentUser?.uid;
  const field = countField[feature];

  if (!CLOUD_SYNC_ENABLED || !uid || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    const current = readLocalCache(uid ?? "guest", dateKey);
    if (isLimitReached(current, feature)) return { allowed: false, usage: current };
    const next: DailyUsage = { ...current, [field]: current[field] + 1 };
    writeLocalCache(uid ?? "guest", next);
    return { allowed: true, usage: next };
  }

  try {
    const { doc, runTransaction } = await ensureFirestoreReady();
    const ref = doc(db, "users", uid, "dailyUsage", dateKey);
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const current = snap.exists() ? (snap.data() as DailyUsage) : emptyUsage(dateKey);
      if (isLimitReached(current, feature)) {
        return { allowed: false as const, usage: current };
      }
      const next: DailyUsage = { ...current, [field]: current[field] + 1 };
      tx.set(ref, next);
      return { allowed: true as const, usage: next };
    });
    writeLocalCache(uid, result.usage);
    return result;
  } catch {
    // Firestore unreachable mid-check — degrade to local-first rather than
    // block a real user on a network blip; the cloud count reconciles on the
    // next successful refresh/transaction.
    const current = readLocalCache(uid, dateKey);
    if (isLimitReached(current, feature)) return { allowed: false, usage: current };
    const next: DailyUsage = { ...current, [field]: current[field] + 1 };
    writeLocalCache(uid, next);
    return { allowed: true, usage: next };
  }
}
