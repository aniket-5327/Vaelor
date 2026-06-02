/**
 * Vaelor - Premium Physique Intelligence Platform
 * Entry React application orchestrator with robust navigation and routing.
 */

import React, { useState, useMemo, useRef, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import LuxuryDeviceShell from "./components/LuxuryDeviceShell";
import WelcomeScreen from "./components/WelcomeScreen";
import IntroSequenceScreen from "./components/IntroSequenceScreen";
import OnboardingFlow from "./components/OnboardingFlow";
import AnalysisScreen from "./components/AnalysisScreen";
import { MainAppScreen } from "./components/MainAppScreen";
import { DevToggle } from "./components/DevToggle";
import { DebugConsole } from "./components/DebugConsole";
import { calculatePhysiqueCore, generatePhysiqueReportFallback } from "./utils/bioCalculators";
import { OnboardingAnswers, GeminiAnalysisPayload, FoodLog, SleepLog, WeightLog } from "./types";
import { mockAnswers, mockAiAnalysis } from "./utils/mockData";
import { LOCAL_STORAGE_KEYS, loadFoodLogs, loadSleepLogs, loadWeightLogs, saveFoodLogs, saveSleepLogs, saveWeightLogs, mergeLogs } from "./utils/storageSync";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { 
  db,
  auth, 
  loginWithGoogle, 
  logoutUser, 
  syncUserOnLogin, 
  updateOnboardingProfile,
  fetchUserFoodLogs,
  fetchUserSleepLogs,
  fetchUserWeightLogs,
  saveUserFoodLog,
  saveUserSleepLog,
  saveUserWeightLog,
  deleteUserWeightLog,
  deleteUserSleepLog,
  eraseUserCloudData,
  isFirebaseSetupPlaceholder,
  CLOUD_SYNC_ENABLED
} from "./utils/firebase";


interface StandardAppScreenProps {
  user: FirebaseUser | null;
  answers: OnboardingAnswers | null;
  aiAnalysis: GeminiAnalysisPayload | null;
  onLogout: () => void;
  onReset: () => void;
  onEraseAllData: () => Promise<void>;
  isFallback: boolean;
  onUpdateAnswers: (updates: Partial<OnboardingAnswers>) => void;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onAddFoodLog: (log: FoodLog) => void;
  onAddSleepLog: (log: SleepLog) => void;
  onAddWeightLog: (log: WeightLog) => void;
  onDeleteWeightLog: (id: string) => void;
  onDeleteSleepLog: (id: string) => void;
  onGoogleSignIn?: () => Promise<void>;
  /** Non-null when a Firestore write has failed. Shown as a dismissible banner. */
  syncError: string | null;
  onDismissSyncError: () => void;
}

function StandardAppScreen({
  user,
  answers,
  aiAnalysis,
  onLogout,
  onReset,
  onEraseAllData,
  isFallback,
  onUpdateAnswers,
  foodLogs,
  sleepLogs,
  weightLogs,
  onAddFoodLog,
  onAddSleepLog,
  onAddWeightLog,
  onDeleteWeightLog,
  onDeleteSleepLog,
  onGoogleSignIn,
  syncError,
  onDismissSyncError
}: StandardAppScreenProps) {
  const isLoggedOut = localStorage.getItem("vaelor_session_active") === "false";
  
  useEffect(() => {
    if (answers && aiAnalysis && !isLoggedOut) {
      console.log("Dashboard mounted");
      return () => {
        console.log("Dashboard unmounted");
      };
    }
  }, [answers, aiAnalysis, isLoggedOut]);

  console.log("Dashboard render");

  if (isLoggedOut) {
    return <Navigate to="/" replace />;
  }

  if (!answers || !aiAnalysis) {
    return (
      <div className="w-full h-full flex flex-col justify-center items-center bg-[#050505] text-center p-8 relative overflow-hidden font-sans">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-500/10 to-transparent animate-pulse" />
        <div className="absolute -top-[10%] left-1/2 -translate-x-1/2 w-64 h-64 bg-emerald-500/[0.01] rounded-full blur-3xl opacity-50" />
        <div className="h-16 w-16 mb-4 flex flex-col items-center justify-center relative select-none">
          <img src="/v-logo-1.png" alt="Vaelor" className="w-12 h-12 object-contain animate-pulse opacity-50" />
        </div>
        <div className="text-[10px] font-sans tracking-[0.4em] text-zinc-500 uppercase mb-1">
          Synchronizing Profile
        </div>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full relative">
      {/* ── Cloud Sync Error Banner ─────────────────────────────────────────
           Appears when any Firestore write fails. Local data is always safe.
           Dismissed manually or auto-dismissed after 6 seconds.
      ────────────────────────────────────────────────────────────────────── */}
      {syncError && (
        <motion.div
          key="sync-error-banner"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
          className="absolute top-3 left-1/2 -translate-x-1/2 z-[9999] w-[calc(100%-2rem)] max-w-sm"
          role="alert"
          aria-live="assertive"
        >
          <div className="flex items-start gap-3 bg-zinc-900/95 border border-amber-500/30 rounded-xl px-4 py-3 shadow-xl shadow-black/40 backdrop-blur-md">
            {/* Warning icon */}
            <div className="flex-shrink-0 mt-0.5">
              <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            {/* Message */}
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold text-amber-400 tracking-wide uppercase mb-0.5">Cloud Sync Warning</p>
              <p className="text-[11px] text-zinc-300 leading-relaxed">{syncError}</p>
            </div>
            {/* Dismiss button */}
            <button
              id="sync-error-dismiss-btn"
              onClick={onDismissSyncError}
              className="flex-shrink-0 text-zinc-500 hover:text-zinc-300 transition-colors mt-0.5"
              aria-label="Dismiss sync warning"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </motion.div>
      )}
      <MainAppScreen 
        user={user}
        answers={answers} 
        aiAnalysis={aiAnalysis} 
        onReset={onLogout}
        onDeleteLocalData={onReset}
        onEraseAllData={onEraseAllData}
        isFallback={isFallback} 
        onUpdateAnswers={onUpdateAnswers}
        foodLogs={foodLogs}
        sleepLogs={sleepLogs}
        weightLogs={weightLogs}
        onAddFoodLog={onAddFoodLog}
        onAddSleepLog={onAddSleepLog}
        onAddWeightLog={onAddWeightLog}
        onDeleteWeightLog={onDeleteWeightLog}
        onDeleteSleepLog={onDeleteSleepLog}
        onGoogleSignIn={onGoogleSignIn}
      />
    </motion.div>
  );
}

interface PreviewAppScreenProps {
  onLogout: () => void;
  onReset: () => void;
  onEraseAllData: () => Promise<void>;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onAddFoodLog: (log: FoodLog) => void;
  onAddSleepLog: (log: SleepLog) => void;
  onAddWeightLog: (log: WeightLog) => void;
  onDeleteWeightLog: (id: string) => void;
  onDeleteSleepLog: (id: string) => void;
}

function PreviewAppScreen({
  onLogout,
  onReset,
  onEraseAllData,
  foodLogs,
  sleepLogs,
  weightLogs,
  onAddFoodLog,
  onAddSleepLog,
  onAddWeightLog,
  onDeleteWeightLog,
  onDeleteSleepLog
}: PreviewAppScreenProps) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full font-sans">
      <MainAppScreen 
        user={null}
        answers={mockAnswers} 
        aiAnalysis={mockAiAnalysis} 
        onReset={onLogout} 
        onDeleteLocalData={onReset}
        onEraseAllData={onEraseAllData}
        isFallback={false} 
        onUpdateAnswers={() => {}} 
        foodLogs={foodLogs} 
        sleepLogs={sleepLogs} 
        weightLogs={weightLogs} 
        onAddFoodLog={onAddFoodLog} 
        onAddSleepLog={onAddSleepLog} 
        onAddWeightLog={onAddWeightLog} 
        onDeleteWeightLog={onDeleteWeightLog} 
        onDeleteSleepLog={onDeleteSleepLog}
      />
    </motion.div>
  );
}

function AppInner() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [firebaseChecked, setFirebaseChecked] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Non-null when a Firestore write has failed. Rendered as a dismissible banner
  // inside StandardAppScreen. Never blocks local operations — local data is always
  // committed before cloud writes are attempted.
  const [syncError, setSyncError] = useState<string | null>(null);
  // Ref to track the auto-dismiss timer so we can cancel it if the user closes
  // the banner manually before the timeout fires.
  const syncErrorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ref to track the latest in-flight analysis request and prevent race conditions.
  const latestRegenId = useRef(0);

  /**
   * Sets a user-visible cloud sync error message and auto-dismisses it after
   * 6 seconds. Safe to call from any async write handler.
   */
  const showSyncError = (message: string) => {
    // Cancel any existing auto-dismiss timer before setting a new message.
    if (syncErrorTimeoutRef.current) clearTimeout(syncErrorTimeoutRef.current);
    setSyncError(message);
    syncErrorTimeoutRef.current = setTimeout(() => setSyncError(null), 6000);
  };

  const dismissSyncError = () => {
    if (syncErrorTimeoutRef.current) clearTimeout(syncErrorTimeoutRef.current);
    setSyncError(null);
  };

  useEffect(() => {
    if (isFirebaseSetupPlaceholder) {
      setAuthError("Vaelor Sync Warning: Firebase is currently running in robust offline cache mode because automatic provisioning is pending Terms of Service acceptance in the AI Studio UI. To sync your data globally with Google Auth, please accept the Firebase setup prompt, or define custom environment variables.");
    }
  }, []);

  const [answers, setAnswers] = useState<OnboardingAnswers | null>(() => {
    const isLoggedOut = localStorage.getItem("vaelor_session_active") === "false";
    if (isLoggedOut) return null;
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    return local ? JSON.parse(local) : null;
  });

  const [aiAnalysis, setAiAnalysis] = useState<GeminiAnalysisPayload | null>(() => {
    const isLoggedOut = localStorage.getItem("vaelor_session_active") === "false";
    if (isLoggedOut) return null;
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    return local ? JSON.parse(local) : null;
  });

  const [isFallback, setIsFallback] = useState(() => {
    return localStorage.getItem(LOCAL_STORAGE_KEYS.IS_FALLBACK) === "true";
  });

  const [foodLogs, setFoodLogs] = useState<FoodLog[]>(() => loadFoodLogs());
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>(() => loadSleepLogs());
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>(() => loadWeightLogs());
  
  const [syncStatus, setSyncStatus] = useState({
    auth: "PENDING",       // PENDING, OK, FAIL, NO_ACTIVE_USER
    firestore: "PENDING",  // PENDING, OK, FAIL, TIMEOUT, OFFLINE
    profile: "PENDING",    // PENDING, FETCHING, OK, FAIL, TIMEOUT, GUEST_STANDBY
    onboarding: "PENDING", // PENDING, COMPLETE, INCOMPLETE, STANDBY
    dbInit: "PENDING"      // PENDING, LOADING, OK, FAIL, TIMEOUT, STANDBY
  });

  const [fsDiagnostic, setFsDiagnostic] = useState({
    exists: "",
    profileCompleted: "",
    hasAnswers: "",
    hasAnalysis: "",
    lastWrite: ""
  });

  // Diagnostic fetcher
  useEffect(() => {
    if (user && CLOUD_SYNC_ENABLED) {
      const fetchDiagnostics = async () => {
        try {
          const userRef = doc(db, "users", user.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const d = snap.data();
            setFsDiagnostic({
              exists: "TRUE",
              profileCompleted: d.profileCompleted ? "TRUE" : "FALSE",
              hasAnswers: d.onboardingAnswers ? "TRUE" : "FALSE",
              hasAnalysis: d.onboardingAnalysis ? "TRUE" : "FALSE",
              lastWrite: new Date().toLocaleTimeString()
            });
          } else {
            setFsDiagnostic(prev => ({ ...prev, exists: "FALSE", lastWrite: new Date().toLocaleTimeString() }));
          }
        } catch (e) {
          setFsDiagnostic(prev => ({ ...prev, exists: "ERROR", lastWrite: "Failed to read" }));
        }
      };
      // Fetch initially and then when hydration completes
      fetchDiagnostics();
      const interval = setInterval(fetchDiagnostics, 5000);
      return () => clearInterval(interval);
    }
  }, [user, syncStatus.profile]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Auto-calibrator watchdog helper: heals profile data-splits or incomplete telemetry states automatically safely on stable load
  useEffect(() => {
    if (answers && !aiAnalysis && !isAnalyzing) {
      console.log("[Vaelor Watchdog] Stable state with answers but missing AI analysis. Regenerating baseline intelligence model automatically.");
      const biomechanicsResult = calculatePhysiqueCore(
        answers.weight,
        answers.height,
        answers.age,
        answers.gender,
        answers.activityLevel,
        answers.bodyFatPercentage,
        answers.goal,
        answers.trainingExperience,
        answers.desiredPhysiqueStyle,
        answers.targetWeight,
        answers.targetTimeline
      );
      const fallbackAnalysis = generatePhysiqueReportFallback(answers, biomechanicsResult);
      setAiAnalysis(fallbackAnalysis);
      localStorage.setItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS, JSON.stringify(fallbackAnalysis));
      localStorage.setItem(LOCAL_STORAGE_KEYS.IS_FALLBACK, "true");
      
      if (auth.currentUser) {
        localStorage.setItem("vaelor_cache_owner_uid", auth.currentUser.uid);
        if (auth.currentUser.email) {
          localStorage.setItem("vaelor_cache_owner_email", auth.currentUser.email);
        }
      }

      if (auth.currentUser && CLOUD_SYNC_ENABLED) {
        updateOnboardingProfile(auth.currentUser.uid, answers, fallbackAnalysis)
          .then(() => console.log("[Vaelor Watchdog] Auto-regenerated baseline synchronized to Firestore."))
          .catch(err => {
            console.error("[Vaelor Watchdog] Auto-regenerate profile sync failed:", err);
            showSyncError("Profile intelligence model regenerated locally but could not sync to cloud. Your data is safe.");
          });
      }
    }
  }, [answers, aiAnalysis, isAnalyzing]);

  // Safe Promise timeout watchdog wrapper to prevent server hang stalls in insecure environments
  const withTimeout = async <T,>(
    promise: Promise<T>, 
    ms: number, 
    operationName: string, 
    fallbackValue: T,
    onTimeout?: () => void
  ): Promise<T> => {
    // Prevent unhandled promise rejections if the promise fails after the timeout has already resolved
    promise.catch(() => {});
    
    let timeoutId: any;
    const timeoutPromise = new Promise<T>((resolve) => {
      timeoutId = setTimeout(() => {
        console.error(`[Vaelor Watchdog STALL WARNING] Operation "${operationName}" exceeded ${ms}ms. Proceeding cleanly with domestic cache fallback.`);
        if (onTimeout) onTimeout();
        resolve(fallbackValue);
      }, ms);
    });
    try {
      return await Promise.race([promise, timeoutPromise]);
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const navigate = useNavigate();
  const location = useLocation();

  const isDevEnvironment = !import.meta.env.PROD || location.pathname.startsWith("/preview-");

  // Dynamic Fire-sync integration layer
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED || isFirebaseSetupPlaceholder) {
      setUser(null);
      setSyncStatus({
        auth: "BYPASSED",
        firestore: "OFFLINE",
        profile: "LOCAL",
        onboarding: "LOCAL",
        dbInit: "OK"
      });
      setIsAuthLoading(false);
      setFirebaseChecked(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log("[Vaelor Diagnostic Sync] onAuthStateChanged callback processing started.");
      if (firebaseUser) {
        setUser(firebaseUser);
        setIsAuthLoading(true);
        setSyncStatus(prev => ({ ...prev, auth: "OK" }));
        console.log("[Vaelor Diagnostic Sync] auth resolved: authenticated profile found (", firebaseUser.email || firebaseUser.uid, ")");
        
        try {
          // Verify firestore connected state
          setSyncStatus(prev => ({ ...prev, firestore: "CONNECTING" }));
          console.log("[Vaelor Diagnostic Sync] firestore connected checkpoint initialized.");
          
          setSyncStatus(prev => ({ ...prev, firestore: "OK", profile: "FETCHING" }));
          console.log("[Vaelor Diagnostic Sync] profile fetch started for user: ", firebaseUser.uid);

          // Verify Cache Ownership by User ID (UID) to avoid data leak across different Google Accounts.
          // IMPORTANT: storedUid === null means an unauthenticated guest session is being promoted to a
          // real account for the first time. This is NOT a cross-account switch and must NOT wipe the cache.
          // Only wipe if storedUid is a non-null string that differs from the incoming UID (true account switch).
          const storedUid = localStorage.getItem("vaelor_cache_owner_uid");
          const isGuestPromotion = storedUid === null;
          const isCorrectOwner = isGuestPromotion || storedUid === firebaseUser.uid;

          let backupAnswers = null;
          let backupAnalysis = null;

          if (isCorrectOwner) {
            const currentAnswersStr = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
            const currentAnalysisStr = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
            backupAnswers = currentAnswersStr ? JSON.parse(currentAnswersStr) : null;
            backupAnalysis = currentAnalysisStr ? JSON.parse(currentAnalysisStr) : null;

            // Stamp the owner UID immediately so future logins pass the ownership check.
            // For returning authenticated users this is a no-op; for guest promotions it locks
            // the cache to the newly-authenticated account before any Firestore fetch begins.
            localStorage.setItem("vaelor_cache_owner_uid", firebaseUser.uid);
            if (firebaseUser.email) {
              localStorage.setItem("vaelor_cache_owner_email", firebaseUser.email);
            }
            if (isGuestPromotion) {
              console.log("[Vaelor Auth Cache] Guest session promoted to authenticated account. Local cache preserved and stamped with new UID.");
            }
          } else {
            console.warn("[Vaelor Auth Cache] Stored UID mismatch detected (account switch). Wiping stale onboarding cache to prevent cross-account data leak.");
            // Do not hydrate stale data across accounts
            setAnswers(null);
            setAiAnalysis(null);
            
            // Clear stale onboarding and log caches
            localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.IS_FALLBACK);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
            localStorage.removeItem("vaelor_cache_owner_uid");
            localStorage.removeItem("vaelor_cache_owner_email");
            localStorage.removeItem("hasSeenIntro");
            localStorage.removeItem("hasCompletedOnboarding");
            localStorage.removeItem("hasCreatedProfile");
            localStorage.setItem("vaelor_session_active", "false");
          }

          // Fetch synced profile doc with safe watchdog timeout
          const docData = await withTimeout(
            syncUserOnLogin(firebaseUser, backupAnswers, backupAnalysis),
            3500,
            "syncUserOnLogin",
            {
              uid: firebaseUser.uid,
              name: firebaseUser.displayName || "Elite Athlete",
              email: firebaseUser.email || "",
              createdAt: new Date().toISOString(),
              profileCompleted: backupAnswers !== null,
              onboardingAnswers: backupAnswers,
              onboardingAnalysis: backupAnalysis || null,
              subscriptionTier: "pro"
            },
            () => setSyncStatus(prev => ({ ...prev, firestore: "TIMEOUT", profile: "DOMESTIC_BACKUP" }))
          );
          
          setSyncStatus(prev => ({ 
            ...prev, 
            profile: "OK",
            onboarding: "LOADING" 
          }));
          console.log("[Vaelor Diagnostic Sync] profile fetch completed. syncAnswersExists:", !!docData.onboardingAnswers);

          if (docData.onboardingAnswers) {
            setAnswers(docData.onboardingAnswers);
            localStorage.setItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS, JSON.stringify(docData.onboardingAnswers));
            localStorage.setItem("vaelor_cache_owner_uid", firebaseUser.uid);
            if (firebaseUser.email) {
              localStorage.setItem("vaelor_cache_owner_email", firebaseUser.email);
            }
          }
          if (docData.onboardingAnalysis) {
            setAiAnalysis(docData.onboardingAnalysis);
            localStorage.setItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS, JSON.stringify(docData.onboardingAnalysis));
            localStorage.setItem("vaelor_cache_owner_uid", firebaseUser.uid);
            if (firebaseUser.email) {
              localStorage.setItem("vaelor_cache_owner_email", firebaseUser.email);
            }
          }

          // Secure immediate sync of active flow parameters to prevent mismatch splits
          const hasFullyCalibratedSystem = !!docData.onboardingAnswers && !!docData.onboardingAnalysis;
          if (hasFullyCalibratedSystem) {
            localStorage.setItem("hasSeenIntro", "true");
            localStorage.setItem("hasCompletedOnboarding", "true");
            localStorage.setItem("hasCreatedProfile", "true");
            localStorage.setItem("vaelor_session_active", "true");
            setSyncStatus(prev => ({ ...prev, onboarding: "COMPLETE" }));
            console.log("[Vaelor Diagnostic Sync] onboarding status loaded: COMPLETE");
          } else {
            setSyncStatus(prev => ({ ...prev, onboarding: "INCOMPLETE" }));
            console.log("[Vaelor Diagnostic Sync] onboarding status loaded: INCOMPLETE");
          }

          // ─── Log Sync: Fetch + Merge + Upload ────────────────────────────────
          // Fetch user logs concurrently, safely guarded by the watchdog.
          // On timeout the watchdog returns [] rather than the closed-over React
          // state variable (which may be stale). The merge step below always reads
          // the current localStorage state directly, so a timeout degrades cleanly
          // to "keep local, discard nothing".
          console.log("[Vaelor Diagnostic Sync] dashboard initialization started: pulling Food, Sleep, and Weight Logs.");
          setSyncStatus(prev => ({ ...prev, dbInit: "LOADING" }));

          const timeoutHandler = () => {
            setSyncStatus(prev => ({ ...prev, dbInit: "PARTIAL_TIMEOUT" }));
          };

          const [fLogs, sLogs, wLogs] = await Promise.all([
            withTimeout(fetchUserFoodLogs(firebaseUser.uid), 2000, "fetchUserFoodLogs", [], timeoutHandler),
            withTimeout(fetchUserSleepLogs(firebaseUser.uid), 2000, "fetchUserSleepLogs", [], timeoutHandler),
            withTimeout(fetchUserWeightLogs(firebaseUser.uid), 2000, "fetchUserWeightLogs", [], timeoutHandler)
          ]);

          // Read current local logs directly from localStorage at merge time.
          // This avoids the stale-closure problem: the React state variables
          // (foodLogs, sleepLogs, weightLogs) captured by this useEffect closure
          // reflect the values at mount time and may not include logs added while
          // the async Firestore fetch was in-flight.
          const localFood   = loadFoodLogs();
          const localSleep  = loadSleepLogs();
          const localWeight = loadWeightLogs();

          // Merge: union of local + cloud, deduplicated by id, sorted chronologically.
          // Local-only entries (offline logs) are preserved.
          // Cloud-only entries (logged on another device) are preserved.
          // On id collision the entry with the higher timestamp wins.
          const mergedFood   = mergeLogs(localFood,   fLogs);
          const mergedSleep  = mergeLogs(localSleep,  sLogs);
          const mergedWeight = mergeLogs(localWeight, wLogs);

          // Commit merged result to React state and localStorage.
          setFoodLogs(mergedFood);
          setSleepLogs(mergedSleep);
          setWeightLogs(mergedWeight);
          saveFoodLogs(mergedFood);
          saveSleepLogs(mergedSleep);
          saveWeightLogs(mergedWeight);

          setSyncStatus(prev => ({ ...prev, dbInit: "OK" }));
          console.log("[Vaelor Diagnostic Sync] dashboard initialization completed successfully.");

          // ─── Upload reconciliation: push offline-only logs to Firestore ───────
          // Entries present in the merged result but absent from the Firestore
          // snapshot (fLogs/sLogs/wLogs) were created offline and have never been
          // synced to the cloud. Upload them now so other devices can see them.
          //
          // Re-entry guard: if a previous invocation of this callback is still
          // uploading (e.g. rapid sign-out/sign-in or a token-refresh event that
          // triggers onAuthStateChanged again), skip this batch entirely. The logs
          // are already persisted locally and will be picked up on the next stable
          // login cycle.
          if (CLOUD_SYNC_ENABLED && !isLogSyncInProgress.current) {
            isLogSyncInProgress.current = true;

            const cloudFoodIds   = new Set(fLogs.map(l => l.id));
            const cloudSleepIds  = new Set(sLogs.map(l => l.id));
            const cloudWeightIds = new Set(wLogs.map(l => l.id));

            const foodToUpload   = mergedFood.filter(l   => !cloudFoodIds.has(l.id));
            const sleepToUpload  = mergedSleep.filter(l  => !cloudSleepIds.has(l.id));
            const weightToUpload = mergedWeight.filter(l => !cloudWeightIds.has(l.id));

            const totalPending = foodToUpload.length + sleepToUpload.length + weightToUpload.length;

            if (totalPending > 0) {
              console.log(`[Vaelor Log Reconciliation] Uploading ${totalPending} offline-only log(s) to Firestore (food: ${foodToUpload.length}, sleep: ${sleepToUpload.length}, weight: ${weightToUpload.length}).`);

              // Promise.allSettled ensures all uploads are attempted independently.
              // A single Firestore write failure does not abort the other uploads.
              // Failed entries remain in localStorage and will be retried on the
              // next login cycle via the merge step.
              const uploadResults = await Promise.allSettled([
                ...foodToUpload.map(l   => saveUserFoodLog(firebaseUser.uid, l)),
                ...sleepToUpload.map(l  => saveUserSleepLog(firebaseUser.uid, l)),
                ...weightToUpload.map(l => saveUserWeightLog(firebaseUser.uid, l))
              ]);

              const failedCount = uploadResults.filter(r => r.status === "rejected").length;
              if (failedCount > 0) {
                console.warn(`[Vaelor Log Reconciliation] ${failedCount} of ${totalPending} offline log upload(s) failed. They remain in localStorage and will be retried on next login.`);
              } else {
                console.log(`[Vaelor Log Reconciliation] All ${totalPending} offline log(s) uploaded successfully.`);
              }
            }

            isLogSyncInProgress.current = false;
          }
        } catch (err) {
          console.warn("Vaelor Sync Warning Exception managed: ", err);

          try {
            const storedUidAfterFail = localStorage.getItem("vaelor_cache_owner_uid");
            // Apply the same guest-promotion guard as the primary path:
            // null means a guest session; treat it as a valid match (not a cross-account switch).
            const isCacheSafeAfterFail = storedUidAfterFail === null || storedUidAfterFail === firebaseUser.uid;
            if (isCacheSafeAfterFail) {
              const lsAnswers = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
              const lsAnalysis = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
              if (lsAnswers) setAnswers(JSON.parse(lsAnswers));
              if (lsAnalysis) setAiAnalysis(JSON.parse(lsAnalysis));
              // Stamp UID so recovery does not re-trigger wipe on next login
              localStorage.setItem("vaelor_cache_owner_uid", firebaseUser.uid);
              if (firebaseUser.email) localStorage.setItem("vaelor_cache_owner_email", firebaseUser.email);
            } else {
              console.warn("[Vaelor Sync Fail Path Cache Check] Cache UID mismatch (account switch). Restricting local storage loading.");
              setAnswers(null);
              setAiAnalysis(null);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.IS_FALLBACK);
              localStorage.removeItem("vaelor_cache_owner_uid");
              localStorage.removeItem("vaelor_cache_owner_email");
              localStorage.removeItem("hasSeenIntro");
              localStorage.removeItem("hasCompletedOnboarding");
              localStorage.removeItem("hasCreatedProfile");
              localStorage.setItem("vaelor_session_active", "false");
            }
          } catch (e) {
            console.warn("Failed to parse fallback cache", e);
          }
          
          setSyncStatus(prev => ({ 
            ...prev, 
            firestore: "FAIL", 
            profile: "OFFLINE_CACHE", 
            onboarding: "OFFLINE_CACHE",
            dbInit: "OK_FALLBACK" 
          }));
        } finally {
          setIsAuthLoading(false);
          setFirebaseChecked(true);
        }
      } else {
        setUser(null);
        setSyncStatus({
          auth: "NO_ACTIVE_USER",
          firestore: "READY",
          profile: "GUEST_STANDBY",
          onboarding: "STANDBY",
          dbInit: "STANDBY"
        });
        setFirebaseChecked(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Route security and state-redirection engine
  useEffect(() => {
    if (!firebaseChecked) return;

    // Skip redirection on simulated preview routes
    if (location.pathname.startsWith("/preview-")) return;

    // Prevent routing checks until Firestore profile data is fully resolved (success, fallback, or fail)
    if (CLOUD_SYNC_ENABLED && user) {
      if (syncStatus.profile === "PENDING" || syncStatus.profile === "FETCHING") {
        console.log("[Vaelor Onboarding Redirect] Waiting for profile hydration to complete...");
        return;
      }
    }

    const hasStoredAnswers = !!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    const hasStoredAnalysis = !!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    
    // Auth status logic:
    // With CLOUD_SYNC_ENABLED, user is authenticated if user is NOT null.
    // Without CLOUD_SYNC_ENABLED (offline/guest mode), the user is always treated as authenticated (for the offline app).
    const isAuthed = !CLOUD_SYNC_ENABLED || user !== null;
    
    // Onboarding status logic:
    // Onboarding is completed if answers state and aiAnalysis state are populated OR we have them stored.
    const isOnboardingCompleted = hasStoredAnswers && hasStoredAnalysis;

    // Sync localStorage markers immediately based on calculated state to ensure true alignment
    if (isOnboardingCompleted && isAuthed) {
      if (localStorage.getItem("hasSeenIntro") !== "true") localStorage.setItem("hasSeenIntro", "true");
      if (localStorage.getItem("hasCompletedOnboarding") !== "true") localStorage.setItem("hasCompletedOnboarding", "true");
      if (localStorage.getItem("hasCreatedProfile") !== "true") localStorage.setItem("hasCreatedProfile", "true");
      if (localStorage.getItem("vaelor_session_active") !== "true") localStorage.setItem("vaelor_session_active", "true");
    }

    const hasCompletedOnboarding = localStorage.getItem("hasCompletedOnboarding") === "true";
    const hasCreatedProfile = localStorage.getItem("hasCreatedProfile") === "true";

    // Debug Logs as explicitly requested by user:
    console.log(`[Vaelor Onboarding Debug] ` +
                `Auth state: ${user ? `AUTHENTICATED (${user.email || user.uid})` : (CLOUD_SYNC_ENABLED ? "NOT_AUTHENTICATED (Cloud Sync Active)" : "AUTHENTICATED (Offline Mode)")}, ` +
                `Onboarding state: ${isOnboardingCompleted ? "COMPLETED" : "NOT_COMPLETED"}, ` +
                `Profile existence: stateAnswers=${!!answers}, stateAnalysis=${!!aiAnalysis}, localAnswers=${hasStoredAnswers}, localAnalysis=${hasStoredAnalysis}, ` +
                `Route selected: ${location.pathname}`);

    const secureRoutes = [
      "/dashboard", "/progress", "/recovery",
      "/profile", "/settings", "/account", "/about",
      "/profile/edit", "/profile/intelligence", "/profile/logout_confirm",
      "/profile/settings", "/profile/account", "/profile/about"
    ];

    const isSecureRoute = secureRoutes.includes(location.pathname);

    if (isAuthed) {
      if (isOnboardingCompleted) {
        // "IF authenticated AND onboardingCompleted → always open Dashboard"
        // Let the loading/calibration /analyzing route complete on its own terms (before onComplete navigation is called).
        // It should never be hijacked prematurely on state arrival.
        const introRedirects = ["/", "/intro", "/onboarding"];
        if (introRedirects.includes(location.pathname)) {
          console.log(`[Vaelor Onboarding Redirect] Fully onboarded. Auto-routing to dashboard from ${location.pathname}`);
          navigate("/dashboard", { replace: true });
        }
      } else {
        // "IF authenticated AND onboardingCompleted = false → continue onboarding"
        // Let's redirect them back to complete onboarding if they try to access any dashboard/secure screen
        if (isSecureRoute) {
          console.log(`[Vaelor Onboarding Redirect] Profile incomplete. Directing authenticated user to start or resume onboarding.`);
          navigate("/", { replace: true });
        }
      }
    } else {
      // If CLOUD_SYNC_ENABLED is true, but the user is NOT authenticated yet,
      // they must land on the Welcome/Login page ("/") or preview routes.
      if (isSecureRoute || location.pathname !== "/") {
        console.log(`[Vaelor Onboarding Redirect] Unauthenticated user on path ${location.pathname}. Redirecting to Login/Welcome.`);
        navigate("/", { replace: true });
      }
    }
  }, [user, answers, aiAnalysis, location.pathname, navigate, firebaseChecked, syncStatus.profile]);

  useEffect(() => {
    const today = new Date().toDateString();
    const lastActive = localStorage.getItem(LOCAL_STORAGE_KEYS.LAST_ACTIVE);
    if (lastActive && lastActive !== today) {
       // A new day starting: trackers auto-reset
    }
    localStorage.setItem(LOCAL_STORAGE_KEYS.LAST_ACTIVE, today);
  }, []);
  
  const appRenderCount = useRef(0);
  appRenderCount.current++;

  // Re-entry guard: prevents concurrent login-triggered upload batches from running in parallel.
  // Using a ref (not state) so that writes to it do not trigger re-renders.
  // Reset to false after each upload attempt (success or failure) so subsequent logins can proceed.
  const isLogSyncInProgress = useRef(false);

  // Trigger when onboarding completes
  const handleOnboardingComplete = async (answersData: OnboardingAnswers) => {
    console.log("[Vaelor Diagnostic] onboarding complete");
    localStorage.setItem("hasSeenIntro", "true");
    localStorage.setItem("hasCompletedOnboarding", "true");
    setAnswers(answersData);
    setIsAnalyzing(true);
    navigate("/analyzing");

    const biomechanicsResult = calculatePhysiqueCore(
      answersData.weight,
      answersData.height,
      answersData.age,
      answersData.gender,
      answersData.activityLevel,
      answersData.bodyFatPercentage,
      answersData.goal,
      answersData.trainingExperience,
      answersData.desiredPhysiqueStyle,
      answersData.targetWeight,
      answersData.targetTimeline
    );

    let finalAnalysis;
    let finalFallback = false;

    try {
      const response = await fetch("/api/gemini/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: answersData, biomechanics: biomechanicsResult })
      });

      if (!response.ok) throw new Error(`Server returned status: ${response.status}`);
      const data = await response.json();
      
      if (data && data.analysis) {
        finalAnalysis = data.analysis;
        finalFallback = data.isFallback || false;
      } else {
        throw new Error("Invalid format received from server.");
      }
    } catch (error) {
      console.warn("Vaelor Core Warning: Gemini endpoint offline or rate-limited. Activating local mathematical baseline models.", error);
      finalAnalysis = generatePhysiqueReportFallback(answersData, biomechanicsResult);
      finalFallback = true;
    }

    console.log("[Vaelor Diagnostic] profile generated");
    setAiAnalysis(finalAnalysis);
    setIsFallback(finalFallback);
    setIsAnalyzing(false);
    
    // Persist session markers & files
    localStorage.setItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS, JSON.stringify(answersData));
    localStorage.setItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS, JSON.stringify(finalAnalysis));
    localStorage.setItem(LOCAL_STORAGE_KEYS.IS_FALLBACK, finalFallback ? "true" : "false");
    localStorage.setItem("vaelor_session_active", "true");

    if (auth.currentUser) {
      localStorage.setItem("vaelor_cache_owner_uid", auth.currentUser.uid);
      if (auth.currentUser.email) {
        localStorage.setItem("vaelor_cache_owner_email", auth.currentUser.email);
      }
    }

    // Sync onboarding profile completion parameters to cloud firestore user document representation.
    // Local data is already persisted above — this write is additive cloud backup only.
    if (auth.currentUser) {
      try {
        await updateOnboardingProfile(auth.currentUser.uid, answersData, finalAnalysis);
        console.log("[Vaelor Diagnostic] firestore save complete");
      } catch (err) {
        console.error("[Vaelor Sync] Onboarding profile cloud save failed:", err);
        showSyncError("Profile saved locally but could not sync to cloud. Your data is safe — it will retry on next login.");
      }
    } else {
      console.log("[Vaelor Diagnostic] firestore save complete (bypassed/cached guest session active)");
    }
  };

  const handleGoogleSignIn = async () => {
    setIsAuthLoading(true);
    setAuthError(null);
    try {
      await loginWithGoogle();
      // We do not navigate or manually set states here because onAuthStateChanged listener
      // is the absolute single-source-of-truth. It will detect the login, securely sync
      // the Firestore profile, update our local AppState, and trigger the route redirection.
    } catch (err) {
      console.error("Vaelor Google auth trigger failure: ", err);
      const errMsg = err instanceof Error ? err.message : String(err);
      if (errMsg.includes("api-key-not-valid") || errMsg.includes("invalid-api-key") || errMsg.includes("invalid api-key")) {
        setAuthError("Configuration Pending: Firebase automatic provisioning is currently waiting for you to accept the Terms of Service in the AI Studio UI workspace prompt, or you can paste your custom Firebase keys in the Settings/Secrets tab inside variables VITE_FIREBASE_*.");
      } else if (errMsg.includes("unauthorized-domain") || errMsg.includes("auth/unauthorized-domain")) {
        setAuthError(`Firebase Unauthorized Domain: The current domain '${window.location.hostname}' is not authorized in your Firebase Project under Authentication > Settings > Authorized domains. To resolve this: 1) Go to your Firebase Console. 2) Go to Authentication > Settings > Authorized domains. 3) Add '${window.location.hostname}' as an authorized domain. 4) Refresh and retry.`);
      } else {
        setAuthError(`Authentication failed: ${errMsg}`);
      }
      setIsAuthLoading(false);
    }
  };

  // Erases all persistent parameters completely (Data & Privacy deletes baseline)
  const handleReset = async () => {
    await logoutUser();
    setAnswers(null);
    setAiAnalysis(null);
    setIsFallback(false);
    setFoodLogs([]);
    setSleepLogs([]);
    setWeightLogs([]);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.IS_FALLBACK);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
    localStorage.removeItem("vaelor_session_active");
    navigate('/');
  };

  const handleEraseAllData = async () => {
    if (CLOUD_SYNC_ENABLED && user) {
      try {
        await eraseUserCloudData(user.uid);
      } catch (err) {
        console.error("Failed to erase cloud data:", err);
      }
    }

    setAnswers(null);
    setAiAnalysis(null);
    setIsFallback(false);
    setFoodLogs([]);
    setSleepLogs([]);
    setWeightLogs([]);

    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.IS_FALLBACK);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
    
    localStorage.removeItem("hasSeenIntro");
    localStorage.removeItem("hasCompletedOnboarding");
    localStorage.removeItem("hasCreatedProfile");
    localStorage.removeItem("vaelor_session_active");
    
    navigate('/');
  };

  // Logs out active session and wipes cached user-specific session state securely
  const handleLogout = async () => {
    await logoutUser();
    setAnswers(null);
    setAiAnalysis(null);
    setFoodLogs([]);
    setSleepLogs([]);
    setWeightLogs([]);

    // Force clear user-specific cache on logout to avoid residual bleed across accounts
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.IS_FALLBACK);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
    localStorage.removeItem("vaelor_cache_owner_uid");
    localStorage.removeItem("vaelor_cache_owner_email");
    localStorage.removeItem("hasSeenIntro");
    localStorage.removeItem("hasCompletedOnboarding");
    localStorage.removeItem("hasCreatedProfile");
    localStorage.setItem("vaelor_session_active", "false");
    
    navigate('/');
  };

  // Restores session securely
  const handleRestore = () => {
    if ((!CLOUD_SYNC_ENABLED || user) && answers) {
      localStorage.setItem("vaelor_session_active", "true");
      navigate("/dashboard");
    } else {
      handleGoogleSignIn();
    }
  };

  const handleUpdateAnswers = async (updates: Partial<OnboardingAnswers>) => {
    if (!answers) return;
    console.log('[DEBUG-A] handleUpdateAnswers RECEIVED updates:', JSON.stringify(updates));
    console.log('[DEBUG-A] handleUpdateAnswers OLD answers:', { gender: answers.gender, age: answers.age, height: answers.height, weight: answers.weight, activityLevel: answers.activityLevel, bodyFatPercentage: answers.bodyFatPercentage, trainingExperience: answers.trainingExperience });
    const updated = { ...answers, ...updates };
    console.log('[DEBUG-B] handleUpdateAnswers MERGED updated:', { gender: updated.gender, age: updated.age, height: updated.height, weight: updated.weight, activityLevel: updated.activityLevel, bodyFatPercentage: updated.bodyFatPercentage, trainingExperience: updated.trainingExperience });
    // Always commit locally first — cloud write is secondary backup.
    setAnswers(updated);
    localStorage.setItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS, JSON.stringify(updated));
    
    if (auth.currentUser) {
      localStorage.setItem("vaelor_cache_owner_uid", auth.currentUser.uid);
      if (auth.currentUser.email) {
        localStorage.setItem("vaelor_cache_owner_email", auth.currentUser.email);
      }
    }

    const hasMaterialChange = 
      (updates.goal !== undefined && updates.goal !== answers.goal) ||
      (updates.weight !== undefined && updates.weight !== answers.weight) ||
      (updates.height !== undefined && updates.height !== answers.height) ||
      (updates.age !== undefined && updates.age !== answers.age) ||
      (updates.gender !== undefined && updates.gender !== answers.gender) ||
      (updates.activityLevel !== undefined && updates.activityLevel !== answers.activityLevel) ||
      (updates.bodyFatPercentage !== undefined && updates.bodyFatPercentage !== answers.bodyFatPercentage) ||
      (updates.trainingExperience !== undefined && updates.trainingExperience !== answers.trainingExperience) ||
      (updates.desiredPhysiqueStyle !== undefined && updates.desiredPhysiqueStyle !== answers.desiredPhysiqueStyle);
    console.log('[DEBUG-B] hasMaterialChange:', hasMaterialChange, '| Per-field:', {
      goal: updates.goal !== undefined && updates.goal !== answers.goal,
      weight: updates.weight !== undefined && updates.weight !== answers.weight,
      height: updates.height !== undefined && updates.height !== answers.height,
      age: updates.age !== undefined && updates.age !== answers.age,
      gender: updates.gender !== undefined && updates.gender !== answers.gender,
      activityLevel: updates.activityLevel !== undefined && updates.activityLevel !== answers.activityLevel,
      bodyFatPercentage: updates.bodyFatPercentage !== undefined && updates.bodyFatPercentage !== answers.bodyFatPercentage,
      trainingExperience: updates.trainingExperience !== undefined && updates.trainingExperience !== answers.trainingExperience,
    });

    let finalAnalysis = aiAnalysis;
    let finalFallback = isFallback;

    if (hasMaterialChange) {
      const myRegenId = ++latestRegenId.current;
      console.log(`[Vaelor] Material profile change detected. Starting AI analysis regeneration (ID: ${myRegenId}).`);
      
      console.log('[DEBUG-D] handleUpdateAnswers calling calculatePhysiqueCore with:', { weight: updated.weight, height: updated.height, age: updated.age, gender: updated.gender, activityLevel: updated.activityLevel, bodyFatPercentage: updated.bodyFatPercentage, goal: updated.goal, trainingExperience: updated.trainingExperience });
      const biomechanicsResult = calculatePhysiqueCore(
        updated.weight,
        updated.height,
        updated.age,
        updated.gender,
        updated.activityLevel,
        updated.bodyFatPercentage,
        updated.goal,
        updated.trainingExperience,
        updated.desiredPhysiqueStyle,
        updated.targetWeight,
        updated.targetTimeline
      );
      console.log('[DEBUG-E] handleUpdateAnswers calculatePhysiqueCore RESULT:', { tdee: biomechanicsResult.tdee, targetCalories: biomechanicsResult.targetCalories, protein: biomechanicsResult.proteinRecommendation, strategy: biomechanicsResult.recommendedStrategy, bmi: biomechanicsResult.bmi, ffmi: biomechanicsResult.ffmi });

      try {
        const response = await fetch("/api/gemini/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: updated, biomechanics: biomechanicsResult })
        });

        if (!response.ok) throw new Error(`Server returned status: ${response.status}`);
        const data = await response.json();
        
        if (myRegenId !== latestRegenId.current) {
          console.log(`[Vaelor] Stale AI analysis regeneration discarded (ID: ${myRegenId}).`);
          return;
        }

        if (data && data.analysis) {
          finalAnalysis = data.analysis;
          finalFallback = data.isFallback || false;
        } else {
          throw new Error("Invalid format received from server.");
        }
      } catch (error) {
        console.warn("Vaelor Core Warning: Gemini endpoint offline or rate-limited. Activating local mathematical baseline models.", error);
        if (myRegenId !== latestRegenId.current) {
          console.log(`[Vaelor] Stale fallback AI analysis regeneration discarded (ID: ${myRegenId}).`);
          return;
        }
        finalAnalysis = generatePhysiqueReportFallback(updated, biomechanicsResult);
        finalFallback = true;
      }

      setAiAnalysis(finalAnalysis);
      setIsFallback(finalFallback);
      localStorage.setItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS, JSON.stringify(finalAnalysis));
      localStorage.setItem(LOCAL_STORAGE_KEYS.IS_FALLBACK, finalFallback ? "true" : "false");
    }

    if (auth.currentUser && finalAnalysis) {
      try {
        await updateOnboardingProfile(auth.currentUser.uid, updated, finalAnalysis);
        console.log("[Vaelor Sync] Firestore update complete with current/regenerated profile.");
      } catch (err) {
        console.error("[Vaelor Sync] Profile update cloud save failed:", err);
        showSyncError("Profile update saved locally but could not sync to cloud. Your data is safe — it will retry on next login.");
      }
    }
  };

  const handleAddFoodLog = async (log: FoodLog) => {
    // Local-first: state and localStorage are updated before the cloud write.
    // A cloud write failure shows the banner but never rolls back local data.
    const updated = [...foodLogs, log];
    setFoodLogs(updated);
    saveFoodLogs(updated);
    if (auth.currentUser) {
      try {
        await saveUserFoodLog(auth.currentUser.uid, log);
      } catch (err) {
        console.error("[Vaelor Sync] Food log cloud save failed:", err);
        showSyncError("Food entry saved locally but could not sync to cloud. It will upload automatically on next login.");
      }
    }
  };

  const handleAddSleepLog = async (log: SleepLog) => {
    const updated = [...sleepLogs, log];
    setSleepLogs(updated);
    saveSleepLogs(updated);
    if (auth.currentUser) {
      try {
        await saveUserSleepLog(auth.currentUser.uid, log);
      } catch (err) {
        console.error("[Vaelor Sync] Sleep log cloud save failed:", err);
        showSyncError("Sleep entry saved locally but could not sync to cloud. It will upload automatically on next login.");
      }
    }
  };

  const handleAddWeightLog = async (log: WeightLog) => {
    const updated = [...weightLogs, log];
    setWeightLogs(updated);
    saveWeightLogs(updated);
    if (auth.currentUser) {
      try {
        await saveUserWeightLog(auth.currentUser.uid, log);
      } catch (err) {
        console.error("[Vaelor Sync] Weight log cloud save failed:", err);
        showSyncError("Weight entry saved locally but could not sync to cloud. It will upload automatically on next login.");
      }
    }
  };

  const handleDeleteWeightLog = async (id: string) => {
    // Delete locally first. If the cloud delete fails the entry will reappear
    // on next login via the merge (a known scope constraint — soft-delete is
    // not implemented). The banner informs the user.
    const updated = weightLogs.filter((log) => log.id !== id);
    setWeightLogs(updated);
    saveWeightLogs(updated);
    if (auth.currentUser) {
      try {
        await deleteUserWeightLog(auth.currentUser.uid, id);
      } catch (err) {
        console.error("[Vaelor Sync] Weight log cloud delete failed:", err);
        showSyncError("Weight entry removed locally but cloud delete failed. It may reappear on next login — please try again when online.");
      }
    }
  };

  const handleDeleteSleepLog = async (id: string) => {
    const updated = sleepLogs.filter((log) => log.id !== id);
    setSleepLogs(updated);
    saveSleepLogs(updated);
    if (auth.currentUser) {
      try {
        await deleteUserSleepLog(auth.currentUser.uid, id);
      } catch (err) {
        console.error("[Vaelor Sync] Sleep log cloud delete failed:", err);
        showSyncError("Sleep entry removed locally but cloud delete failed. It may reappear on next login — please try again when online.");
      }
    }
  };

  const appTransitionKey = useMemo(() => {
    const firstSeg = location.pathname.split("/")[1] || "";
    const appRoutes = [
      "dashboard", "progress", "recovery", "profile", "settings", "account", "about", "data",
      "preview-dashboard", "preview-progress", "preview-recovery", "preview-profile", "preview-settings", "preview-account", "preview-about", "preview-data"
    ];
    if (appRoutes.includes(firstSeg)) {
      return "app-group";
    }
    return firstSeg || "/";
  }, [location.pathname]);

  if (!firebaseChecked) {
    return (
      <div className="w-full h-full flex flex-col justify-center items-center bg-[#050505] text-center p-8 relative overflow-hidden font-sans">
        {/* Upper scanning telemetry accent */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-500/10 to-transparent animate-pulse" />
        <div className="absolute -top-[10%] left-1/2 -translate-x-1/2 w-64 h-64 bg-emerald-500/[0.01] rounded-full blur-3xl opacity-50" />
        
        <div className="h-16 w-16 mb-4 flex flex-col items-center justify-center relative select-none">
          <img src="/v-logo-1.png" alt="Vaelor" className="w-12 h-12 object-contain animate-pulse opacity-50" />
        </div>
        
        <div className="text-[10px] font-sans tracking-[0.4em] text-zinc-500 uppercase mb-1">
          Establishing Secure Channel
        </div>
        <div className="text-[8px] font-mono text-zinc-650 tracking-[0.2em] uppercase mb-8">
          SYNCHRONIZING SOMA-PROFILER DATA...
        </div>

        {/* Dynamic Diagnostics checklist Panel as explicitly requested */}
        <div className="w-full max-w-xs text-left bg-black border border-white/5 rounded-2xl p-5 backdrop-blur-md mb-8 font-mono text-[9px] tracking-wider text-zinc-400 space-y-2.5">
          <div className="flex justify-between border-b border-white/10 pb-2 text-zinc-500 text-[8px] uppercase tracking-widest font-sans">
            <span>Diagnostics System Panel</span>
            <span>Status</span>
          </div>
          
          <div className="flex justify-between items-center bg-white/[0.01] px-2.5 py-1.5 rounded-lg border border-white/[0.02]">
            <span className="text-zinc-500">Auth Resolution:</span>
            <span className={
              syncStatus.auth === 'OK' ? 'text-emerald-400 font-bold' : 
              syncStatus.auth === 'PENDING' ? 'text-amber-500 animate-pulse font-medium' : 
              'text-zinc-600 font-light'
            }>
              {syncStatus.auth === 'OK' ? 'OK' : syncStatus.auth === 'PENDING' ? 'PENDING' : 'FAIL'}
            </span>
          </div>

          <div className="flex justify-between items-center bg-white/[0.01] px-2.5 py-1.5 rounded-lg border border-white/[0.02]">
            <span className="text-zinc-500">Firestore Ingress:</span>
            <span className={
              syncStatus.firestore === 'OK' ? 'text-emerald-400 font-bold' : 
              syncStatus.firestore === 'CONNECTING' ? 'text-amber-500 animate-pulse font-medium' : 
              syncStatus.firestore === 'TIMEOUT' ? 'text-rose-500 font-semibold' : 
              'text-zinc-600 font-light'
            }>
              {syncStatus.firestore === 'OK' ? 'OK' : syncStatus.firestore === 'CONNECTING' ? 'CONNECTING' : syncStatus.firestore === 'TIMEOUT' ? 'TIMEOUT' : 'PENDING'}
            </span>
          </div>

          <div className="flex justify-between items-center bg-white/[0.01] px-2.5 py-1.5 rounded-lg border border-white/[0.02]">
            <span className="text-zinc-500">Somatic Profile Load:</span>
            <span className={
              syncStatus.profile === 'OK' ? 'text-emerald-400 font-bold' : 
              syncStatus.profile === 'FETCHING' ? 'text-amber-500 animate-pulse' : 
              syncStatus.profile === 'DOMESTIC_BACKUP' ? 'text-amber-400 font-medium' :
              'text-zinc-600 font-light'
            }>
              {syncStatus.profile === 'OK' ? 'OK' : syncStatus.profile === 'FETCHING' ? 'FETCHING' : syncStatus.profile === 'DOMESTIC_BACKUP' ? 'DOMESTIC_HEALED' : 'PENDING'}
            </span>
          </div>

          <div className="flex justify-between items-center bg-white/[0.01] px-2.5 py-1.5 rounded-lg border border-white/[0.02]">
            <span className="text-zinc-500">Onboarding Assessment:</span>
            <span className={
              syncStatus.onboarding === 'COMPLETE' ? 'text-emerald-400 font-bold' : 
              syncStatus.onboarding === 'LOADING' ? 'text-amber-500 animate-pulse' : 
              syncStatus.onboarding === 'INCOMPLETE' ? 'text-amber-500 font-medium' :
              'text-zinc-600 font-light'
            }>
              {syncStatus.onboarding === 'COMPLETE' ? 'OK' : syncStatus.onboarding === 'INCOMPLETE' ? 'INCOMPLETE' : syncStatus.onboarding === 'LOADING' ? 'VERIFYING' : 'PENDING'}
            </span>
          </div>

          <div className="flex justify-between items-center bg-white/[0.01] px-2.5 py-1.5 rounded-lg border border-white/[0.02]">
            <span className="text-zinc-500">Dashboard DB Init:</span>
            <span className={
              syncStatus.dbInit === 'OK' ? 'text-emerald-400 font-bold' : 
              syncStatus.dbInit === 'LOADING' ? 'text-amber-500 animate-pulse font-medium' : 
              syncStatus.dbInit === 'PARTIAL_TIMEOUT' ? 'text-amber-400 font-medium' :
              'text-zinc-600'
            }>
              {syncStatus.dbInit === 'OK' ? 'OK' : syncStatus.dbInit === 'LOADING' ? 'LOADING' : syncStatus.dbInit === 'PARTIAL_TIMEOUT' ? 'OK_PARTIAL_HEALED' : 'PENDING'}
            </span>
          </div>
        </div>

        {/* Cinematic emergency synchronization bypass action */}
        <button
          onClick={() => {
            console.warn("[Vaelor Watchdog Bypass] User manually bypassed cloud sync ingress blocks. Deploying local memory cache.");
            setFirebaseChecked(true);
          }}
          className="px-5 py-3 rounded-2xl border border-white/5 hover:border-white/10 hover:bg-white/5 active:scale-[0.98] transition-all text-[8px] font-mono tracking-[0.2em] font-light text-zinc-500 hover:text-zinc-300 uppercase select-none cursor-pointer"
          id="btn-bypass-loading-sync"
        >
          Bypass Telemetry Sync
        </button>
      </div>
    );
  }

  return (
    <div className="w-full h-full relative overflow-hidden bg-zinc-950 font-sans">
      <AnimatePresence mode="wait">
        <motion.div key={appTransitionKey} className="w-full h-full">
          <Routes location={location}>
            {/* Core Onboarding Sequence Routes */}
            <Route path="/" element={
              <motion.div key="welcome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full">
                <WelcomeScreen 
                  onStart={() => {
                    // Start fresh: wipe temporary credentials and reset React memory state to onboarding cleanly
                    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
                    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
                    localStorage.removeItem("vaelor_session_active");
                    localStorage.removeItem("hasCompletedOnboarding");
                    localStorage.removeItem("hasCreatedProfile");
                    setAnswers(null);
                    setAiAnalysis(null);
                    navigate('/intro');
                  }} 
                  onRestore={handleRestore}
                  hasSavedProfile={
                    CLOUD_SYNC_ENABLED 
                      ? (!!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS) && !!user && localStorage.getItem("vaelor_cache_owner_uid") === user.uid) 
                      : !!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS)
                  }
                  onGoogleSignIn={handleGoogleSignIn}
                  isAuthed={!CLOUD_SYNC_ENABLED || !!user}
                  autherName={user?.displayName || undefined}
                  isAuthLoading={isAuthLoading}
                  authError={authError}
                  onClearError={() => setAuthError(null)}
                  onLogout={handleLogout}
                />
              </motion.div>
            } />
            <Route path="/intro" element={
              <motion.div key="intro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full">
                <IntroSequenceScreen 
                  onComplete={() => {
                    localStorage.setItem("hasSeenIntro", "true");
                    navigate('/onboarding');
                  }} 
                  onSkip={() => {
                    localStorage.setItem("hasSeenIntro", "true");
                    navigate('/onboarding');
                  }} 
                />
              </motion.div>
            } />
            <Route path="/onboarding" element={
              <motion.div key="onboarding" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full">
                <OnboardingFlow onComplete={handleOnboardingComplete} onBackToWelcome={() => navigate('/')} />
              </motion.div>
            } />
            
            <Route path="/analyzing" element={
              <motion.div key="analyzing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full">
                <AnalysisScreen 
                  onComplete={() => {
                    localStorage.setItem("hasSeenIntro", "true");
                    localStorage.setItem("hasCompletedOnboarding", "true");
                    localStorage.setItem("hasCreatedProfile", "true");
                    navigate('/dashboard');
                  }} 
                  isReady={!isAnalyzing && aiAnalysis !== null} 
                />
              </motion.div>
            } />

            <Route path="/profile-setup" element={
              <motion.div key="profile-setup" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full">
                <AnalysisScreen 
                  onComplete={() => {
                    localStorage.setItem("hasSeenIntro", "true");
                    localStorage.setItem("hasCompletedOnboarding", "true");
                    localStorage.setItem("hasCreatedProfile", "true");
                    navigate('/dashboard');
                  }} 
                  isReady={!isAnalyzing && aiAnalysis !== null} 
                />
              </motion.div>
            } />

            {/* Standard Dashboard, Submenu Settings, Data and Custom Sub-Tabs Routes */}
            <Route path="/dashboard" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/progress" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/recovery" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/profile" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/settings" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/account" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/about" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/data" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/profile/edit" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/profile/intelligence" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/profile/logout_confirm" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/profile/settings" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/profile/account" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/profile/about" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />
            <Route path="/profile/data" element={<StandardAppScreen user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} isFallback={isFallback} onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} onDismissSyncError={dismissSyncError} />} />

            {/* Preview-Based Simulated Ecosystem Routes */}
            <Route path="/preview-dashboard" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-progress" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-recovery" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-profile" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-settings" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-account" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-about" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-data" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-profile/edit" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-profile/intelligence" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-profile/logout_confirm" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-profile/settings" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-profile/account" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-profile/about" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />
            <Route path="/preview-profile/data" element={<PreviewAppScreen onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
      <DevToggle />
      {isDevEnvironment && (
        <DebugConsole 
          renderCount={appRenderCount.current} 
          globalCalorieTarget={
            answers 
              ? calculatePhysiqueCore(
                  answers.weight,
                  answers.height,
                  answers.age,
                  answers.gender,
                  answers.activityLevel,
                  answers.bodyFatPercentage,
                  answers.goal,
                  answers.trainingExperience,
                  answers.desiredPhysiqueStyle,
                  answers.targetWeight,
                  answers.targetTimeline
                ).targetCalories
              : 0
          }
          authState={user ? `AUTHENTICATED (${user.email || user.uid})` : (CLOUD_SYNC_ENABLED ? "NOT_AUTHENTICATED (Cloud Sync Active)" : "AUTHENTICATED (Offline Mode)")}
          profileExists={answers !== null || !!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS)}
          onboardingStarted={localStorage.getItem("hasSeenIntro") === "true" || !!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS)}
          onboardingCompleted={(answers !== null && aiAnalysis !== null) || (!!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS) && !!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS))}
          calibrationComplete={aiAnalysis !== null || !!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS)}
          currentRoute={location.pathname}
          fsDocExists={fsDiagnostic.exists}
          fsProfileCompleted={fsDiagnostic.profileCompleted}
          fsHasAnswers={fsDiagnostic.hasAnswers}
          fsHasAnalysis={fsDiagnostic.hasAnalysis}
          fsLastWrite={fsDiagnostic.lastWrite}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LuxuryDeviceShell>
        <AppInner />
      </LuxuryDeviceShell>
    </BrowserRouter>
  );
}
