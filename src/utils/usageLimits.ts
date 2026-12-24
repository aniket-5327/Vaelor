/**
 * usageLimits — daily counters for the free-tier metered features (food
 * logging, barcode scanning). Resets at local midnight (not UTC), persists
 * across app restarts, and syncs across a signed-in user's devices.
 *
 * "Local" for a signed-in account means the account's `referenceTimeZone`
 * (captured once at login, see firebase.ts's syncUserOnLogin, cached locally
 * by App.tsx) — NOT each device's own ambient timezone. Two devices computing
 * "today" independently would otherwise land on two different dateKey
 * documents for what the user considers the same day, doubling the
 * enforceable cap for the days spanning the mismatch. Guest/offline sessions
 * have no account to anchor to, so they fall back to device-local time.
 *
 * Enforcement model: for a signed-in, online user, the count is read-modified
 * atomically via a Firestore transaction at users/{uid}/dailyUsage/{date} —
 * this is the authoritative source. A bare localStorage clear does NOT reset
 * it, since the next check re-reads the server-side document. localStorage is
 * used only as a same-tick UI cache (instant "7/10 today" display) and as the
 * sole counter for offline/guest sessions, where no server check is possible.
 *
 * Known ceiling (disclosed, not hidden): Vaelor has no Cloud Functions / backend
 * (see docs/legal/data-inventory.md — client-only SPA by design), so nothing can
 * arbitrate a forged client. What firestore.rules CAN do, and now does for
 * users/{uid}/dailyUsage/{date}, is constrain the stored document itself:
 *   - counts are pinned monotonic and may rise by at most 1 per write, so an
 *     existing day's tally can never be rewritten downwards or jumped;
 *   - counts are hard-capped at the free-tier limits, so the cloud counter cannot
 *     be pushed past them (these caps are duplicated into the rules file and must
 *     be kept in sync with FREE_TIER_DAILY_LIMITS in subscription.ts);
 *   - {date} must be within a couple of days of `request.time`, Firestore's own
 *     clock, which closes the "roll the device clock forward for a fresh bucket"
 *     bypass for the CLOUD counter.
 * What remains open: a user can still delete their dailyUsage docs (that path has
 * to stay open — account deletion and "erase my data" both need it, and both cost
 * the user all of their logs), and the offline/guest path is local-only by
 * necessity. This is a real deterrent for free-tier limits, not a cryptographic
 * guarantee; true enforcement needs a server.
 */

// firebase/firestore is deliberately NOT statically imported here — see
// ensureFirestoreReady's doc comment in ./firebase for why a second static
// import defeats that file's own lazy-loading of the ~93 kB gzip SDK chunk.
import { db, auth, CLOUD_SYNC_ENABLED, ensureFirestoreReady } from "./firebase";
import { DailyUsage, MeteredFeature } from "../types";
import { FREE_TIER_DAILY_LIMITS, TEMPORARY_ALL_ACCESS_OVERRIDE } from "./subscription";
import { LOCAL_STORAGE_KEYS, safeSetItem } from "./storageSync";

const LOCAL_CACHE_PREFIX = "vaelor_daily_usage_";

/**
 * YYYY-MM-DD marking the reset boundary. When `timeZone` is given (an IANA
 * name, e.g. "Asia/Kolkata"), the date is computed IN that zone via
 * Intl.DateTimeFormat — correct across DST, unlike a manual UTC-offset shift.
 * Without it, falls back to the device's own ambient local time (the only
 * option for guests/offline sessions, where there's no account to anchor to).
 */
export function getLocalDateKey(now: number = Date.now(), timeZone?: string): string {
  if (timeZone) {
    try {
      // en-CA formats as YYYY-MM-DD directly — no manual field reassembly needed.
      return new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date(now));
    } catch {
      // Unrecognized/invalid zone string — fall through to device-local below
      // rather than throwing out of a usage-limit check.
    }
  }
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * The account's reference timezone, cached locally at login (see App.tsx's
 * post-syncUserOnLogin block) from the user's Firestore doc. Using this
 * instead of the device's own ambient timezone is what makes two devices on
 * the same signed-in account agree on "today" — a guest/offline session has
 * no account to anchor to, so this is undefined there and callers fall back
 * to device-local time, exactly as before.
 */
function getReferenceTimeZone(): string | undefined {
  try {
    return localStorage.getItem(LOCAL_STORAGE_KEYS.USAGE_REFERENCE_TIMEZONE) || undefined;
  } catch {
    return undefined;
  }
}

// ── Device-clock guard ───────────────────────────────────────────────────────
// getLocalDateKey is anchored to the account's timezone but still derives "now"
// from Date.now() — the DEVICE clock. Rolling the clock backwards to a date the
// user has already moved past lands them on a different (often empty) dateKey
// document and hands them a fresh cap.
//
// Two layers now stand against that, and NEITHER is a complete fix — a real one
// needs a trusted server clock, which a backend-less SPA does not have:
//
//  1. SERVER-SIDE (the load-bearing one, firestore.rules): writes to
//     users/{uid}/dailyUsage/{date} are rejected unless {date} is within a couple
//     of days of `request.time`, which is Firestore's OWN clock and cannot be
//     spoofed from the device. Counters are also pinned monotonic there, so an
//     existing day's count can never be rewritten downwards.
//  2. CLIENT-SIDE (this file, defence in depth): the highest dateKey ever seen is
//     persisted, and a backwards jump is refused — the app keeps using the later
//     key. Deliberately bounded to CLOCK_GUARD_MAX_PIN_DAYS so that a device
//     whose clock was briefly set years ahead cannot pin the user to a bucket
//     that real time never reaches (which would freeze their cap at 10/10
//     forever — a worse bug than the bypass it defends against). Beyond that
//     bound the guard defers to the computed key and layer 1 takes over.
const CLOCK_GUARD_KEY_PREFIX = "vaelor_daily_usage_guard_";
const CLOCK_GUARD_MAX_PIN_DAYS = 2;

/** Whole days from dateKey `from` to `to`. Pure string math — never reads the clock. */
function dateKeyDeltaDays(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Applies the clock guard to a freshly computed dateKey and records the result.
 * YYYY-MM-DD sorts lexicographically, so a plain string compare is a valid
 * chronological compare here.
 */
function guardDateKey(uid: string, computed: string): string {
  const storageKey = `${CLOCK_GUARD_KEY_PREFIX}${uid}`;
  let seen: string | null;
  try {
    seen = localStorage.getItem(storageKey);
  } catch {
    return computed; // Storage unavailable — nothing to guard with.
  }

  let effective = computed;
  if (seen && DATE_KEY_PATTERN.test(seen) && seen > computed) {
    // Clock moved backwards. Refuse to reopen an earlier bucket, unless the
    // stored key is so far ahead that honouring it would strand the user.
    effective = dateKeyDeltaDays(computed, seen) <= CLOCK_GUARD_MAX_PIN_DAYS ? seen : computed;
  }

  if (seen !== effective) {
    try {
      safeSetItem(storageKey, effective);
    } catch {
      // Best-effort only — never block a usage check on the guard.
    }
  }
  return effective;
}

/** The dateKey every counter read/write in this module must use. */
function currentDateKey(uid: string, now: number): string {
  return guardDateKey(uid, getLocalDateKey(now, getReferenceTimeZone()));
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
    safeSetItem(cacheKey(uid, usage.date), JSON.stringify(usage));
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
  return readLocalCache(uid, currentDateKey(uid, now));
}

export function isLimitReached(usage: DailyUsage, feature: MeteredFeature): boolean {
  // TODO / FUTURE-MONETIZATION: Usage limits disabled temporarily for open access.
  if (TEMPORARY_ALL_ACCESS_OVERRIDE) return false;
  return usage[countField[feature]] >= FREE_TIER_DAILY_LIMITS[feature];
}

export function remainingToday(usage: DailyUsage, feature: MeteredFeature): number {
  // TODO / FUTURE-MONETIZATION: Unlimited usage during temporary open-access override.
  if (TEMPORARY_ALL_ACCESS_OVERRIDE) return Infinity;
  return Math.max(0, FREE_TIER_DAILY_LIMITS[feature] - usage[countField[feature]]);
}

/**
 * @public
 * Refreshes the local cache from Firestore (call on mount / tab focus for a
 * signed-in user, so a limit hit on another device is reflected here too).
 * No-op for guests/offline — local cache is already authoritative for them.
 */
export async function refreshUsageFromCloud(now: number = Date.now()): Promise<DailyUsage> {
  const uid = auth.currentUser?.uid;
  const dateKey = currentDateKey(uid ?? "guest", now);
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
 * Serialises every tryConsumeUsage call in this tab. Both local paths below are
 * read-modify-write against localStorage with an `await` sitting between the read
 * and the write (the Firestore attempt), so two overlapping calls could each read
 * "9 used", each decide they were under the cap, and each write 10 — letting a
 * capped user through twice. Chaining them means the second call always observes
 * the first call's committed value.
 *
 * The lock is per-tab; two browser tabs still race on localStorage. That is
 * unchanged from before and only affects the offline/guest path — the signed-in
 * online path is arbitrated by the Firestore transaction, which is atomic across
 * tabs and devices.
 */
let usageMutex: Promise<unknown> = Promise.resolve();

function withUsageLock<T>(task: () => Promise<T>): Promise<T> {
  // `.then(task, task)` so a rejected predecessor never wedges the queue.
  const run = usageMutex.then(task, task);
  usageMutex = run.catch(() => undefined);
  return run;
}

/**
 * Which counter actually arbitrated a usage decision.
 *
 *  - "cloud" the Firestore transaction ran. Authoritative and atomic across
 *            tabs and devices.
 *  - "local" the decision came from localStorage, which the user can edit.
 *            Expected for guests and offline sessions. ALSO returned when the
 *            Firestore transaction threw — see the catch in consumeUsageOnce.
 *
 * This field exists because those two cases used to be indistinguishable. The
 * degraded path returned a value shaped exactly like an authoritative one, so
 * a caller gating a paid feature could not tell that the limit had just been
 * decided by a counter the user controls. The fallback itself is deliberate —
 * a network blip should not block a paying user — but it should not be
 * invisible.
 */
export type UsageEnforcement = "cloud" | "local";

export interface UsageDecision {
  allowed: boolean;
  usage: DailyUsage;
  enforcement: UsageEnforcement;
}

/**
 * Attempts to consume one unit of a metered feature. Returns whether the
 * action is allowed, the resulting count, and which counter decided it.
 * Signed-in + online: atomic Firestore transaction (authoritative,
 * cross-device safe). Offline/guest: local-only increment (see module doc for
 * the disclosed limitation).
 *
 * Re-entrancy safe: concurrent calls are queued (see withUsageLock).
 */
export function tryConsumeUsage(
  feature: MeteredFeature,
  now: number = Date.now()
): Promise<UsageDecision> {
  return withUsageLock(() => consumeUsageOnce(feature, now));
}

async function consumeUsageOnce(
  feature: MeteredFeature,
  now: number
): Promise<UsageDecision> {
  const uid = auth.currentUser?.uid;
  const dateKey = currentDateKey(uid ?? "guest", now);
  const field = countField[feature];

  if (!CLOUD_SYNC_ENABLED || !uid || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    const current = readLocalCache(uid ?? "guest", dateKey);
    if (isLimitReached(current, feature)) return { allowed: false, usage: current, enforcement: "local" };
    const next: DailyUsage = { ...current, [field]: current[field] + 1 };
    writeLocalCache(uid ?? "guest", next);
    return { allowed: true, usage: next, enforcement: "local" };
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
    return { ...result, enforcement: "cloud" };
  } catch (e) {
    // Firestore unreachable mid-check — degrade to local-first rather than
    // block a real user on a network blip; the cloud count reconciles on the
    // next successful refresh/transaction. That policy is deliberate and
    // unchanged.
    //
    // What IS new: this returns enforcement: "local", so the caller can tell
    // the decision came from a counter the user can edit rather than from the
    // Firestore transaction. Previously the two were byte-identical, which
    // meant a paid gate could silently stop being enforced with nothing
    // anywhere recording that it had happened.
    console.warn(
      `[Vaelor Usage] Cloud usage check failed for "${feature}" — falling back to the local counter, which the user can edit. Limit is not authoritatively enforced for this call.`,
      e
    );
    const current = readLocalCache(uid, dateKey);
    if (isLimitReached(current, feature)) return { allowed: false, usage: current, enforcement: "local" };
    const next: DailyUsage = { ...current, [field]: current[field] + 1 };
    writeLocalCache(uid, next);
    return { allowed: true, usage: next, enforcement: "local" };
  }
}
