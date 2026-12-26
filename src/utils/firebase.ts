import { initializeApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut,
  deleteUser,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  setPersistence,
  inMemoryPersistence,
  browserLocalPersistence,
  User as FirebaseUser,
  Auth
} from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import { FirebaseAuthentication } from "@capacitor-firebase/authentication";
// Firestore is dynamic-imported (see ensureFirestoreReady below), not statically
// imported here — it's ~60 kB gzip and only actually needed once a user signs in
// or interacts with the barcode cache, not to decide the initial Welcome/Dashboard
// route. A static import would keep it on Vite's modulepreload critical path
// regardless of manualChunks grouping. Types are erased at compile time, so a
// type-only import costs nothing at runtime.
import type { Firestore } from "firebase/firestore";
import firebaseConfigImport from "../../firebase-applet-config.json";
import { OnboardingAnswers, OnboardingAnalysis, FoodLog, SleepLog, WeightLog, WorkoutLog, WeeklySnapshot, SubscriptionTier, EntitlementSource, SubscriptionState, HealthDataConsentRecord } from "../types";
import { DEFAULT_TIER } from "./subscription";
import { cleanWeeklySnapshots, VAELOR_ID_KEY_PREFIX } from "./storageSync";
import { MealTemplate } from "./templates";
import { isHealthConsentActive, loadHealthDataConsent, hasValidConsentRecordFormat } from "./consent";
import { WorkoutTemplate } from "./workoutTemplates";

export const TEMPLATE_SYNC_VERSION = 1;
export const WORKOUT_TEMPLATE_SYNC_VERSION = 1;
export const WEEKLY_SNAPSHOT_SYNC_VERSION = 1;

// Detect if there are user-configured Vite environment variables to override the placeholder config
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfigImport.apiKey || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigImport.authDomain || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfigImport.projectId || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigImport.storageBucket || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigImport.messagingSenderId || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfigImport.appId || ""
};

export const isFirebaseSetupPlaceholder = (
  !firebaseConfig.apiKey || 
  firebaseConfig.apiKey.includes("Placeholder") || 
  firebaseConfig.apiKey.includes("Fake") ||
  firebaseConfig.apiKey.trim() === ""
);

export const CLOUD_SYNC_ENABLED = !isFirebaseSetupPlaceholder;

// Initialize Firebase with persistence settings conditionally
let app: FirebaseApp | null = null;
export let db: Firestore = null as unknown as Firestore;
export let auth: Auth = { currentUser: null } as unknown as Auth;
export let googleProvider: GoogleAuthProvider | null = null;

if (CLOUD_SYNC_ENABLED) {
  try {
    app = initializeApp(firebaseConfig);

    auth = getAuth(app);

    // Explicitly enforce local persistence to prevent auth drops in sandboxed iframe scenarios
    setPersistence(auth, browserLocalPersistence).catch(() => {
      setPersistence(auth, inMemoryPersistence);
    });

    googleProvider = new GoogleAuthProvider();
  } catch (error) {
    console.error("Firebase fail-safe initialization aborted:", error);
  }
}

// ─── Lazy Firestore ──────────────────────────────────────────────────────────
// `db` and every Firestore SDK function below are populated once, on first use,
// by ensureFirestoreReady(). Every exported function in this file that touches
// Firestore awaits it before its first `db`/`doc`/`setDoc`/etc. reference — after
// that resolves, the rest of each function body is unchanged from a synchronous
// import (doc/setDoc/etc. are just module-scoped bindings, populated instead of
// imported). Kicked off fire-and-forget immediately below (not gated behind a
// user action) so it's typically already resolved by the time a user does
// anything that needs it (sign-in, first log, etc.) — this changes WHEN the ~60
// kB gzip chunk downloads (parallel with startup, not blocking it), not whether
// it's ready when actually needed.
let getFirestore!: typeof import("firebase/firestore").getFirestore;
let doc!: typeof import("firebase/firestore").doc;
let getDoc!: typeof import("firebase/firestore").getDoc;
let getDocFromServer!: typeof import("firebase/firestore").getDocFromServer;
let setDoc!: typeof import("firebase/firestore").setDoc;
let addDoc!: typeof import("firebase/firestore").addDoc;
let collection!: typeof import("firebase/firestore").collection;
let query!: typeof import("firebase/firestore").query;
let where!: typeof import("firebase/firestore").where;
let getDocs!: typeof import("firebase/firestore").getDocs;
let deleteDoc!: typeof import("firebase/firestore").deleteDoc;
let serverTimestamp!: typeof import("firebase/firestore").serverTimestamp;
let increment!: typeof import("firebase/firestore").increment;

let firestoreReadyPromise: Promise<typeof import("firebase/firestore")> | null = null;
/**
 * Resolves once firebase/firestore is loaded, populating this file's internal
 * doc/setDoc/etc. bindings AND returning the full loaded module namespace — so
 * a consumer that needs a Firestore function this file doesn't otherwise use
 * internally (e.g. usageLimits.ts's runTransaction) can destructure it directly
 * from the resolved value instead of firebase.ts re-exporting every SDK export.
 * Exported so other files never carry their own separate static
 * `import ... from "firebase/firestore"` (which would defeat this file's own
 * deferral — confirmed empirically: usageLimits.ts had exactly that, and it
 * alone was enough to keep the firestore chunk on the critical path even with
 * this file's own import fully lazy).
 */
export function ensureFirestoreReady(): Promise<typeof import("firebase/firestore")> {
  if (!firestoreReadyPromise) {
    firestoreReadyPromise = import("firebase/firestore").then((fs) => {
      getFirestore = fs.getFirestore;
      doc = fs.doc;
      getDoc = fs.getDoc;
      getDocFromServer = fs.getDocFromServer;
      setDoc = fs.setDoc;
      addDoc = fs.addDoc;
      collection = fs.collection;
      query = fs.query;
      where = fs.where;
      getDocs = fs.getDocs;
      deleteDoc = fs.deleteDoc;
      serverTimestamp = fs.serverTimestamp;
      increment = fs.increment;
      // Always use standard getFirestore without persistent local cache to
      // prevent cross-tab or indexedDB lock stagnation hangs.
      if (app && (db as unknown) === null) {
        db = getFirestore(app);
      }
      return fs;
    }).catch((err) => {
      // Reset so a LATER call retries the chunk load instead of caching the
      // rejection for the whole session. The static import this replaced was
      // always present once the app loaded, so it had no "failed to load"
      // state; without this reset, a user who happened to be briefly offline
      // (or hit a stale chunk hash mid-deploy) the first time Firestore was
      // needed would get NO cloud sync until a full reload, even after the
      // network recovered. Callers still receive this rejection and degrade via
      // their own try/catch — the reset only affects the next call.
      firestoreReadyPromise = null;
      throw err;
    });
  }
  return firestoreReadyPromise;
}

// Deliberately NOT kicked off here at module load: Vite's build-time
// modulepreload injection follows dynamic import() calls that are reachable
// from the entry's synchronous top-level execution, same as a static import —
// an unconditional call here would put firebase/firestore right back on the
// critical path (confirmed empirically: it did, until this was removed).
// ensureFirestoreReady() is instead triggered lazily by each function above,
// on first real need (typically within the onAuthStateChanged callback in
// App.tsx, shortly after auth resolves — not gated behind a user click, just
// not traceable as "load this synchronously at startup" by the bundler).

// --- Firestore Error Handling Interface as per Skill document ---
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMsg = error instanceof Error ? error.message : String(error);
  const isOffline = !navigator.onLine || 
                    errMsg.toLowerCase().includes("offline") || 
                    errMsg.toLowerCase().includes("unreachable") || 
                    errMsg.toLowerCase().includes("network") || 
                    errMsg.toLowerCase().includes("unavailable");

  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: import.meta.env.DEV ? auth.currentUser?.uid : (auth.currentUser ? "[REDACTED]" : undefined),
      email: import.meta.env.DEV ? auth.currentUser?.email : (auth.currentUser?.email ? "[REDACTED]" : undefined),
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: import.meta.env.DEV ? provider.email : (provider.email ? "[REDACTED]" : null),
      })) || []
    },
    operationType,
    path
  };

  if (isOffline) {
    console.warn(`[Vaelor Offline Safeguard] Firestore client offline during '${operationType}' operation at path '${path}'. Dynamic cache and queues remain active.`);
    return;
  }

  console.error("Firestore Error Managed: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- High-Level Database Integrations ---

export interface VaelorUserDoc {
  uid: string;
  name: string;
  email: string;
  createdAt: string;
  profileCompleted: boolean;
  onboardingAnswers?: OnboardingAnswers | null;
  onboardingAnalysis?: OnboardingAnalysis | null;
  // --- Vaelor Plus entitlement (see subscription.ts for the resolver) ---
  subscriptionTier?: SubscriptionTier;
  trialStartedAt?: string | null;
  trialEndsAt?: string | null;
  entitlementSource?: EntitlementSource;
  hasUsedTrial?: boolean;
  hasSeenTrialExpiry?: boolean;
  /** Explicit health data processing consent record (DPDP Act 2023 / Task 30) */
  healthDataConsent?: HealthDataConsentRecord | null;
  /**
   * TRANSIENT — set in memory by syncUserOnLogin, NEVER written to Firestore
   * (it is always assigned after any setDoc call, never before).
   *
   * True only when this profile reflects an answer we actually got FROM THE
   * SERVER. False when it came from Firestore's local cache, from an offline
   * fallback, or from an error path.
   *
   * Why this exists: getDoc() with the default source falls back to the local
   * cache when the backend can't be reached, and because this app deliberately
   * runs WITHOUT persistent local cache, that fallback returns a snapshot whose
   * exists() is FALSE — indistinguishable, without this flag, from "this account
   * genuinely has no profile". At cold boot on Android the WebView's network
   * stack and the refreshed auth token are frequently not ready yet, so this is
   * the COMMON case, not a rare one. Callers must never take a destructive
   * action (wiping a local profile, overwriting a cloud one, demoting a tier)
   * on a read where this is false.
   */
  __profileReadAuthoritative?: boolean;
  // Free-tier daily usage caps (usageLimits.ts) reset at LOCAL midnight, but
  // "local" was previously whichever device happened to be asking — two
  // devices in different timezones got two different dateKey documents for
  // what the user considers the same day, effectively doubling the enforceable
  // cap. Captured once per account (first login after this field existed) so
  // every device's cap-check anchors to the SAME timezone instead of its own.
  referenceTimeZone?: string;
  /** Permanent, unique 8-digit numeric Vaelor ID (range: 10000000..99999999) */
  vaelorId?: number;
}

// ─── VAELOR ID UTILITIES ───────────────────────────────────────────────────

export function getVaelorIdCacheKey(uid: string): string {
  return `${VAELOR_ID_KEY_PREFIX}${uid}`;
}

export function cacheVaelorId(uid: string, vaelorId: number): void {
  try {
    localStorage.setItem(getVaelorIdCacheKey(uid), vaelorId.toString());
  } catch (e) {
    console.warn("[Vaelor ID] Local storage caching failed:", e);
  }
}

export function getCachedVaelorId(uid?: string | null): number | null {
  if (!uid) return null;
  try {
    const stored = localStorage.getItem(getVaelorIdCacheKey(uid));
    if (stored) {
      const parsed = parseInt(stored, 10);
      if (!isNaN(parsed) && parsed >= 10000000 && parsed <= 99999999) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn("[Vaelor ID] Local storage reading failed:", e);
  }
  return null;
}

/**
 * Generates a cryptographically random 8-digit positive integer in [10000000, 99999999].
 */
export function generateCandidateVaelorId(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return 10000000 + Math.floor((buf[0] / 4294967296) * 90000000);
}

/**
 * Reserves an 8-digit Vaelor ID in top-level vaelorIds/{idString} collection.
 * Retries up to 5 times on collision.
 */
export async function reserveVaelorId(uid: string): Promise<number> {
  const MAX_ATTEMPTS = 5;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const candidate = generateCandidateVaelorId();
    const candidateStr = candidate.toString();
    const reservationRef = doc(db, "vaelorIds", candidateStr);
    try {
      await setDoc(reservationRef, {
        uid,
        createdAt: new Date().toISOString()
      });
      return candidate;
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === "permission-denied" || code === "already-exists") {
        console.warn(`[Vaelor ID] Collision on candidate ${candidateStr}, retrying (attempt ${attempt + 1}/${MAX_ATTEMPTS})...`);
        continue;
      }
      throw err;
    }
  }
  throw new Error(`Failed to reserve a unique Vaelor ID after ${MAX_ATTEMPTS} attempts due to collisions.`);
}

/**
 * Fetches user's Vaelor ID from users/{uid} or local cache.
 */
export async function fetchVaelorId(uid: string): Promise<number | null> {
  const cached = getCachedVaelorId(uid);
  if (cached) return cached;
  if (!CLOUD_SYNC_ENABLED) return null;
  try {
    await ensureFirestoreReady();
    const snap = await getDoc(doc(db, "users", uid));
    if (snap.exists()) {
      const data = snap.data() as VaelorUserDoc;
      if (data.vaelorId) {
        cacheVaelorId(uid, data.vaelorId);
        return data.vaelorId;
      }
    }
  } catch (e) {
    console.warn("[Vaelor ID] fetchVaelorId failed:", e);
  }
  return null;
}

/**
 * Handle user check and creation inside Firestore upon first Google Sign-In.
 */
export async function syncUserOnLogin(
  firebaseUser: FirebaseUser, 
  onboardingAnswersBackup: OnboardingAnswers | null,
  onboardingAnalysisBackup?: OnboardingAnalysis | null
): Promise<VaelorUserDoc> {
  if (!CLOUD_SYNC_ENABLED) {
    return {
      uid: "guest",
      name: "Elite Athlete",
      email: "guest@vaelor.local",
      createdAt: new Date().toISOString(),
      profileCompleted: onboardingAnswersBackup !== null,
      onboardingAnswers: onboardingAnswersBackup,
      onboardingAnalysis: onboardingAnalysisBackup || null,
      subscriptionTier: DEFAULT_TIER
    };
  }

  await ensureFirestoreReady();
  const userRef = doc(db, "users", firebaseUser.uid);
  const pathForError = `users/${firebaseUser.uid}`;

  try {
    let s = await getDoc(userRef);
    // See VaelorUserDoc.__profileReadAuthoritative. A cache-sourced snapshot
    // proves nothing about what the server holds — and with no persistent cache
    // configured, a cache-sourced read of a never-loaded doc always reports
    // exists() === false.
    let fromCache = s.metadata.fromCache;

    // ESCALATE. Suppressing the destructive consequences of a cache-only read is
    // necessary but not sufficient: the profile still has to actually LOAD, or a
    // returning user is left staring at the Welcome screen with no way back into
    // their account except signing out and in again (the exact reported symptom).
    // getDocFromServer bypasses the cache entirely and is the only way to get a
    // definitive answer. It REJECTS rather than silently degrading when the
    // backend is unreachable, which is precisely the behaviour wanted here —
    // that lands in the offline fallback below with the local profile intact.
    if (fromCache) {
      try {
        s = await getDocFromServer(userRef);
        fromCache = s.metadata.fromCache;
      } catch (serverErr) {
        console.warn(
          "[Vaelor Profile Sync] Cached read escalated to a direct server read, which failed " +
          "(genuinely offline / backend unreachable). Falling back to local state.",
          serverErr
        );
      }
    }

    if (s.exists()) {
      const data = s.data() as VaelorUserDoc;
      // Backfill for accounts created before referenceTimeZone existed — best
      // effort, fire-and-forget (never blocks login on it), and only ever sets
      // it once: whichever device happens to log in first after this shipped
      // establishes the reference going forward. Return it inline so the
      // caller doesn't need a second round-trip to see the value it just set.
      if (!data.referenceTimeZone) {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        data.referenceTimeZone = tz;
        setDoc(userRef, { referenceTimeZone: tz }, { merge: true }).catch((e) =>
          console.warn("[Vaelor] referenceTimeZone backfill failed (non-fatal):", e)
        );
      }
      if (!data.vaelorId && !fromCache) {
        try {
          const assignedId = await reserveVaelorId(firebaseUser.uid);
          data.vaelorId = assignedId;
          await setDoc(userRef, { vaelorId: assignedId }, { merge: true });
          cacheVaelorId(firebaseUser.uid, assignedId);
        } catch (e) {
          console.warn("[Vaelor] vaelorId backfill failed (non-fatal):", e);
        }
      } else if (data.vaelorId) {
        cacheVaelorId(firebaseUser.uid, data.vaelorId);
      }
      const localConsent = loadHealthDataConsent();
      if (!fromCache && localConsent && hasValidConsentRecordFormat(localConsent)) {
        const localMs = Date.parse(localConsent.timestamp);
        const cloudMs = data.healthDataConsent?.timestamp ? Date.parse(data.healthDataConsent.timestamp) : NaN;
        const shouldSyncLocalConsent =
          !data.healthDataConsent ||
          (Number.isFinite(localMs) && Number.isFinite(cloudMs) && localMs > cloudMs);
        if (shouldSyncLocalConsent) {
          try {
            await setDoc(userRef, { healthDataConsent: localConsent }, { merge: true });
            data.healthDataConsent = localConsent;
          } catch (e) {
            console.warn("[Vaelor] healthDataConsent sync on login failed (non-fatal):", e);
          }
        }
      }
      data.__profileReadAuthoritative = !fromCache;
      return data;
    }

    if (fromCache) {
      // "Doesn't exist" ACCORDING TO AN EMPTY LOCAL CACHE — not according to the
      // server. Creating the doc here would run the setDoc below, which has no
      // { merge: true } and carries onboardingAnswers: null, and would therefore
      // OVERWRITE a real, complete cloud profile with nulls. That is exactly the
      // bug this guard exists to prevent: on Android cold boot this path is hit
      // routinely (network/auth not ready), so the write was a live data-loss
      // risk every single launch, not a rare edge case.
      console.warn(
        "[Vaelor Profile Sync] User doc read was served from cache (server unreachable at this moment) — " +
        "treating as INCONCLUSIVE rather than 'no profile'. Not creating/overwriting the cloud doc."
      );
      const cachedId = getCachedVaelorId(firebaseUser.uid);
      return {
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || "Elite Athlete",
        email: firebaseUser.email || "",
        createdAt: "",
        profileCompleted: onboardingAnswersBackup !== null,
        onboardingAnswers: onboardingAnswersBackup,
        onboardingAnalysis: onboardingAnalysisBackup || null,
        subscriptionTier: DEFAULT_TIER,
        ...(cachedId ? { vaelorId: cachedId } : {}),
        __profileReadAuthoritative: false
      };
    }

    // Authoritative "this account has no doc" — a genuinely new user.
    let assignedVaelorId: number | undefined;
    try {
      assignedVaelorId = await reserveVaelorId(firebaseUser.uid);
    } catch (e) {
      console.warn("[Vaelor] vaelorId reservation failed during new user creation:", e);
    }

    const localConsent = loadHealthDataConsent();
    const hasActiveConsent = isHealthConsentActive();

    const newDoc: VaelorUserDoc = {
      uid: firebaseUser.uid,
      name: firebaseUser.displayName || "Elite Athlete",
      email: firebaseUser.email || "",
      createdAt: new Date().toISOString(),
      profileCompleted: hasActiveConsent && onboardingAnswersBackup !== null,
      ...(hasActiveConsent
        ? {
            onboardingAnswers: onboardingAnswersBackup,
            onboardingAnalysis: onboardingAnalysisBackup || null,
          }
        : {}),
      ...(localConsent ? { healthDataConsent: localConsent } : {}),
      subscriptionTier: DEFAULT_TIER,
      referenceTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      ...(assignedVaelorId ? { vaelorId: assignedVaelorId } : {})
    };
    if (import.meta.env.DEV) {
      console.warn("[Vaelor Write Trace] syncUserOnLogin CREATING users/" + firebaseUser.uid + " (full setDoc, no merge)");
    }
    await setDoc(userRef, newDoc);
    if (assignedVaelorId) {
      cacheVaelorId(firebaseUser.uid, assignedVaelorId);
    }
    // Assigned only AFTER the write so the transient flag is never persisted.
    newDoc.__profileReadAuthoritative = true;
    return newDoc;
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    const isOfflineErr = !navigator.onLine || 
                         errMsg.toLowerCase().includes("offline") || 
                         errMsg.toLowerCase().includes("unreachable") || 
                         errMsg.toLowerCase().includes("network") || 
                         errMsg.toLowerCase().includes("unavailable");

    if (isOfflineErr) {
      console.warn("[Vaelor Offline Safeguard] User login sync encountered offline/network-restricted environment. Generating dynamic fallback utilizing localStorage or inputs.", err);
      
      let answers: OnboardingAnswers | null = onboardingAnswersBackup;
      let analysis: OnboardingAnalysis | null = onboardingAnalysisBackup || null;
      try {
        const storedAnswers = localStorage.getItem("vaelor_onboarding_answers");
        if (storedAnswers) answers = JSON.parse(storedAnswers);
        const storedAnalysis = localStorage.getItem("vaelor_onboarding_analysis");
        if (storedAnalysis) analysis = JSON.parse(storedAnalysis);
      } catch (e) {
        console.warn("Failed to parse local stored variables falling back to parameters.", e);
      }

      return {
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || "Elite Athlete",
        email: firebaseUser.email || "",
        createdAt: new Date().toISOString(),
        profileCompleted: answers !== null,
        onboardingAnswers: answers,
        onboardingAnalysis: analysis,
        subscriptionTier: DEFAULT_TIER,
        // Synthesised locally because the server was unreachable — proves
        // nothing about what the cloud actually holds.
        __profileReadAuthoritative: false
      };
    }

    handleFirestoreError(err, OperationType.WRITE, pathForError);
    
    // Return a domestic fallback instead of crashing React with an unhandled rejection
    let answers: OnboardingAnswers | null = onboardingAnswersBackup;
    let analysis: OnboardingAnalysis | null = onboardingAnalysisBackup || null;
    try {
      const storedAnswers = localStorage.getItem("vaelor_onboarding_answers");
      if (storedAnswers) answers = JSON.parse(storedAnswers);
      const storedAnalysis = localStorage.getItem("vaelor_onboarding_analysis");
      if (storedAnalysis) analysis = JSON.parse(storedAnalysis);
    } catch (e) {
      console.warn("Failed to parse local stored variables falling back to parameters.", e);
    }
    
    return {
      uid: firebaseUser.uid,
      name: firebaseUser.displayName || "Elite Athlete",
      email: firebaseUser.email || "",
      createdAt: new Date().toISOString(),
      profileCompleted: answers !== null,
      onboardingAnswers: answers,
      onboardingAnalysis: analysis,
      subscriptionTier: DEFAULT_TIER,
      // Error path — synthesised from local state, never confirmed by the server.
      __profileReadAuthoritative: false
    };
  }
}

/**
 * Update onboarding answers and analysis inside secure firestore storage
 */
export async function updateOnboardingProfile(
  userId: string, 
  answers: OnboardingAnswers,
  analysis: OnboardingAnalysis
): Promise<void> {
  if (!CLOUD_SYNC_ENABLED || !isHealthConsentActive()) return;

  await ensureFirestoreReady();
  const userRef = doc(db, "users", userId);
  const pathForError = `users/${userId}`;
  try {
    await setDoc(userRef, {
      uid: userId,
      email: auth.currentUser?.email || "",
      profileCompleted: true,
      onboardingAnswers: answers,
      onboardingAnalysis: analysis
    }, { merge: true });
    
    // VERIFICATION: Read back immediately per requirements
    const verificationSnap = await getDoc(userRef);
    if (verificationSnap.exists()) {
      const vData = verificationSnap.data();
      const hasAnswers = !!vData?.onboardingAnswers;
      const hasAnalysis = !!vData?.onboardingAnalysis;
      const isComplete = vData?.profileCompleted === true;
      
      if (import.meta.env.DEV) {
        console.log(`[Vaelor Diagnostic Sync] Onboarding Saved To Firestore: SUCCESS`);
        console.log(`[Vaelor Diagnostic Sync] Firestore Write Path: users/${userId}`);
        console.log(`[Vaelor Diagnostic Sync] Readback fields - profileCompleted: ${isComplete}, hasAnswers: ${hasAnswers}, hasAnalysis: ${hasAnalysis}`);
      }
    } else {
      console.error(`[Vaelor Diagnostic Sync] Onboarding Saved To Firestore: FAILED (Readback missing document)`);
    }
    
  } catch (err) {
    console.error(`[Vaelor Diagnostic Sync] Onboarding Saved To Firestore: FAILED (Write error)`, err);
    handleFirestoreError(err, OperationType.UPDATE, pathForError);
  }
}

export async function saveUserHealthDataConsent(
  userId: string,
  record: HealthDataConsentRecord
): Promise<void> {
  if (!CLOUD_SYNC_ENABLED || !hasValidConsentRecordFormat(record)) return;

  await ensureFirestoreReady();
  const userRef = doc(db, "users", userId);
  const pathForError = `users/${userId}`;
  try {
    // Never create a 1-field stub document on a brand-new account before
    // syncUserOnLogin runs its authoritative full-doc create (which already
    // includes localConsent from localStorage).
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;
    await setDoc(userRef, { healthDataConsent: record }, { merge: true });
  } catch (err) {
    console.error("[Vaelor Consent] Failed to persist healthDataConsent:", err);
    handleFirestoreError(err, OperationType.UPDATE, pathForError);
  }
}

// SUBSCRIPTION / VAELOR PLUS OPERATIONS

/** Normalizes an email to its trialClaims document id. Exported so callers and
 *  firestore.rules-adjacent tooling agree on the exact same key derivation. */
export function trialClaimKey(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Mitigation for trial-farming via Delete Account + re-signup: `hasUsedTrial`
 * on users/{uid} is keyed by Firebase uid, and deleting the account removes
 * that uid entirely, so signing back in with the SAME Google account mints a
 * fresh uid with no trial history. This ledger is keyed by EMAIL instead, in a
 * top-level `trialClaims` collection that firestore.rules makes append-only:
 * a client can create its own claim exactly once; nothing can ever update or
 * delete one (see the rule's own comment for the exact mechanism). Google
 * Sign-In always returns the same canonical email for a given Google account
 * regardless of how the user reached the sign-in screen, so this cannot be
 * defeated by recreating the account — only by signing up with a genuinely
 * different email, which is an inherent limit of a client-only app with no
 * backend, not something a Firestore rule can close.
 *
 * @returns "claimed" (first time — proceed with granting the trial),
 *          "already-used" (a claim already exists — do NOT grant),
 *          "unknown" (couldn't reach Firestore to check — NOT proof of prior
 *          use; callers should fail open here rather than punish a legitimate
 *          new user for a flaky connection, matching this file's existing
 *          posture on ambiguous verification elsewhere).
 */
export async function claimTrialForEmail(email: string, uid: string): Promise<"claimed" | "already-used" | "unknown"> {
  if (!CLOUD_SYNC_ENABLED) return "unknown";
  try {
    await ensureFirestoreReady();
    const key = trialClaimKey(email);
    await setDoc(doc(db, "trialClaims", key), {
      claimedAt: new Date().toISOString(),
      uid,
    });
    return "claimed";
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "permission-denied") {
      // The only way firestore.rules denies this specific write (besides an
      // email/token mismatch, which can't happen since the key is derived from
      // the caller's own authenticated email) is that the document already
      // exists — i.e. a create was reclassified as an update, which the rule
      // blocks unconditionally.
      return "already-used";
    }
    console.error("[Vaelor Plus] Trial claim check failed (not treated as already-used):", err);
    return "unknown";
  }
}

/**
 * Merges a Vaelor Plus subscription-state patch onto users/{uid}. Used for both
 * the app-granted trial (startVaelorPlusTrial) and RevenueCat customer-info
 * updates (mapCustomerInfoToSubscriptionState) — the only two writers of these
 * fields, both funneled through this one function.
 */
export async function updateSubscriptionState(
  userId: string,
  patch: Partial<SubscriptionState>
): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  // An empty patch is not a harmless no-op. setDoc(ref, {}, { merge: true })
  // against a MISSING document CREATES it — an empty stub. A later
  // referenceTimeZone backfill or entitlement merge then lands on that stub,
  // producing exactly the 1-2 field documents observed on-device
  // (keys=["referenceTimeZone"]). Once a stub exists, getDoc().exists() is true,
  // so syncUserOnLogin reports "this account has a profile" that contains
  // nothing — which is how a real account started looking profile-less.
  // Nothing to write means: write nothing.
  if (!patch || Object.keys(patch).length === 0) return;

  await ensureFirestoreReady();
  const path = `users/${userId}`;
  try {
    await setDoc(doc(db, "users", userId), patch, { merge: true });
  } catch (err) {
    console.error("[Vaelor Plus] Failed to write subscription state:", err);
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// FOOD LOG OPERATIONS
export async function fetchUserFoodLogs(userId: string): Promise<FoodLog[]> {
  if (!CLOUD_SYNC_ENABLED) return [];

  await ensureFirestoreReady();
  const path = "foodLogs";
  try {
    const q = query(collection(db, path), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FoodLog));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveUserFoodLog(userId: string, foodLog: FoodLog): Promise<void> {
  if (!CLOUD_SYNC_ENABLED || !isHealthConsentActive()) return;

  await ensureFirestoreReady();
  const path = `foodLogs/${foodLog.id}`;
  try {
    await setDoc(doc(db, "foodLogs", foodLog.id), {
      ...foodLog,
      userId
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserFoodLog(_userId: string, logId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  await ensureFirestoreReady();
  const path = `foodLogs/${logId}`;
  try {
    await deleteDoc(doc(db, "foodLogs", logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// SLEEP LOG OPERATIONS
export async function fetchUserSleepLogs(userId: string): Promise<SleepLog[]> {
  if (!CLOUD_SYNC_ENABLED) return [];

  await ensureFirestoreReady();
  const path = "sleepLogs";
  try {
    const q = query(collection(db, path), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SleepLog));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveUserSleepLog(userId: string, sleepLog: SleepLog): Promise<void> {
  if (!CLOUD_SYNC_ENABLED || !isHealthConsentActive()) return;

  await ensureFirestoreReady();
  const path = `sleepLogs/${sleepLog.id}`;
  try {
    await setDoc(doc(db, "sleepLogs", sleepLog.id), {
      ...sleepLog,
      userId
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserSleepLog(_userId: string, logId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  await ensureFirestoreReady();
  const path = `sleepLogs/${logId}`;
  try {
    await deleteDoc(doc(db, "sleepLogs", logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// WEIGHT LOG OPERATIONS
export async function fetchUserWeightLogs(userId: string): Promise<WeightLog[]> {
  if (!CLOUD_SYNC_ENABLED) return [];

  await ensureFirestoreReady();
  const path = "weightLogs";
  try {
    const q = query(collection(db, path), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as WeightLog));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveUserWeightLog(userId: string, weightLog: WeightLog): Promise<void> {
  if (!CLOUD_SYNC_ENABLED || !isHealthConsentActive()) return;

  await ensureFirestoreReady();
  const path = `weightLogs/${weightLog.id}`;
  try {
    await setDoc(doc(db, "weightLogs", weightLog.id), {
      ...weightLog,
      userId
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserWeightLog(_userId: string, logId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  await ensureFirestoreReady();
  const path = `weightLogs/${logId}`;
  try {
    await deleteDoc(doc(db, "weightLogs", logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// WORKOUT LOG OPERATIONS
export async function fetchUserWorkoutLogs(userId: string): Promise<WorkoutLog[]> {
  if (!CLOUD_SYNC_ENABLED) return [];

  await ensureFirestoreReady();
  const path = "workoutLogs";
  try {
    const q = query(collection(db, path), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as WorkoutLog));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveUserWorkoutLog(userId: string, workoutLog: WorkoutLog): Promise<void> {
  if (!CLOUD_SYNC_ENABLED || !isHealthConsentActive()) return;

  await ensureFirestoreReady();
  const path = `workoutLogs/${workoutLog.id}`;
  try {
    await setDoc(doc(db, "workoutLogs", workoutLog.id), {
      ...workoutLog,
      userId
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserWorkoutLog(_userId: string, logId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  await ensureFirestoreReady();
  const path = `workoutLogs/${logId}`;
  try {
    await deleteDoc(doc(db, "workoutLogs", logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Every top-level collection that stores documents keyed to a `userId`. This is the
 * single source of truth for account-data erasure: when a new user-owned collection
 * is added, append it here and the erase pass covers it automatically.
 *
 * `searchAnalytics` is intentionally absent — it is anonymous (no userId) and so has
 * nothing to erase. `barcodeCache` is shared, non-personal data and must NEVER be
 * purged on erasure.
 */
export const USER_OWNED_LOG_COLLECTIONS = ["foodLogs", "sleepLogs", "weightLogs", "workoutLogs"] as const;

/**
 * Erase a user's tracked content. This is a CONTENT RESET, not account deletion:
 * the account stays active (the in-app modal states this), so the user document is
 * reset to an empty profile rather than deleted, and the email is retained for the
 * still-active login. It removes every user-linked log + the mealTemplates
 * subcollection, leaving no orphaned tracking data. Full account+email deletion is
 * handled out-of-band via the Grievance Officer request flow (see docs/legal).
 */
export async function eraseUserCloudData(userId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  await ensureFirestoreReady();
  // THROWS on failure (was previously swallowed). The caller shows an
  // irreversible "This cannot be undone" confirmation, then wipes local state
  // and navigates away — if the cloud erase silently failed, the user would
  // believe their data was gone while it quietly resurrects on next login.
  // Surfacing the failure lets the caller abort the local wipe and tell the
  // truth. All deletes are idempotent, so a caller retry after a partial run is
  // safe. Deletes run via allSettled so one failure doesn't abort the rest;
  // we then throw if ANY step failed.
  const userRef = doc(db, "users", userId);
  if (import.meta.env.DEV) {
    console.warn("[Vaelor Write Trace] eraseUserCloudData RUNNING for users/" + userId);
  }
  await setDoc(userRef, {
    uid: userId,
    email: auth.currentUser?.email || "",
    profileCompleted: false,
    onboardingAnswers: null,
    onboardingAnalysis: null
  }, { merge: true });

  const deletions: Promise<void>[] = [];
  for (const colName of USER_OWNED_LOG_COLLECTIONS) {
    const q = query(collection(db, colName), where("userId", "==", userId));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      deletions.push(deleteDoc(doc(db, colName, d.id)));
    }
  }

  // Purge the mealTemplates subcollection
  const templatesSnap = await getDocs(collection(db, "users", userId, "mealTemplates"));
  for (const d of templatesSnap.docs) {
    deletions.push(deleteDoc(doc(db, "users", userId, "mealTemplates", d.id)));
  }

  // Purge the workoutTemplates subcollection — same subcollection-needs-its-own-
  // pass requirement as mealTemplates above (previously missed: workoutLogs/
  // workoutTemplates were left behind by both erasure paths until this fix).
  const workoutTemplatesSnap = await getDocs(collection(db, "users", userId, "workoutTemplates"));
  for (const d of workoutTemplatesSnap.docs) {
    deletions.push(deleteDoc(doc(db, "users", userId, "workoutTemplates", d.id)));
  }

  // Purge the dailyUsage subcollection (free-tier usage counters). Like
  // mealTemplates, this is a subcollection of users/{uid} rather than a
  // top-level collection, so USER_OWNED_LOG_COLLECTIONS above doesn't reach it
  // — it needs its own listing pass, same as mealTemplates does.
  const usageSnap = await getDocs(collection(db, "users", userId, "dailyUsage"));
  for (const d of usageSnap.docs) {
    deletions.push(deleteDoc(doc(db, "users", userId, "dailyUsage", d.id)));
  }

  // Purge the weeklySnapshots subcollection (Weekly Recovery Reports). Another
  // subcollection USER_OWNED_LOG_COLLECTIONS' top-level sweep doesn't reach —
  // and this one is derived FROM the logs being erased above, so leaving it
  // behind would rebuild a full history of "erased" tracking data on screen.
  const snapshotsSnap = await getDocs(collection(db, "users", userId, "weeklySnapshots"));
  for (const d of snapshotsSnap.docs) {
    deletions.push(deleteDoc(doc(db, "users", userId, "weeklySnapshots", d.id)));
  }

  const results = await Promise.allSettled(deletions);
  const failed = results.filter((r) => r.status === "rejected");
  if (failed.length > 0) {
    if (import.meta.env.DEV) {
      console.error(`[Vaelor Cloud Purge] ${failed.length}/${deletions.length} erase delete(s) failed for user ${userId}.`);
    } else {
      console.error(`[Vaelor Cloud Purge] ${failed.length}/${deletions.length} erase delete(s) failed.`);
    }
    throw new Error(`erase-incomplete: ${failed.length} document(s) could not be deleted`);
  }

  if (import.meta.env.DEV) {
    console.log(`[Vaelor Cloud Purge] Successfully erased all Firestore data for user ${userId}`);
  }
}

// ─── ACCOUNT DELETION ────────────────────────────────────────────────────────
// Distinct from eraseUserCloudData (which resets but KEEPS users/{uid}). These
// functions permanently remove all Firestore data INCLUDING the user document,
// then the Firebase Auth identity. Unlike the erase path, they intentionally
// throw on failure so the caller can abort before removing the Auth user — the
// Auth identity is never deleted while owned data may still remain.

/**
 * Permanently deletes every Firestore document owned by the user, including the
 * users/{uid} document itself. Ordered so the parent user doc is removed LAST,
 * so a mid-run failure leaves it behind as a signal that deletion is incomplete
 * (a retry is safe — all deletes are idempotent). Throws on failure.
 *
 * Must be called while the user is still authenticated: security rules authorize
 * these deletes via request.auth.uid, so this runs BEFORE the Auth user is removed.
 */
export async function deleteUserAccountData(userId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  if (import.meta.env.DEV) {
    console.warn("[Vaelor Write Trace] deleteUserAccountData RUNNING — DELETING users/" + userId);
  }
  await ensureFirestoreReady();

  // 1. Owned log collections (foodLogs, sleepLogs, weightLogs, workoutLogs).
  for (const colName of USER_OWNED_LOG_COLLECTIONS) {
    const snap = await getDocs(query(collection(db, colName), where("userId", "==", userId)));
    for (const d of snap.docs) {
      await deleteDoc(doc(db, colName, d.id));
    }
  }

  // 2. mealTemplates subcollection.
  const templatesSnap = await getDocs(collection(db, "users", userId, "mealTemplates"));
  for (const d of templatesSnap.docs) {
    await deleteDoc(doc(db, "users", userId, "mealTemplates", d.id));
  }

  // 3. workoutTemplates subcollection — same subcollection-needs-its-own-pass
  // requirement as mealTemplates above (previously missed entirely by this
  // function until this fix).
  const workoutTemplatesSnap = await getDocs(collection(db, "users", userId, "workoutTemplates"));
  for (const d of workoutTemplatesSnap.docs) {
    await deleteDoc(doc(db, "users", userId, "workoutTemplates", d.id));
  }

  // 4. dailyUsage subcollection (free-tier usage counters) — another
  // subcollection USER_OWNED_LOG_COLLECTIONS' top-level-collection sweep
  // doesn't reach, same as mealTemplates above.
  const usageSnap = await getDocs(collection(db, "users", userId, "dailyUsage"));
  for (const d of usageSnap.docs) {
    await deleteDoc(doc(db, "users", userId, "dailyUsage", d.id));
  }

  // 5. weeklySnapshots subcollection (Weekly Recovery Reports) — same
  // subcollection-needs-its-own-pass requirement as mealTemplates above.
  const snapshotsSnap = await getDocs(collection(db, "users", userId, "weeklySnapshots"));
  for (const d of snapshotsSnap.docs) {
    await deleteDoc(doc(db, "users", userId, "weeklySnapshots", d.id));
  }

  // 6. Delete vaelorIds reservation document if present.
  // Do NOT swallow real errors: missing/not-found reservations are treated as
  // already deleted, while real failures abort deletion before the Auth user is
  // removed so users/{uid} remains intact for a safe retry.
  const userSnap = await getDoc(doc(db, "users", userId));
  if (userSnap.exists()) {
    const uData = userSnap.data() as VaelorUserDoc;
    if (uData.vaelorId) {
      try {
        await deleteDoc(doc(db, "vaelorIds", uData.vaelorId.toString()));
      } catch (err) {
        const code = (err as { code?: string })?.code;
        if (code === "not-found") {
          console.warn(`[Vaelor Account Deletion] vaelorIds/${uData.vaelorId} already absent.`);
        } else {
          console.error("[Vaelor Account Deletion] Failed to delete vaelorIds reservation:", err);
          throw err;
        }
      }
    }
  }

  try {
    localStorage.removeItem(getVaelorIdCacheKey(userId));
  } catch {
    // Ignore storage errors on deletion
  }

  // 7. The user document itself — removed last.
  await deleteDoc(doc(db, "users", userId));
}

/**
 * Re-authenticates the current user with Google to obtain a fresh session.
 * Required before deleteUser (Firebase demands a recent login for destructive
 * identity ops). Native uses the plugin's Google Sign-In (skipNativeAuth keeps
 * the JS SDK authoritative); web uses a reauth popup. Throws if cancelled.
 */
export async function reauthenticateWithGoogle(): Promise<void> {
  const current = auth.currentUser;
  if (!current) throw new Error("No authenticated user to re-authenticate");

  if (Capacitor.isNativePlatform()) {
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) throw new Error("Re-authentication returned no idToken");
    await reauthenticateWithCredential(current, GoogleAuthProvider.credential(idToken));
  } else {
    if (!googleProvider) throw new Error("Google provider unavailable");
    await reauthenticateWithPopup(current, googleProvider);
  }
}

/**
 * Deletes the current user's Firebase Auth identity. Call ONLY after
 * deleteUserAccountData has succeeded (data-first ordering). Falls back to a
 * re-auth + retry if the session went stale (auth/requires-recent-login).
 */
export async function deleteCurrentAuthUser(): Promise<void> {
  const current = auth.currentUser;
  if (!current) throw new Error("No authenticated user to delete");
  try {
    await deleteUser(current);
  } catch (err) {
    if ((err as { code?: string })?.code === "auth/requires-recent-login") {
      await reauthenticateWithGoogle();
      const refreshed = auth.currentUser;
      // `cause` keeps the original auth/requires-recent-login error attached.
      // Without it the only surviving signal is this generic message, and the
      // reason the delete failed in the first place is lost.
      if (!refreshed) throw new Error("Session lost during re-authentication", { cause: err });
      await deleteUser(refreshed);
    } else {
      throw err;
    }
  }
}

// MEAL TEMPLATE OPERATIONS

/**
 * Fetches the user's meal templates from Firestore.
 *
 * Returns `null` on a read FAILURE (network/permission error, offline) so the
 * caller can distinguish "the fetch failed" from "the user genuinely has no
 * templates" (`[]`). This distinction is critical: treating a failed fetch as an
 * empty result would let a transient error wipe the local template cache and the
 * on-screen list. On success returns the array (possibly empty).
 */
export async function fetchUserTemplates(uid: string): Promise<MealTemplate[] | null> {
  if (!CLOUD_SYNC_ENABLED) return [];

  await ensureFirestoreReady();
  const path = `users/${uid}/mealTemplates`;
  try {
    const snap = await getDocs(collection(db, "users", uid, "mealTemplates"));
    return snap.docs.map((d) => d.data() as MealTemplate);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return null;
  }
}

export async function saveUserTemplate(uid: string, template: MealTemplate): Promise<void> {
  if (!CLOUD_SYNC_ENABLED || !isHealthConsentActive()) return;

  await ensureFirestoreReady();
  const path = `users/${uid}/mealTemplates/${template.id}`;
  try {
    await setDoc(doc(db, "users", uid, "mealTemplates", template.id), {
      ...template,
      syncVersion: TEMPLATE_SYNC_VERSION,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserTemplate(uid: string, templateId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  await ensureFirestoreReady();
  const path = `users/${uid}/mealTemplates/${templateId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "mealTemplates", templateId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Same failed-fetch-vs-empty-result distinction as fetchUserTemplates above.
export async function fetchUserWorkoutTemplates(uid: string): Promise<WorkoutTemplate[] | null> {
  if (!CLOUD_SYNC_ENABLED) return [];

  await ensureFirestoreReady();
  const path = `users/${uid}/workoutTemplates`;
  try {
    const snap = await getDocs(collection(db, "users", uid, "workoutTemplates"));
    return snap.docs.map((d) => d.data() as WorkoutTemplate);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return null;
  }
}

export async function saveUserWorkoutTemplate(uid: string, template: WorkoutTemplate): Promise<void> {
  if (!CLOUD_SYNC_ENABLED || !isHealthConsentActive()) return;

  await ensureFirestoreReady();
  const path = `users/${uid}/workoutTemplates/${template.id}`;
  try {
    await setDoc(doc(db, "users", uid, "workoutTemplates", template.id), {
      ...template,
      syncVersion: WORKOUT_TEMPLATE_SYNC_VERSION,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserWorkoutTemplate(uid: string, templateId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  await ensureFirestoreReady();
  const path = `users/${uid}/workoutTemplates/${templateId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "workoutTemplates", templateId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// WEEKLY SNAPSHOT OPERATIONS
//
// Weekly Recovery Report snapshots are stored in the SUBCOLLECTION
// users/{uid}/weeklySnapshots/{weekId} — not a top-level collection.
//
// Why this differs from foodLogs/sleepLogs/weightLogs/workoutLogs (top-level +
// a `userId` field): each of those log types carries its own globally unique
// `id`, so a flat collection keyed by that id is the natural fit. A
// WeeklySnapshot has NO id field at all — its only key is `weekNumber`, which is
// unique *per user* and starts at 1 for everybody. Storing it top-level would
// mean inventing a synthetic composite doc id, bolting a `userId` field onto a
// type that has none, and paying for a where("userId","==") query on every read.
// The subcollection matches the precedent already set by mealTemplates,
// workoutTemplates and dailyUsage: per-user, bounded document count (one doc per
// completed week), natural key scoped to the user, ownership provable from the
// path alone.
//
// IMPORTANT: subcollections do NOT inherit the /users/{userId} rule — this needs
// its own match block in firestore.rules or every read/write here fails with
// permission-denied.

// Firestore's hard cap is 500 ops per batch; stay clear of it.
const WEEKLY_SNAPSHOT_BATCH_LIMIT = 450;

/**
 * Deterministic doc id for a given week snapshot.
 * - For version 2 (Monday-Sunday calendar weeks): prefixed with `cw-` and keyed
 *   by ISO weekKey (e.g. `cw-2026-W36`). This guarantees version 2 snapshots
 *   never collide with or overwrite legacy snapshots.
 * - For legacy snapshots or numeric weekNumber: `week-0001` (4-wide zero-padded).
 */
export function weeklySnapshotDocId(target: number | WeeklySnapshot): string {
  if (typeof target === "object" && target !== null) {
    if (target.snapshotVersion === 2 && target.weekKey) {
      return `cw-${target.weekKey}`;
    }
    return `week-${String(target.weekNumber).padStart(4, "0")}`;
  }
  return `week-${String(target).padStart(4, "0")}`;
}

// A NaN/undefined weekNumber would otherwise produce a `week-NaN` document and
// silently fork a user's history. The 9999 ceiling is what the 4-wide padding
// above sorts correctly (191 years of weeks).
function isValidWeekNumber(weekNumber: unknown): weekNumber is number {
  return typeof weekNumber === "number" && Number.isInteger(weekNumber) && weekNumber >= 1 && weekNumber <= 9999;
}

function isValidSnapshot(snapshot: unknown): snapshot is WeeklySnapshot {
  if (!snapshot || typeof snapshot !== "object") return false;
  const s = snapshot as Partial<WeeklySnapshot>;
  if (s.snapshotVersion === 2) {
    return (
      typeof s.weekKey === "string" &&
      /^\d{4}-W\d{2}$/.test(s.weekKey) &&
      isValidWeekNumber(s.weekNumber)
    );
  }
  return isValidWeekNumber(s.weekNumber);
}

/**
 * Firestore hard-throws on an explicit `undefined` anywhere in a written
 * document ("Unsupported field value: undefined"), and WeeklySnapshot embeds
 * `recentWeight: WeightLog[]` whose `adherenceDay` is optional. A single such
 * value would reject the whole write — and, in the batch helper below, every
 * other snapshot committed alongside it. A JSON round-trip drops
 * undefined-valued keys and is exact for this payload: WeeklySnapshot is plain
 * JSON data end to end (it is already persisted to localStorage the same way).
 */
function sanitizeSnapshotForFirestore(snapshot: WeeklySnapshot): WeeklySnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as WeeklySnapshot;
}

/**
 * Fetches the user's weekly recovery snapshots from Firestore, sorted oldest
 * week first.
 *
 * Returns `null` on a read FAILURE (network/permission error, offline) so the
 * caller can distinguish "the fetch failed" from "this user has no snapshots
 * yet" (`[]`) — the same distinction fetchUserTemplates makes, and for the same
 * reason: treating a failed fetch as an empty result would let a transient error
 * blank out the user's entire Weekly Report history on screen.
 *
 * Documents are re-validated through the same `cleanWeeklySnapshots` shape guard
 * the localStorage path uses. A cloud document is no more trustworthy than a
 * localStorage string (older schema, partial write, another client's bug), and a
 * malformed one must never reach the report UI.
 */
export async function fetchUserWeeklySnapshots(uid: string): Promise<WeeklySnapshot[] | null> {
  if (!CLOUD_SYNC_ENABLED) return [];

  await ensureFirestoreReady();
  const path = `users/${uid}/weeklySnapshots`;
  try {
    const snap = await getDocs(collection(db, "users", uid, "weeklySnapshots"));
    return cleanWeeklySnapshots(snap.docs.map((d) => d.data())).sort((a, b) => {
      const aTime = a.weekStartTimestamp ?? a.timestamp;
      const bTime = b.weekStartTimestamp ?? b.timestamp;
      if (aTime !== bTime) return aTime - bTime;
      return a.weekNumber - b.weekNumber;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return null;
  }
}

/**
 * Upserts a single weekly snapshot. Safe to call repeatedly for the same week —
 * the doc id is derived from `weekKey` or `weekNumber`, so a re-run overwrites in place.
 */
export async function saveUserWeeklySnapshot(uid: string, snapshot: WeeklySnapshot): Promise<void> {
  if (!CLOUD_SYNC_ENABLED || !isHealthConsentActive()) return;
  if (!isValidSnapshot(snapshot)) return;

  await ensureFirestoreReady();
  const docId = weeklySnapshotDocId(snapshot);
  const path = `users/${uid}/weeklySnapshots/${docId}`;
  try {
    await setDoc(doc(db, "users", uid, "weeklySnapshots", docId), {
      ...sanitizeSnapshotForFirestore(snapshot),
      syncVersion: WEEKLY_SNAPSHOT_SYNC_VERSION,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Upserts many snapshots in as few round trips as possible.
 *
 * Warranted because the generator in App.tsx BACKFILLS: a user who reinstalls,
 * switches device, or simply hasn't opened the app in a month gets every missing
 * week produced in one pass, which would otherwise be N sequential setDoc calls
 * on a mobile connection. Chunked under Firestore's 500-op batch limit.
 *
 * Batches are atomic, so a chunk either fully lands or fully fails; a later retry
 * is a harmless idempotent re-upsert because doc ids derive from `weekKey` or `weekNumber`.
 * Snapshots with an invalid week number/key are skipped rather than failing the batch.
 */
export async function saveUserWeeklySnapshots(uid: string, snapshots: WeeklySnapshot[]): Promise<void> {
  if (!CLOUD_SYNC_ENABLED || !isHealthConsentActive()) return;

  const valid = (snapshots || []).filter((s) => isValidSnapshot(s));
  if (valid.length === 0) return;

  // writeBatch isn't one of this file's module-scoped bindings, so take it from
  // the resolved module namespace (same pattern as usageLimits.ts's runTransaction).
  const { writeBatch } = await ensureFirestoreReady();
  const path = `users/${uid}/weeklySnapshots`;
  try {
    for (let i = 0; i < valid.length; i += WEEKLY_SNAPSHOT_BATCH_LIMIT) {
      const batch = writeBatch(db);
      for (const snapshot of valid.slice(i, i + WEEKLY_SNAPSHOT_BATCH_LIMIT)) {
        batch.set(doc(db, "users", uid, "weeklySnapshots", weeklySnapshotDocId(snapshot)), {
          ...sanitizeSnapshotForFirestore(snapshot),
          syncVersion: WEEKLY_SNAPSHOT_SYNC_VERSION,
        });
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// Google Authentication Actions
/**
 * Restores active native Google Sign-In session on Android launch
 */
export async function restoreNativeAuthSession(): Promise<boolean> {
  if (!Capacitor.isNativePlatform() || !CLOUD_SYNC_ENABLED) return false;

  try {
    if (auth.currentUser) return true;

    const currentUserResult = await FirebaseAuthentication.getCurrentUser();
    if (currentUserResult?.user) {
      const tokenResult = await FirebaseAuthentication.getIdToken();
      if (tokenResult?.token) {
        const credential = GoogleAuthProvider.credential(tokenResult.token);
        await signInWithCredential(auth, credential);
        console.log("[Vaelor Auth] Restored native Android auth session successfully.");
        return true;
      }
    }
  } catch (err) {
    console.warn("[Vaelor Auth] Native session restoration non-fatal error:", err);
  }
  return false;
}

export async function loginWithGoogle(): Promise<boolean> {
  if (!CLOUD_SYNC_ENABLED || !googleProvider) {
    throw new Error("api-key-not-valid: Cloud sync is not configured (missing Firebase credentials).");
  }

  try {
    if (Capacitor.isNativePlatform()) {
      // Native (Android): signInWithPopup cannot complete inside a WebView, so
      // use native Google Sign-In to obtain an idToken, then exchange it for a
      // Firebase credential. With plugins.FirebaseAuthentication.skipNativeAuth
      // = true, the plugin only brokers the Google account selection; the JS SDK
      // performs the actual sign-in, so onAuthStateChanged fires exactly as on web.
      const result = await FirebaseAuthentication.signInWithGoogle();
      const idToken = result.credential?.idToken;
      if (!idToken) {
        throw new Error("Native Google Sign-In returned no idToken");
      }
      const credential = GoogleAuthProvider.credential(idToken);
      const userCred = await signInWithCredential(auth, credential);
      return !!userCred.user;
    } else {
      // Web: unchanged popup flow.
      const userCred = await signInWithPopup(auth, googleProvider);
      return !!userCred.user;
    }
  } catch (err) {
    console.error("Authentication failed: ", err);
    throw err;
  }
}

export async function logoutUser(): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  try {
    // Native (Android): with skipNativeAuth the plugin keeps its OWN cached
    // Google session, independent of the JS SDK. Signing out of only the JS SDK
    // leaves that native session live, so the next "sign in" silently re-uses the
    // previous Google account instead of showing the account picker — a broken
    // "switch account" on a shared device. Clear the native session first, then
    // the JS SDK session. Each is guarded so one failing doesn't skip the other.
    if (Capacitor.isNativePlatform()) {
      try {
        await FirebaseAuthentication.signOut();
      } catch (nativeErr) {
        console.error("Native sign-out failed: ", nativeErr);
      }
    }
    await signOut(auth);
  } catch (err) {
    console.error("Sign-out failed: ", err);
  }
}

// BARCODE CACHE OPERATIONS (shared, cross-user)

// Bumped 1 -> 2 on 2026-08-05 (see offParser.ts / 5d9c052). Every entry cached
// under schema 1 can be a "0 0 0" false zero: the pre-fix parser read OFF's
// empty-string/null fields as present valid zeros, and (0,0,0,0) with every
// hasX flag true legitimately PASSES the plausibility gate — a real
// zero-calorie item looks identical — so poisoned entries do not self-heal on
// read. Both cache layers already hard-invalidate on a schema mismatch ahead
// of their TTL check (getCachedProduct in ProgressScreen.tsx, isBarcodeCacheStale
// below), so this one-line bump is the existing, designed mechanism for
// exactly this situation: every schema-1 entry becomes a miss on next scan and
// is re-fetched fresh through the corrected parser. Do not lower this back to
// 1 — that would silently un-invalidate every poisoned document again.
import {
  BARCODE_CACHE_SCHEMA_VERSION,
  type BarcodeCacheProduct,
  type BarcodeCacheDoc,
  isValidBarcodeFormat,
  isValidBarcodeCacheProduct,
  sanitizeBarcodeCacheDoc,
  isBarcodeCacheStale,
} from "./barcodeCache";

export {
  BARCODE_CACHE_SCHEMA_VERSION,
  type BarcodeCacheProduct,
  type BarcodeCacheDoc,
  isValidBarcodeFormat,
  isValidBarcodeCacheProduct,
  sanitizeBarcodeCacheDoc,
  isBarcodeCacheStale,
};

export async function getBarcodeCacheEntry(barcode: string): Promise<BarcodeCacheDoc | null> {
  if (!CLOUD_SYNC_ENABLED) return null;
  if (!isValidBarcodeFormat(barcode)) return null;

  await ensureFirestoreReady();
  const path = `barcodeCache/${barcode}`;
  try {
    const snap = await getDoc(doc(db, "barcodeCache", barcode));
    if (!snap.exists()) return null;

    // Never `as BarcodeCacheDoc` a shared-collection document — see
    // sanitizeBarcodeCacheDoc. A rejected doc is reported as a cache miss, which
    // makes the caller re-fetch from OFF and write a clean entry over it.
    const entry = sanitizeBarcodeCacheDoc(snap.data(), barcode);
    if (!entry) {
      console.warn(`[Vaelor Barcode Cache] Malformed shared cache document for barcode ${barcode} — discarded, treating as a cache miss.`);
      return null;
    }
    return entry;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    return null;
  }
}

// Write-through: only called after a successful, in-range OFF parse.
// Negative misses (status !== 1) are never written in v1.
export async function saveBarcodeCacheEntry(barcode: string, product: BarcodeCacheProduct): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;
  if (!isValidBarcodeFormat(barcode)) return;
  // Was isProductInRange (numeric bounds only). Now also gates on name/serving
  // type + length, so this app can never be the client that poisons the shared
  // cache for everyone else.
  if (!isValidBarcodeCacheProduct(product)) return;

  await ensureFirestoreReady();
  const path = `barcodeCache/${barcode}`;
  try {
    const now = serverTimestamp();
    await setDoc(doc(db, "barcodeCache", barcode), {
      barcode,
      ...product,
      // Normalized, not raw — the trimmed form is what was validated above.
      name: product.name.trim(),
      schemaVersion: BARCODE_CACHE_SCHEMA_VERSION,
      source: "off",
      offStatus: 1,
      createdAt: now,
      updatedAt: now,
      lastVerifiedAt: now,
      verifiedCount: increment(1)
    }, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// SEARCH ANALYTICS (lightweight, fire-and-forget)

export type SearchAnalyticsEvent =
  | { event: "search_query"; query: string; resultCount: number }
  | { event: "search_select"; query: string; selectedFood: string; selectedCategory: string; selectedRank: number; resultCount: number }
  | { event: "search_no_result"; query: string }
  | { event: "search_abandon"; query: string; resultCount: number };

// Fire-and-forget: never awaited by callers, never throws, never blocks the UI.
// Skips silently if cloud sync is disabled, the user is signed out, or the
// client is offline (this project uses getFirestore without persistent cache,
// so offline writes would fail outright rather than queue).
//
// PRIVACY: these events are ANONYMOUS. We require a signed-in session to write
// (abuse control, enforced by the firestore.rules `auth != null` check) but we
// deliberately do NOT store the uid or any identifier. With no user link there is
// nothing for account erasure to clean up — the orphan is removed by design, not
// by a delete pass. Do not re-introduce `userId` here without a matching erasure
// path and a Privacy Policy update.
export function logSearchEvent(payload: SearchAnalyticsEvent): void {
  if (!CLOUD_SYNC_ENABLED) return;
  if (!auth.currentUser) return;
  if (!navigator.onLine) return;

  ensureFirestoreReady().then(() => addDoc(collection(db, "searchAnalytics"), {
    ...payload,
    timestamp: serverTimestamp()
  })).catch(() => {
    // Analytics failures (including a failed Firestore chunk load) must never
    // surface to the user.
  });
}
