/**
 * Vaelor - Premium Physique Intelligence Platform
 * Entry React application orchestrator with robust navigation and routing.
 */

import { useState, useMemo, useRef, useEffect, Suspense, useCallback } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import LuxuryDeviceShell from "./components/LuxuryDeviceShell";
import WelcomeScreen from "./components/WelcomeScreen";
import { MainAppScreen } from "./components/MainAppScreen";
import { ScreenFallback } from "./components/ScreenFallback";
import ScreenErrorBoundary from "./components/ScreenErrorBoundary";
import { lazyWithRetry } from "./utils/lazyWithRetry";
// First-run-only + public flows are code-split out of the initial chunk.
// Returning users go straight to the dashboard and never fetch these.
const IntroSequenceScreen = lazyWithRetry(() => import("./components/IntroSequenceScreen"));
const OnboardingFlow = lazyWithRetry(() => import("./components/OnboardingFlow"));
const AnalysisScreen = lazyWithRetry(() => import("./components/AnalysisScreen"));
const LegalPage = lazyWithRetry(() => import("./components/Legal/LegalPage").then(m => ({ default: m.LegalPage })));
// Dev-only diagnostics tools — both already self-gate at runtime (DevToggle via
// import.meta.env.PROD, DebugConsole via the isDevEnvironment check below), but a
// static import still ships their code to every production user regardless. Lazy
// loading means real users never fetch this bundle at all.
const DevToggle = lazyWithRetry(() => import("./components/DevToggle").then(m => ({ default: m.DevToggle })));
const DebugConsole = lazyWithRetry(() => import("./components/DebugConsole").then(m => ({ default: m.DebugConsole })));
import { BACKGROUND, TEXT, COLOR } from "./styles/colors";
import { RADIUS } from "./styles/radii";
import { FONT } from "./styles/typography";
import { runPhysiqueCore, generatePhysiqueReportFallback } from "./utils/bioCalculators";
import { OnboardingAnswers, GeminiAnalysisPayload, FoodLog, SleepLog, WeightLog, WorkoutLog, WeeklySnapshot, SubscriptionState } from "./types";
import { LOCAL_STORAGE_KEYS, loadFoodLogs, loadSleepLogs, loadWeightLogs, loadWorkoutLogs, saveFoodLogs, saveSleepLogs, saveWeightLogs, saveWorkoutLogs, mergeLogs, addToDeletedLogs, loadDeletedLogIds, loadWeeklySnapshots, saveWeeklySnapshots, safeSetItem, setStorageFailureHandler } from "./utils/storageSync";
import { executeReconnectSync, getWeeklySnapshotUniqueKey } from "./utils/reconcileSync";
import {
  MealTemplate, loadTemplates, loadCachedTemplates, saveTemplate, saveTemplates,
  markTemplateDeletedLocally, removeTombstone, mergeTemplates, validateTemplates,
} from "./utils/templates";
import {
  WorkoutTemplate, loadWorkoutTemplates, loadCachedWorkoutTemplates, saveWorkoutTemplate, saveWorkoutTemplates,
  mergeWorkoutTemplates, validateWorkoutTemplates, markWorkoutTemplateDeletedLocally, removeWorkoutTombstone,
  WORKOUT_TEMPLATES_KEY,
} from "./utils/workoutTemplates";
import { RECENT_FOODS_KEY } from "./utils/recentFoods";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { Capacitor } from "@capacitor/core";
import { computeRecoveryData, computeAdaptiveTargetReview, computeTopActionFacts } from "./utils/recoveryEngine";
import { computeWeeklyTrainingSummary } from "./utils/trainingEngine";
import { getAdherenceDateStr, getAdherenceDate, resolveAdherenceDay, isLogOnAdherenceDay } from "./utils/timeTracker";
import { getCompletedCalendarWeeks } from "./utils/calendarWeek";
import { DailySleepCheckInModal } from "./components/DailySleepCheckInModal";
import { initAppBootReminders } from "./utils/notificationEngine";
import { clearHealthDataConsent, saveHealthDataConsent, createHealthDataConsentRecord, isHealthConsentActive } from "./utils/consent";
import {
  db,
  auth,
  ensureFirestoreReady,
  loginWithGoogle,
  restoreNativeAuthSession,
  logoutUser, 
  syncUserOnLogin, 
  updateOnboardingProfile,
  fetchUserFoodLogs,
  fetchUserSleepLogs,
  fetchUserWeightLogs,
  fetchUserWorkoutLogs,
  saveUserFoodLog,
  saveUserSleepLog,
  saveUserWeightLog,
  saveUserWorkoutLog,
  deleteUserWeightLog,
  deleteUserSleepLog,
  deleteUserFoodLog,
  deleteUserWorkoutLog,
  eraseUserCloudData,
  deleteUserAccountData,
  deleteCurrentAuthUser,
  reauthenticateWithGoogle,
  fetchUserTemplates,
  saveUserTemplate,
  deleteUserTemplate,
  fetchUserWorkoutTemplates,
  saveUserWorkoutTemplate,
  deleteUserWorkoutTemplate,
  updateSubscriptionState,
  claimTrialForEmail,
  fetchUserWeeklySnapshots,
  saveUserWeeklySnapshots,
  isFirebaseSetupPlaceholder,
  CLOUD_SYNC_ENABLED
} from "./utils/firebase";
import { dispatchBackHandler } from "./utils/backButtonRegistry";
import { startVaelorPlusTrial, isPremiumAccess, shouldShowTrialExpiryScreen, toPersistableSubscriptionPatch } from "./utils/subscription";
import { tryConsumeUsage } from "./utils/usageLimits";
import { initRevenueCat, logInRevenueCat, logOutRevenueCat, onCustomerInfoChange, getCurrentCustomerInfo, mapCustomerInfoToSubscriptionState, getCachedPaidEntitlementVerification } from "./utils/revenuecat";
import type { CustomerInfo } from "@revenuecat/purchases-capacitor";
import TrialActivationScreen from "./components/TrialActivationScreen";
import TrialExpiryScreen from "./components/TrialExpiryScreen";
import { UsageLimitSheet } from "./components/UsageLimitSheet";

/**
 * Parse a raw localStorage string into JSON, returning null on absence OR
 * corruption instead of throwing. A corrupted cache key (e.g. a write truncated
 * by a mid-write crash) must never abort a larger flow that reads several keys —
 * it should degrade to "this key is missing" and let the caller recover.
 */
function parseJsonSafe<T = any>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

interface StandardAppScreenProps {
  user: FirebaseUser | null;
  answers: OnboardingAnswers | null;
  aiAnalysis: GeminiAnalysisPayload | null;
  onLogout: () => void;
  onReset: () => void;
  onEraseAllData: () => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onUpdateAnswers: (updates: Partial<OnboardingAnswers>) => void;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  snapshots: WeeklySnapshot[];
  onAddFoodLog: (log: FoodLog) => void;
  onAddSleepLog: (log: SleepLog) => void;
  onAddWeightLog: (log: WeightLog) => void;
  onDeleteWeightLog: (id: string) => void;
  onDeleteSleepLog: (id: string) => void;
  onDeleteFoodLog: (id: string) => void;
  templates: MealTemplate[];
  onAddTemplate: (template: MealTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  workoutLogs: WorkoutLog[];
  workoutTemplates: WorkoutTemplate[];
  onAddWorkoutLog: (log: WorkoutLog) => void;
  onAddWorkoutTemplate: (template: WorkoutTemplate) => void;
  onDeleteWorkoutLog: (id: string) => void;
  onDeleteWorkoutTemplate: (id: string) => void;
  onGoogleSignIn?: () => Promise<boolean>;
  /** Non-null when a Firestore write has failed. Shown as a dismissible banner. */
  syncError: string | null;
  onDismissSyncError: () => void;
  subscriptionState?: SubscriptionState | null;
  foodLogLimitReached?: boolean;
  onDismissFoodLogLimit?: () => void;
  onEntitlementChange?: (info: CustomerInfo) => void | Promise<void>;
  showSyncError?: (msg: string) => void;
  onRefresh?: () => Promise<void> | void;
}

function StandardAppScreen({
  user,
  answers,
  aiAnalysis,
  onLogout,
  onReset: _onReset,
  onEraseAllData,
  onDeleteAccount,
  onUpdateAnswers,
  foodLogs,
  sleepLogs,
  weightLogs,
  snapshots,
  onAddFoodLog,
  onAddSleepLog,
  onAddWeightLog,
  onDeleteWeightLog,
  onDeleteSleepLog,
  onDeleteFoodLog,
  templates,
  onAddTemplate,
  onDeleteTemplate,
  workoutLogs,
  workoutTemplates,
  onAddWorkoutLog,
  onAddWorkoutTemplate,
  onDeleteWorkoutLog,
  onDeleteWorkoutTemplate,
  subscriptionState,
  onGoogleSignIn,
  syncError,
  onDismissSyncError,
  foodLogLimitReached,
  onDismissFoodLogLimit,
  onEntitlementChange,
  showSyncError,
  onRefresh
}: StandardAppScreenProps) {
  const navigate = useNavigate();
  const isLoggedOut = localStorage.getItem("vaelor_session_active") === "false";
  
  const currentAdherenceDay = getAdherenceDateStr();
  const hasLoggedSleepToday = useMemo(() => {
    return sleepLogs.some(s => isLogOnAdherenceDay(s, Date.now()));
  }, [sleepLogs]);

  const dismissalKey = `vaelor_sleep_checkin_dismissed_${user?.uid || 'local'}_${currentAdherenceDay}`;
  const [isCheckInDismissed, setIsCheckInDismissed] = useState<boolean>(() => {
    return localStorage.getItem(dismissalKey) === "true";
  });

  useEffect(() => {
    setIsCheckInDismissed(localStorage.getItem(dismissalKey) === "true");
  }, [dismissalKey]);

  const handleDismissCheckIn = () => {
    safeSetItem(dismissalKey, "true");
    setIsCheckInDismissed(true);
  };

  const handleSaveCheckIn = async (log: SleepLog) => {
    handleDismissCheckIn();
    await onAddSleepLog(log);
  };
  
  if (isLoggedOut) {
    return <Navigate to="/" replace />;
  }

  if (!answers || !aiAnalysis) {
    return (
      <div className={`w-full h-full flex flex-col justify-center items-center ${BACKGROUND.canvas} text-center p-8 relative overflow-hidden ${FONT.body}`}>
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-500/10 to-transparent animate-pulse" />
        <div className="absolute -top-[10%] left-1/2 -translate-x-1/2 w-64 h-64 bg-emerald-500/[0.01] rounded-full blur-3xl opacity-50" />
        <div className="h-16 w-16 mb-4 flex flex-col items-center justify-center relative select-none">
          <img src="/vaelor-logo.png" alt="Vaelor" className="w-12 h-12 object-contain animate-pulse opacity-50 theme-invertible-logo" />
        </div>
        <div className={`text-xs font-sans tracking-[0.4em] ${TEXT.disabled} uppercase mb-1`}>
          Synchronizing Profile
        </div>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full relative">
      {/* Every main-app route renders through here. Unlike the onboarding routes
          (each individually wrapped), these had NO route-level boundary, so a
          throw in the sync banner, UsageLimitSheet, or MainAppScreen's render-
          phase biomechanics useMemo would escape to the global boundary and
          white-screen the whole app instead of showing a recoverable per-screen
          fallback. This boundary closes that gap. */}
      <ScreenErrorBoundary screenName="app">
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
          <div className={`flex items-start gap-3 ${BACKGROUND.raisedBlur} border ${COLOR.warning.border} ${RADIUS.md} px-4 py-3 shadow-xl shadow-black/40 backdrop-blur-md`}>
            {/* Warning icon */}
            <div className="flex-shrink-0 mt-0.5">
              <svg className={`w-4 h-4 ${COLOR.warning.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              </svg>
            </div>
            {/* Message */}
            <div className="flex-1 min-w-0">
              <p className={`text-xs font-semibold ${COLOR.warning.text} tracking-wide uppercase mb-0.5`}>Cloud Sync Warning</p>
              <p className={`text-xs ${TEXT.secondary} leading-relaxed`}>{syncError}</p>
            </div>
            {/* Dismiss button */}
            <button
              id="sync-error-dismiss-btn"
              onClick={onDismissSyncError}
              className={`flex-shrink-0 ${TEXT.disabled} hover:${TEXT.secondary} transition-colors mt-0.5`}
              aria-label="Dismiss sync warning"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </motion.div>
      )}

      <UsageLimitSheet
        feature="foodLog"
        isOpen={!!foodLogLimitReached}
        onDismiss={() => onDismissFoodLogLimit?.()}
        onUnlock={() => {
          onDismissFoodLogLimit?.();
          navigate('/profile/premium');
        }}
      />

      {/* ── Daily Sleep Check-In Modal ──────────────────────────────────────
           Appears on the user's first app open of each adherence day when sleep
           has not yet been logged. Dismissible/skippable for the day.
      ────────────────────────────────────────────────────────────────────── */}
      {answers && !hasLoggedSleepToday && !isCheckInDismissed && (
        <DailySleepCheckInModal
          userName={answers.firstName || user?.displayName?.split(' ')[0]}
          onSave={handleSaveCheckIn}
          onDismiss={handleDismissCheckIn}
        />
      )}

      <MainAppScreen
        user={user}
        answers={answers}
        onReset={onLogout}
        onEraseAllData={onEraseAllData}
        onDeleteAccount={onDeleteAccount}
        onUpdateAnswers={onUpdateAnswers}
        foodLogs={foodLogs}
        sleepLogs={sleepLogs}
        weightLogs={weightLogs}
        snapshots={snapshots}
        onAddFoodLog={onAddFoodLog}
        onAddSleepLog={onAddSleepLog}
        onAddWeightLog={onAddWeightLog}
        onDeleteWeightLog={onDeleteWeightLog}
        onDeleteSleepLog={onDeleteSleepLog}
        onDeleteFoodLog={onDeleteFoodLog}
        templates={templates}
        onAddTemplate={onAddTemplate}
        onDeleteTemplate={onDeleteTemplate}
        workoutLogs={workoutLogs}
        workoutTemplates={workoutTemplates}
        onAddWorkoutLog={onAddWorkoutLog}
        onAddWorkoutTemplate={onAddWorkoutTemplate}
        onDeleteWorkoutLog={onDeleteWorkoutLog}
        onDeleteWorkoutTemplate={onDeleteWorkoutTemplate}
        onGoogleSignIn={onGoogleSignIn}
        subscriptionState={subscriptionState}
        onEntitlementChange={onEntitlementChange}
        showSyncError={showSyncError}
        onRefresh={onRefresh}
      />
      </ScreenErrorBoundary>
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
  onDeleteFoodLog: (id: string) => void;
  templates: MealTemplate[];
  onAddTemplate: (template: MealTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  workoutLogs: WorkoutLog[];
  workoutTemplates: WorkoutTemplate[];
  onAddWorkoutLog: (log: WorkoutLog) => void;
  onAddWorkoutTemplate: (template: WorkoutTemplate) => void;
  onDeleteWorkoutLog: (id: string) => void;
  onDeleteWorkoutTemplate: (id: string) => void;
  snapshots?: WeeklySnapshot[];
  showSyncError?: (msg: string) => void;
  onRefresh?: () => Promise<void> | void;
}

function PreviewAppScreen({
  onLogout,
  onReset: _onReset,
  snapshots,
  onEraseAllData,
  foodLogs,
  sleepLogs,
  weightLogs,
  onAddFoodLog,
  onAddSleepLog,
  onAddWeightLog,
  onDeleteWeightLog,
  onDeleteSleepLog,
  onDeleteFoodLog,
  templates,
  onAddTemplate,
  onDeleteTemplate,
  workoutLogs,
  workoutTemplates,
  onAddWorkoutLog,
  onAddWorkoutTemplate,
  onDeleteWorkoutLog,
  onDeleteWorkoutTemplate,
  showSyncError,
  onRefresh
}: PreviewAppScreenProps) {
  // mockAnswers is only ever needed on /preview-* QA routes — dynamic-imported here
  // so its (small) module never rides along in the eager production bundle for
  // real users. Resolves near-instantly since it's a tiny, dependency-free chunk.
  const [mockAnswers, setMockAnswers] = useState<OnboardingAnswers | null>(null);
  useEffect(() => {
    let cancelled = false;
    import("./utils/mockData").then((m) => { if (!cancelled) setMockAnswers(m.mockAnswers); });
    return () => { cancelled = true; };
  }, []);

  if (!mockAnswers) return null;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full font-sans">
      <MainAppScreen
        user={null}
        answers={mockAnswers}
        onReset={onLogout}
        onEraseAllData={onEraseAllData}
        onUpdateAnswers={() => {}}
        foodLogs={foodLogs} 
        sleepLogs={sleepLogs} 
        weightLogs={weightLogs} 
        onAddFoodLog={onAddFoodLog} 
        onAddSleepLog={onAddSleepLog} 
        onAddWeightLog={onAddWeightLog} 
        onDeleteWeightLog={onDeleteWeightLog} 
        onDeleteSleepLog={onDeleteSleepLog}
        onDeleteFoodLog={onDeleteFoodLog}
        templates={templates}
        onAddTemplate={onAddTemplate}
        onDeleteTemplate={onDeleteTemplate}
        workoutLogs={workoutLogs}
        workoutTemplates={workoutTemplates}
        onAddWorkoutLog={onAddWorkoutLog}
        onAddWorkoutTemplate={onAddWorkoutTemplate}
        onDeleteWorkoutLog={onDeleteWorkoutLog}
        onDeleteWorkoutTemplate={onDeleteWorkoutTemplate}
        snapshots={snapshots}
        subscriptionState={{ subscriptionTier: "premium", entitlementSource: "promo" }}
        showSyncError={showSyncError}
        onRefresh={onRefresh}
      />
    </motion.div>
  );
}

interface TrialActivationRouteProps {
  onStartTrial: () => Promise<void>;
  onContinue: () => void;
}

/**
 * Self-gating wrapper: grants the trial and shows the reveal exactly once per
 * account (hasSeenTrialActivation). A re-visit (e.g. back-button, or reaching
 * this route via "New Core Assessment" re-analysis) skips straight through —
 * the trial reveal never shows twice.
 */
function TrialActivationRoute({ onStartTrial, onContinue }: TrialActivationRouteProps) {
  const alreadySeen = localStorage.getItem("hasSeenTrialActivation") === "true";

  useEffect(() => {
    if (alreadySeen) {
      onContinue();
      return;
    }

    // Order matters. This used to set "hasSeenTrialActivation" FIRST and then
    // fire onStartTrial() without awaiting it: if the Firestore write failed
    // (offline, backgrounded, killed), the user was shown "your 45-day trial is
    // unlocked", never actually received it, and could never be granted it again
    // because the seen-flag already short-circuited this effect on every future
    // launch. Mark it seen only once the grant has actually been persisted.
    let cancelled = false;
    (async () => {
      try {
        await onStartTrial();
        if (!cancelled) safeSetItem("hasSeenTrialActivation", "true");
      } catch (err) {
        // Leave the flag unset so the next launch retries the grant rather than
        // silently stranding the user on the Free tier.
        console.error("[Vaelor Plus] Trial grant failed; will retry on next launch:", err);
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (alreadySeen) return null;

  return <TrialActivationScreen onContinue={onContinue} />;
}

interface TrialExpiryRouteProps {
  subscriptionState: SubscriptionState | null;
  onDismiss: () => Promise<void>;
  onGoToDashboard: () => void;
  onGoToVaelorPlus: () => void;
}

/**
 * Self-gating like TrialActivationRoute, but the "seen" flag lives in
 * SubscriptionState.hasSeenTrialExpiry (Firestore-backed), not localStorage —
 * this screen's condition depends on trialEndsAt vs. now, which a bare local
 * flag can't express. If the condition is no longer true (e.g. dismissed on
 * another device, or the account was never on a lapsed trial), skip straight
 * through — never shown to a long-time free user who never trialed.
 */
function TrialExpiryRoute({ subscriptionState, onDismiss, onGoToDashboard, onGoToVaelorPlus }: TrialExpiryRouteProps) {
  const shouldShow = shouldShowTrialExpiryScreen(subscriptionState);

  useEffect(() => {
    if (!shouldShow) onGoToDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShow]);

  if (!shouldShow) return null;

  return (
    <TrialExpiryScreen
      onSubscribe={async () => {
        await onDismiss();
        onGoToVaelorPlus();
      }}
      onContinueFree={async () => {
        await onDismiss();
        onGoToDashboard();
      }}
    />
  );
}

export type StartupLifecycleState =
  | "BOOT_LOADING"
  | "CACHED_READY"
  | "AUTHED_PROFILE_HYDRATING"
  | "AUTHED_READY"
  | "NEEDS_ONBOARDING"
  | "UNAUTHENTICATED";

function AppInner() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [firebaseChecked, setFirebaseChecked] = useState(false);

  const [startupState, setStartupState] = useState<StartupLifecycleState>(() => {
    const isLoggedOut = localStorage.getItem("vaelor_session_active") === "false";
    const hasCompleted = localStorage.getItem("hasCompletedOnboarding") === "true";
    const rawAnswers = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    const rawAnalysis = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    const hasValidAnswers = parseJsonSafe(rawAnswers) !== null;
    const hasValidAnalysis = parseJsonSafe(rawAnalysis) !== null;

    if (!isLoggedOut && hasCompleted && hasValidAnswers && hasValidAnalysis) {
      return "CACHED_READY";
    }
    return "BOOT_LOADING";
  });

  const [isVisualLoadingComplete, setIsVisualLoadingComplete] = useState<boolean>(false);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  // 1.2s clean branded startup presentation covering the auth / cache resolution transition
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisualLoadingComplete(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, []);
  const [authError, setAuthError] = useState<string | null>(null);

  // Non-null when a Firestore write has failed. Rendered as a dismissible banner
  // inside StandardAppScreen. Never blocks local operations — local data is always
  // committed before cloud writes are attempted.
  const [syncError, setSyncError] = useState<string | null>(null);
  // Ref to track the auto-dismiss timer so we can cancel it if the user closes
  // the banner manually before the timeout fires.
  const syncErrorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    setStorageFailureHandler(() => {
      showSyncError(
        "This device couldn't save your data locally (storage may be full). Your entries are still syncing to your account, but anything added while offline may be lost if you close the app."
      );
    });
    return () => setStorageFailureHandler(null);
  }, []);

  useEffect(() => {
    if (isFirebaseSetupPlaceholder) {
      setAuthError("Vaelor is running in offline mode — cloud sync is not configured. Your data is saved on this device. To enable Google sign-in and cloud sync, configure your Firebase credentials (VITE_FIREBASE_* environment variables).");
    }
  }, []);

  const [answers, setAnswers] = useState<OnboardingAnswers | null>(() => {
    const isLoggedOut = localStorage.getItem("vaelor_session_active") === "false";
    if (isLoggedOut) return null;
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    if (!local) return null;
    try {
      return JSON.parse(local);
    } catch (e) {
      console.error("Corrupted onboarding answers cache detected, clearing:", e);
      localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
      return null;
    }
  });

  const [aiAnalysis, setAiAnalysis] = useState<GeminiAnalysisPayload | null>(() => {
    const isLoggedOut = localStorage.getItem("vaelor_session_active") === "false";
    if (isLoggedOut) return null;
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    if (!local) return null;
    try {
      return JSON.parse(local);
    } catch (e) {
      console.error("Corrupted onboarding analysis cache detected, clearing:", e);
      localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
      return null;
    }
  });

  // Vaelor Plus entitlement — cached locally so the app doesn't flash "free" for
  // a real Plus user while Firestore is still loading. Always reconciled against
  // the user doc on login (see docData.subscriptionTier below); resolveEffectiveTier
  // (subscription.ts) is the only place that should ever interpret this value.
  const [subscriptionState, setSubscriptionState] = useState<SubscriptionState | null>(() => {
    const local = localStorage.getItem(LOCAL_STORAGE_KEYS.SUBSCRIPTION_STATE);
    if (!local) return null;
    try {
      return JSON.parse(local);
    } catch {
      localStorage.removeItem(LOCAL_STORAGE_KEYS.SUBSCRIPTION_STATE);
      return null;
    }
  });

  // Always-current mirror of subscriptionState for callbacks that outlive the
  // render they were created in. applyCustomerInfo is handed to RevenueCat's
  // onCustomerInfoChange listener exactly once at init, so reading
  // `subscriptionState` directly inside it would capture the value from that
  // first render forever.
  const subscriptionStateRef = useRef<SubscriptionState | null>(subscriptionState);
  subscriptionStateRef.current = subscriptionState;

  /**
   * Updates subscriptionState in React state + localStorage cache together.
   *
   * The persist deliberately runs OUTSIDE the state updater. React invokes
   * updater functions during the render phase (twice, under StrictMode in dev),
   * so a side effect in there runs more than once per commit — and a raw
   * setItem that throws (QuotaExceededError, storage-disabled WebView) would
   * propagate out of render rather than out of a handler, taking down the
   * screen via ScreenErrorBoundary at exactly the moment an entitlement is
   * being applied. safeSetItem never throws; a failed persist leaves React
   * state authoritative for the session.
   *
   * The ref is advanced by hand so two calls in the same tick (e.g. a purchase
   * and a customer-info event landing together) chain off each other instead of
   * the second one rebuilding from the pre-first-call render value.
   */
  const applySubscriptionState = (patch: Partial<SubscriptionState>) => {
    const next = { ...subscriptionStateRef.current, ...patch };
    subscriptionStateRef.current = next;
    setSubscriptionState(next);
    safeSetItem(LOCAL_STORAGE_KEYS.SUBSCRIPTION_STATE, JSON.stringify(next));
  };

  // Single funnel for every RevenueCat -> Vaelor entitlement update: the
  // customer-info listener, a successful purchase, a successful restore, and
  // the initial post-init fetch all route through here. Maps CustomerInfo to
  // our SubscriptionState, updates React state immediately (so gates unlock
  // without an app restart), then best-effort persists to Firestore.
  const applyCustomerInfo = async (info: CustomerInfo) => {
    // `previous` MUST be passed. Without it, every branch in
    // mapCustomerInfoToSubscriptionState that depends on the account's current
    // state is dead code — including the guard that protects a console-granted
    // 'promo' comp/QA account from being overwritten. RevenueCat legitimately
    // reports "no active entitlement" for a promo account (there is no store
    // purchase behind it), so the function fell through to
    // `{ entitlementSource: "none" }` and that got persisted to Firestore on
    // EVERY launch — silently erasing the promo grant minutes after it was set.
    // Confirmed on-device: the live user doc's entitlementSource had been
    // rewritten to "none" and RevenueCat reported zero entitlements.
    const patch = mapCustomerInfoToSubscriptionState(info, subscriptionStateRef.current);
    applySubscriptionState(patch);
    if (auth.currentUser) {
      try {
        // firestore.rules refuses to let the client write subscriptionTier:"premium"
        // or a store-backed entitlementSource (see the rules file's entitlement
        // trust-boundary comment) — a real purchase's patch always contains both.
        // Persist only what the rules actually allow; the un-sanitized patch above
        // already updated local state, so the UI shows Plus immediately regardless.
        await updateSubscriptionState(auth.currentUser.uid, toPersistableSubscriptionPatch(patch));
      } catch (err) {
        console.error("[Vaelor Plus] Failed to persist RevenueCat entitlement:", err);
        // Local entitlement already applied above, so the user keeps access this
        // session. But if this cloud mirror never lands, a reinstall / cache
        // clear would show them as free despite paying — surface it so they know
        // Restore Purchases is the recovery path.
        showSyncError("Your Vaelor Plus is active on this device, but syncing it to the cloud failed. If it doesn't appear on another device, use Restore Purchases.");
      }
    }
  };

  // Free-tier daily usage caps (food logging, barcode scanning). Rendered as a
  // global sheet (StandardAppScreen) rather than per-call-site, since
  // handleAddFoodLog is a single choke point reached from many different UI
  // entry points (manual modal, search, barcode result, meal templates).
  const [foodLogLimitReached, setFoodLogLimitReached] = useState(false);

  const [foodLogs, setFoodLogs] = useState<FoodLog[]>(() => loadFoodLogs() ?? []);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>(() => loadSleepLogs() ?? []);
  const [weightLogs, setWeightLogs] = useState<WeightLog[]>(() => loadWeightLogs() ?? []);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>(() => loadWorkoutLogs() ?? []);
  const [weeklySnapshots, setWeeklySnapshots] = useState<WeeklySnapshot[]>(() => loadWeeklySnapshots() ?? []);
  // Meal templates — App owns the state, Firestore sync, migration, merge and
  // deletion reconciliation. ProgressScreen is a UI-only consumer of this state.
  const [templates, setTemplates] = useState<MealTemplate[]>(() => loadTemplates() ?? []);
  // Workout templates — same ownership model as meal templates above, but
  // deliberately simpler sync (no delete flow exists yet, so no tombstone
  // reconciliation is needed — see docs/project/CLAUDE_MEMORY.md Session 8/9).
  const [workoutTemplates, setWorkoutTemplates] = useState<WorkoutTemplate[]>(() => loadWorkoutTemplates() ?? []);
  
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

  // Diagnostic fetcher — dev/preview only. Gated behind !PROD so production
  // never issues the 5s Firestore diagnostics poll (the DebugConsole it feeds
  // is itself dev-only). import.meta.env.PROD is a compile-time constant, so in
  // production builds this entire effect body is dead-code-eliminated.
  useEffect(() => {
    if (user && CLOUD_SYNC_ENABLED && !import.meta.env.PROD) {
      const fetchDiagnostics = async () => {
        try {
          // ensureFirestoreReady (not a bare firebase/firestore import) so `db`
          // is guaranteed initialized here even if this dev-only diagnostics
          // effect happens to run before the login sync has triggered the
          // lazy Firestore load. Dead-code-eliminated in production regardless.
          const { doc, getDoc } = await ensureFirestoreReady();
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
          // This panel exists to diagnose Firestore problems, so discarding the
          // reason defeats its purpose — "ERROR / Failed to read" tells you
          // something broke but never what. The UI text is unchanged; the cause
          // now reaches the console instead of vanishing.
          console.error("[fsDiagnostic] profile read failed", e);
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
      const biomechanicsResult = runPhysiqueCore(answers);
      const fallbackAnalysis = generatePhysiqueReportFallback(answers, biomechanicsResult);
      setAiAnalysis(fallbackAnalysis);
      safeSetItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS, JSON.stringify(fallbackAnalysis));

      if (auth.currentUser) {
        safeSetItem("vaelor_cache_owner_uid", auth.currentUser.uid);
        if (auth.currentUser.email) {
          safeSetItem("vaelor_cache_owner_email", auth.currentUser.email);
        }
      }

      if (auth.currentUser && CLOUD_SYNC_ENABLED) {
        updateOnboardingProfile(auth.currentUser.uid, answers, fallbackAnalysis)
          .then(() => console.log("[Vaelor Watchdog] Auto-regenerated baseline synchronized to Firestore."))
          .catch(err => {
            console.error("[Vaelor Watchdog] Auto-regenerate profile sync failed:", err);
            showSyncError("Profile regenerated locally but could not sync to cloud. Your data is safe.");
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

    if (Capacitor.isNativePlatform()) {
      restoreNativeAuthSession().catch((err) => {
        console.warn("[Vaelor Auth] Native auth restoration failed on launch:", err);
      });
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      console.log("[Vaelor Diagnostic Sync] onAuthStateChanged callback processing started.");
      if (firebaseUser) {
        setUser(firebaseUser);

        // Configure RevenueCat once, tied to the authenticated uid — never
        // before auth (per requirement). Then register the customer-info
        // listener and pull current entitlement so a returning paid user is
        // recognized on launch, not only after a live purchase this session.
        if (!revenueCatInitRef.current) {
          revenueCatInitRef.current = true;
          initRevenueCat(firebaseUser.uid).then(async () => {
            onCustomerInfoChange(applyCustomerInfo);
            const info = await getCurrentCustomerInfo();
            if (info) applyCustomerInfo(info);
          });
        } else {
          // Already configured earlier this session. RevenueCat's configure() is
          // one-shot, so a DIFFERENT account signing in without an app reload must
          // re-point the SDK's appUserID via logIn — otherwise the new user
          // inherits the previous user's entitlement and any purchase is
          // misattributed. logInRevenueCat no-ops until the SDK is configured.
          logInRevenueCat(firebaseUser.uid).then(async () => {
            const info = await getCurrentCustomerInfo();
            if (info) applyCustomerInfo(info);
          });
        }

        setIsAuthLoading(true);
        setSyncStatus(prev => ({ ...prev, auth: "OK" }));
        if (import.meta.env.DEV) {
          console.log("[Vaelor Diagnostic Sync] auth resolved: authenticated profile found (", firebaseUser.email || firebaseUser.uid, ")");
        }
        
        try {
          // Verify firestore connected state
          setSyncStatus(prev => ({ ...prev, firestore: "CONNECTING" }));
          console.log("[Vaelor Diagnostic Sync] firestore connected checkpoint initialized.");
          
          setSyncStatus(prev => ({ ...prev, firestore: "OK", profile: "FETCHING" }));
          if (import.meta.env.DEV) {
            console.log("[Vaelor Diagnostic Sync] profile fetch started for user: ", firebaseUser.uid);
          }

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
            // Safe parse: a corrupted onboarding key must NOT throw here — that
            // would jump to the outer catch and skip the log fetch/merge/UPLOAD
            // block below, silently stranding offline-created logs. Degrade to
            // null (treated as "no local backup") and let the Firestore fetch or
            // the watchdog auto-calibrator recover.
            const currentAnswersStr = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
            const currentAnalysisStr = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
            backupAnswers = parseJsonSafe(currentAnswersStr);
            backupAnalysis = parseJsonSafe(currentAnalysisStr);

            // Stamp the owner UID immediately so future logins pass the ownership check.
            // For returning authenticated users this is a no-op; for guest promotions it locks
            // the cache to the newly-authenticated account before any Firestore fetch begins.
            safeSetItem("vaelor_cache_owner_uid", firebaseUser.uid);
            if (firebaseUser.email) {
              safeSetItem("vaelor_cache_owner_email", firebaseUser.email);
            }
            if (isGuestPromotion) {
              console.log("[Vaelor Auth Cache] Guest session promoted to authenticated account. Local cache preserved and stamped with new UID.");
            }
            // For returning users with a verified local profile, unblock auth/readiness immediately
            // so the dashboard renders while cloud sync and reconciliation continue in the background.
            if (backupAnswers && backupAnalysis) {
              setStartupState("AUTHED_READY");
              setFirebaseChecked(true);
              setIsAuthLoading(false);
            } else {
              setStartupState("AUTHED_PROFILE_HYDRATING");
            }
          } else {
            console.warn("[Vaelor Auth Cache] Stored UID mismatch detected (account switch). Wiping stale onboarding cache to prevent cross-account data leak.");
            // Do not hydrate stale data across accounts
            setAnswers(null);
            setAiAnalysis(null);
            setFoodLogs([]);
            setSleepLogs([]);
            setWeightLogs([]);
            setWorkoutLogs([]);
            setWeeklySnapshots([]);
            setTemplates([]);
            setWorkoutTemplates([]);
            // Entitlement is per-account: a premium/trial cached for account A
            // must not leak onto account B on a shared device (would unlock Plus
            // until the Firestore fetch reconciles, or indefinitely if it stalls).
            setSubscriptionState(null);

            // Clear stale onboarding and log caches
            localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.WORKOUT_LOGS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.JOURNEY_START);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.SUBSCRIPTION_STATE);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.USAGE_REFERENCE_TIMEZONE);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT);
            clearHealthDataConsent();
            localStorage.removeItem("vaelor_meal_templates");
            localStorage.removeItem(WORKOUT_TEMPLATES_KEY);
            localStorage.removeItem(RECENT_FOODS_KEY);
            localStorage.removeItem("vaelor_cache_owner_uid");
            localStorage.removeItem("vaelor_cache_owner_email");
            localStorage.removeItem("hasSeenIntro");
            localStorage.removeItem("hasCompletedOnboarding");
            localStorage.removeItem("hasCreatedProfile");
            safeSetItem("vaelor_session_active", "false");
          }

          // Fetch synced profile doc with safe watchdog timeout.
          //
          // `profileFetchTimedOut` matters far beyond diagnostics: on the fallback
          // path docData is synthesised from THIS DEVICE's local backups, so on a
          // fresh install (where both backups are null) it reports
          // profileCompleted:false even though a complete profile exists in
          // Firestore. The route guard then walks the user through onboarding
          // again, and finishing it overwrites their real profile wholesale.
          // Anything downstream that could destroy or clear profile data must
          // therefore check this flag first.
          let profileFetchTimedOut = false;
          const buildFallbackDoc = () => ({
            uid: firebaseUser.uid,
            name: firebaseUser.displayName || "Elite Athlete",
            email: firebaseUser.email || "",
            // Empty on the timeout-fallback path so it is NOT used to seed
            // JOURNEY_START (see below). "now" here would restart the weekly-report
            // cadence on a new device whenever the profile fetch times out; instead
            // the journey start falls back to the earliest local log timestamp.
            createdAt: "",
            profileCompleted: backupAnswers !== null,
            onboardingAnswers: backupAnswers,
            onboardingAnalysis: backupAnalysis || null,
            subscriptionTier: "free" as const,
            // Synthesised locally on timeout — never treat as the cloud's answer.
            __profileReadAuthoritative: false
          });

          // 3.5s is aggressive for a cold start on mobile data (the log fetches
          // next to this already use 5s). Give the profile — the one fetch whose
          // failure can cost the user their data — a longer first window.
          let docData = await withTimeout(
            syncUserOnLogin(firebaseUser, backupAnswers, backupAnalysis),
            8000,
            "syncUserOnLogin",
            buildFallbackDoc(),
            () => {
              profileFetchTimedOut = true;
              setSyncStatus(prev => ({ ...prev, firestore: "TIMEOUT", profile: "DOMESTIC_BACKUP" }));
            }
          );

          // Worst case: timed out AND this device has no local profile to fall
          // back on. Proceeding here is what strands a real user in re-onboarding,
          // so make one more attempt with a much longer window before accepting
          // "this account has no profile".
          if (profileFetchTimedOut && !backupAnswers) {
            console.warn("[Vaelor Profile Sync] First attempt timed out with no local backup — retrying before assuming a new account.");
            profileFetchTimedOut = false;
            docData = await withTimeout(
              syncUserOnLogin(firebaseUser, backupAnswers, backupAnalysis),
              20000,
              "syncUserOnLogin:retry",
              buildFallbackDoc(),
              () => {
                profileFetchTimedOut = true;
                setSyncStatus(prev => ({ ...prev, firestore: "TIMEOUT", profile: "DOMESTIC_BACKUP" }));
              }
            );
          }
          
          if (docData.createdAt && !localStorage.getItem(LOCAL_STORAGE_KEYS.JOURNEY_START)) {
            const parsedTs = Date.parse(docData.createdAt);
            if (!isNaN(parsedTs)) {
              safeSetItem(LOCAL_STORAGE_KEYS.JOURNEY_START, parsedTs.toString());
            }
          }

          setSyncStatus(prev => ({ 
            ...prev, 
            profile: "OK",
            onboarding: "LOADING" 
          }));
          console.log("[Vaelor Diagnostic Sync] profile fetch completed. syncAnswersExists:", !!docData.onboardingAnswers);

          if (docData.onboardingAnswers) {
            setAnswers(docData.onboardingAnswers);
            safeSetItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS, JSON.stringify(docData.onboardingAnswers));
            safeSetItem("vaelor_cache_owner_uid", firebaseUser.uid);
            if (firebaseUser.email) {
              safeSetItem("vaelor_cache_owner_email", firebaseUser.email);
            }
          }
          if (docData.onboardingAnalysis) {
            setAiAnalysis(docData.onboardingAnalysis);
            safeSetItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS, JSON.stringify(docData.onboardingAnalysis));
            safeSetItem("vaelor_cache_owner_uid", firebaseUser.uid);
            if (firebaseUser.email) {
              safeSetItem("vaelor_cache_owner_email", firebaseUser.email);
            }
          }

          // Cloud says this account has no profile, and we actually reached the
          // cloud to hear it. Previously there was no else-branch at all, so an
          // interrupted "Erase All Data" / "Delete Account" left the wiped
          // profile sitting in React state and localStorage — the app kept
          // routing into the dashboard showing data the user had just confirmed
          // deleting, and the log reconciler then re-uploaded the surviving local
          // logs, silently undoing the erasure.
          //
          // Strictly gated on !profileFetchTimedOut: on the fallback path docData
          // is synthesised from local backups, so treating its empty profile as
          // authoritative would delete a good local profile on a flaky network.
          //
          // WHY THIS NO LONGER DELETES ANYTHING — confirmed on-device by dumping
          // the live document (adb logcat + the Profile Diag warn in firebase.ts):
          // the signed-in account's users/{uid} doc had been reduced to a 2-field
          // stub, keys=["entitlementSource","referenceTimeZone"] — both of which
          // are written by { merge: true } calls, i.e. what remains after a doc is
          // deleted and then partially re-created. The onboarding profile was NOT
          // in the cloud at all, so "cloud is empty" was TRUE, authoritative, and
          // yet completely the wrong thing to act on: localStorage held the user's
          // ONLY surviving copy, and this branch deleted it on every single cold
          // launch, dropping a fully-onboarded user onto "Begin Onboarding UI".
          //
          // The cloud being empty while local has a complete profile means the
          // CLOUD is the damaged side. Heal upward instead of destroying downward.
          // A wipe now requires positive proof the user actually asked to erase —
          // the erase/delete flows set vaelor_erase_in_progress before touching
          // anything and clear it on success, so an interrupted erase (the case
          // this branch originally existed for) still reconciles correctly.
          const eraseWasInterrupted = localStorage.getItem("vaelor_erase_in_progress") === "1";
          const cloudProfileEmpty =
            docData.__profileReadAuthoritative && !profileFetchTimedOut &&
            !docData.onboardingAnswers && !docData.onboardingAnalysis;

          if (cloudProfileEmpty && eraseWasInterrupted) {
            console.warn("[Vaelor Profile Sync] Cloud profile is empty and an erase was in progress — completing that erase locally.");
            setAnswers(null);
            setAiAnalysis(null);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
            localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
            localStorage.removeItem("hasCompletedOnboarding");
            localStorage.removeItem("hasCreatedProfile");
            localStorage.removeItem("vaelor_erase_in_progress");
          } else if (cloudProfileEmpty && backupAnswers && backupAnalysis) {
            // Self-heal: local is intact, cloud is not. Restore the cloud from
            // local and keep the user signed in and onboarded.
            console.warn("[Vaelor Profile Sync] Cloud profile is missing but this device holds a complete profile — restoring the cloud copy from local.");
            setAnswers(backupAnswers);
            setAiAnalysis(backupAnalysis);
            try {
              await updateOnboardingProfile(firebaseUser.uid, backupAnswers, backupAnalysis);
              console.warn("[Vaelor Profile Sync] Cloud profile successfully restored from this device.");
            } catch (healErr) {
              // Non-fatal: the user keeps working from local this session and the
              // next launch will try again.
              console.error("[Vaelor Profile Sync] Failed to restore cloud profile from local:", healErr);
            }
          }

          // CONFIRMED ROOT CAUSE of premium accounts intermittently appearing free
          // with no change ever made in Firestore: on the timeout-fallback path,
          // docData.subscriptionTier is buildFallbackDoc()'s hardcoded "free" —
          // there is no local subscription backup to fall back to the way
          // onboardingAnswers/onboardingAnalysis have one. applySubscriptionState
          // merges via {...prev, ...patch}, and an explicit key in patch (even
          // "free") always wins over prev, so a single slow cold start was enough
          // to overwrite a real premium/trial tier for that session — invisible in
          // Firestore because nothing was ever written back, only the in-memory +
          // localStorage cache was clobbered. `subscriptionState`'s initial value
          // (line ~558) is lazily read from that same localStorage cache, i.e. the
          // last known-good tier, so on a timeout the correct move is to leave it
          // alone rather than overwrite it with a guess.
          // The timeout flag alone was an INCOMPLETE fix (see the profile branch
          // above for the full explanation): a cache-served read resolves fast,
          // so profileFetchTimedOut stays false, yet its subscriptionTier is the
          // synthesised DEFAULT_TIER "free" — which is precisely how a real
          // premium account intermittently rendered as free with nothing ever
          // having changed in Firestore. Require an authoritative server read
          // before believing ANY tier value.
          if (!profileFetchTimedOut && docData.__profileReadAuthoritative) {
            applySubscriptionState({
              subscriptionTier: docData.subscriptionTier,
              trialStartedAt: docData.trialStartedAt,
              trialEndsAt: docData.trialEndsAt,
              entitlementSource: docData.entitlementSource,
              hasUsedTrial: docData.hasUsedTrial,
              hasSeenTrialExpiry: docData.hasSeenTrialExpiry,
            });
          } else {
            console.warn("[Vaelor Plus] Profile read was not authoritative (timed out, or served from Firestore's local cache) — preserving last-known subscription state instead of overwriting it with a synthesised default.");
          }

          // Cache the account's usage-cap reference timezone locally so
          // usageLimits.ts can read it synchronously (see its module doc).
          if (docData.referenceTimeZone) {
            safeSetItem(LOCAL_STORAGE_KEYS.USAGE_REFERENCE_TIMEZONE, docData.referenceTimeZone);
          }

          // Secure immediate sync of active flow parameters to prevent mismatch splits
          const hasFullyCalibratedSystem = !!docData.onboardingAnswers && !!docData.onboardingAnalysis;
          if (hasFullyCalibratedSystem) {
            safeSetItem("hasSeenIntro", "true");
            safeSetItem("hasCompletedOnboarding", "true");
            safeSetItem("hasCreatedProfile", "true");
            safeSetItem("vaelor_session_active", "true");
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

          // True only while THIS callback's user is still the signed-in user.
          // Guards every commit below so a slow callback for account A that
          // resolves after account B has signed in can't overwrite B's state.
          const isStillActiveUser = () => auth.currentUser?.uid === firebaseUser.uid;

          // 5s (was 2s): the fallback on timeout is an empty array, and the merge
          // below unions it with local — so a premature timeout on a merely-slow
          // (not failed) network silently drops real cloud logs made on another
          // device for the whole session and re-uploads local ones needlessly.
          // A genuinely offline fetch still resolves fast (fetchUser*Logs catches
          // and returns []), so this only extends patience for slow networks.
          //
          // allSettled (not all): withTimeout only guards against a slow promise —
          // a promise that actually REJECTS (a real Firestore error, e.g. a
          // permission/config issue on one collection) passes the rejection
          // through untouched. With Promise.all, one rejected fetch would abort
          // the whole batch, skipping the merge/commit below for every collection
          // — including ones that fetched successfully — and silently drop them
          // from the UI even though they're intact in Firestore. Each collection
          // must fail independently.
          const [foodResult, sleepResult, weightResult, workoutResult] = await Promise.allSettled([
            withTimeout(fetchUserFoodLogs(firebaseUser.uid), 5000, "fetchUserFoodLogs", [], timeoutHandler),
            withTimeout(fetchUserSleepLogs(firebaseUser.uid), 5000, "fetchUserSleepLogs", [], timeoutHandler),
            withTimeout(fetchUserWeightLogs(firebaseUser.uid), 5000, "fetchUserWeightLogs", [], timeoutHandler),
            withTimeout(fetchUserWorkoutLogs(firebaseUser.uid), 5000, "fetchUserWorkoutLogs", [], timeoutHandler)
          ]);

          if (foodResult.status === "rejected") console.error("[Vaelor Log Sync] Food log fetch failed:", foodResult.reason);
          if (sleepResult.status === "rejected") console.error("[Vaelor Log Sync] Sleep log fetch failed:", sleepResult.reason);
          if (weightResult.status === "rejected") console.error("[Vaelor Log Sync] Weight log fetch failed:", weightResult.reason);
          if (workoutResult.status === "rejected") console.error("[Vaelor Log Sync] Workout log fetch failed:", workoutResult.reason);

          const fLogs = foodResult.status === "fulfilled" ? foodResult.value : [];
          const sLogs = sleepResult.status === "fulfilled" ? sleepResult.value : [];
          const wLogs = weightResult.status === "fulfilled" ? weightResult.value : [];
          const workoutFetchedLogs = workoutResult.status === "fulfilled" ? workoutResult.value : [];

          // Read current local logs directly from localStorage at merge time.
          // This avoids the stale-closure problem: the React state variables
          // (foodLogs, sleepLogs, weightLogs) captured by this useEffect closure
          // reflect the values at mount time and may not include logs added while
          // the async Firestore fetch was in-flight.
          const localFood   = loadFoodLogs();
          const localSleep  = loadSleepLogs();
          const localWeight = loadWeightLogs();
          const localWorkout = loadWorkoutLogs();

          if (localFood === null) console.warn("[Vaelor Log Sync] Failed to read food logs.");
          if (localSleep === null) console.warn("[Vaelor Log Sync] Failed to read sleep logs.");
          if (localWeight === null) console.warn("[Vaelor Log Sync] Failed to read weight logs.");
          if (localWorkout === null) console.warn("[Vaelor Log Sync] Failed to read workout logs.");

          const mergedFood   = localFood !== null ? mergeLogs(localFood,   fLogs) : fLogs;
          const mergedSleep  = localSleep !== null ? mergeLogs(localSleep,  sLogs) : sLogs;
          const mergedWeight = localWeight !== null ? mergeLogs(localWeight, wLogs) : wLogs;
          const mergedWorkout = localWorkout !== null ? mergeLogs(localWorkout, workoutFetchedLogs) : workoutFetchedLogs;

          if (isStillActiveUser() && localFood !== null && localSleep !== null && localWeight !== null && localWorkout !== null) {
            setFoodLogs(mergedFood);
            setSleepLogs(mergedSleep);
            setWeightLogs(mergedWeight);
            setWorkoutLogs(mergedWorkout);
            saveFoodLogs(mergedFood);
            saveSleepLogs(mergedSleep);
            saveWeightLogs(mergedWeight);
            saveWorkoutLogs(mergedWorkout);
          } else if (!isStillActiveUser()) {
            console.warn("[Vaelor Log Sync] Active user changed during log fetch — skipping commit to avoid cross-account overwrite.");
          }

          // ─── Weekly snapshot hydration ───────────────────────────────────────
          // Restores report history on a reinstall / new device. Merged by
          // unique snapshot key (cw-YYYY-Www for version 2, v1-weekNumber for legacy),
          // cloud losing to local on a collision since the local copy was generated
          // from this device's own full log history.
          //
          // A null return means the FETCH FAILED — distinct from [] meaning
          // "genuinely none". Treating those the same would blank a user's whole
          // report history on a transient network error, so null is a no-op.
          try {
            const cloudSnapshots = await fetchUserWeeklySnapshots(firebaseUser.uid);
            if (cloudSnapshots && isStillActiveUser()) {
              const localSnapshots = loadWeeklySnapshots();
              let mergedSnapshots = cloudSnapshots;

              if (localSnapshots !== null) {
                const byKey = new Map<string, WeeklySnapshot>();
                for (const snap of cloudSnapshots) byKey.set(getWeeklySnapshotUniqueKey(snap), snap);
                for (const snap of localSnapshots) byKey.set(getWeeklySnapshotUniqueKey(snap), snap);
                mergedSnapshots = Array.from(byKey.values()).sort((a, b) => {
                  const aTime = a.weekStartTimestamp ?? a.timestamp;
                  const bTime = b.weekStartTimestamp ?? b.timestamp;
                  if (aTime !== bTime) return aTime - bTime;
                  return a.weekNumber - b.weekNumber;
                });
                setWeeklySnapshots(mergedSnapshots);
                saveWeeklySnapshots(mergedSnapshots);
              }

              // Push back any week the cloud is missing (generated offline, or
              // before snapshots had a cloud copy at all).
              const cloudKeys = new Set(cloudSnapshots.map(s => getWeeklySnapshotUniqueKey(s)));
              const missingInCloud = mergedSnapshots.filter(s => !cloudKeys.has(getWeeklySnapshotUniqueKey(s)));
              if (missingInCloud.length > 0) {
                saveUserWeeklySnapshots(firebaseUser.uid, missingInCloud).catch(err => {
                  console.error("[Vaelor Snapshots] Backfill push failed:", err);
                });
              }
            }
          } catch (err) {
            console.error("[Vaelor Snapshots] Cloud hydration failed (local copy retained):", err);
          }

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
            const cloudWorkoutIds = new Set(workoutFetchedLogs.map(l => l.id));

            const foodToUpload   = mergedFood.filter(l   => !cloudFoodIds.has(l.id));
            const sleepToUpload  = mergedSleep.filter(l  => !cloudSleepIds.has(l.id));
            const weightToUpload = mergedWeight.filter(l => !cloudWeightIds.has(l.id));
            const workoutToUpload = mergedWorkout.filter(l => !cloudWorkoutIds.has(l.id));

            const totalPending = foodToUpload.length + sleepToUpload.length + weightToUpload.length + workoutToUpload.length;

            if (totalPending > 0) {
              console.log(`[Vaelor Log Reconciliation] Uploading ${totalPending} offline-only log(s) to Firestore (food: ${foodToUpload.length}, sleep: ${sleepToUpload.length}, weight: ${weightToUpload.length}, workout: ${workoutToUpload.length}).`);

              // Promise.allSettled ensures all uploads are attempted independently.
              // A single Firestore write failure does not abort the other uploads.
              // Failed entries remain in localStorage and will be retried on the
              // next login cycle via the merge step.
              const uploadResults = await Promise.allSettled([
                ...foodToUpload.map(l   => saveUserFoodLog(firebaseUser.uid, l)),
                ...sleepToUpload.map(l  => saveUserSleepLog(firebaseUser.uid, l)),
                ...weightToUpload.map(l => saveUserWeightLog(firebaseUser.uid, l)),
                ...workoutToUpload.map(l => saveUserWorkoutLog(firebaseUser.uid, l))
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

          // ─── Deletion reconciliation: purge tombstoned logs still in the cloud ─
          // A log delete tombstones the id locally (addToDeletedLogs) so mergeLogs
          // hides it on THIS device, then best-effort deletes the Firestore doc.
          // If that cloud delete didn't actually land — offline (deleteUser*Log's
          // handleFirestoreError swallows offline errors and resolves), or a
          // transient failure — the doc still exists and would resurrect on
          // another device that has no local tombstone. Mirroring the meal-
          // template reconcile: any tombstoned id still present in THIS login's
          // cloud fetch is re-deleted now. This needs no navigator.onLine check
          // and self-heals across devices. Skipped when the fetch timed out
          // (empty arrays) — retried on the next successful login.
          if (CLOUD_SYNC_ENABLED && isStillActiveUser()) {
            const deletedIds = loadDeletedLogIds();
            if (deletedIds && deletedIds.size > 0) {
              const staleFood    = fLogs.filter(l => deletedIds.has(l.id));
              const staleSleep   = sLogs.filter(l => deletedIds.has(l.id));
              const staleWeight  = wLogs.filter(l => deletedIds.has(l.id));
              const staleWorkout = workoutFetchedLogs.filter(l => deletedIds.has(l.id));
              const staleTotal = staleFood.length + staleSleep.length + staleWeight.length + staleWorkout.length;
              if (staleTotal > 0) {
                console.log(`[Vaelor Log Reconciliation] Re-deleting ${staleTotal} tombstoned log(s) still present in Firestore (food: ${staleFood.length}, sleep: ${staleSleep.length}, weight: ${staleWeight.length}, workout: ${staleWorkout.length}).`);
                await Promise.allSettled([
                  ...staleFood.map(l    => deleteUserFoodLog(firebaseUser.uid, l.id)),
                  ...staleSleep.map(l   => deleteUserSleepLog(firebaseUser.uid, l.id)),
                  ...staleWeight.map(l  => deleteUserWeightLog(firebaseUser.uid, l.id)),
                  ...staleWorkout.map(l => deleteUserWorkoutLog(firebaseUser.uid, l.id)),
                ]);
              }
            }
          }

          // ─── Meal Template Sync: Fetch + Migrate + Merge + Reconcile ──────────
          // Data-driven migration: if Firestore has no templates but live local
          // ones exist, upload them (preserving IDs). Otherwise merge by
          // updatedAt-wins. Finally reconcile any offline deletions still held as
          // local tombstones. Runs at login regardless of which tab opens first,
          // so cloud promotion no longer depends on navigating to the Progress tab.
          //
          // Race protection: a re-entry guard prevents overlapping firings, and
          // isStillActiveUser() is re-checked before EVERY commit (Firestore write,
          // React state, localStorage). If the active account changed while an await
          // was in flight, the stale sync aborts and does nothing — this prevents a
          // cross-account leak of User A's templates into User B's session/cache.
          if (CLOUD_SYNC_ENABLED && !isTemplateSyncInProgress.current) {
            isTemplateSyncInProgress.current = true;
            const isStillActiveUser = () => auth.currentUser?.uid === firebaseUser.uid;
            try {
              const rawTemplates = await withTimeout(
                fetchUserTemplates(firebaseUser.uid), 2000, "fetchUserTemplates", null, timeoutHandler
              );

              if (!isStillActiveUser()) {
                console.warn("[Templates] Active user changed during fetch — aborting sync (no commit).");
              } else if (rawTemplates === null) {
                // Fetch failed or timed out. Do NOT treat this as an empty Firestore —
                // that would wipe the local cache and the on-screen list. The local
                // cache already backs the UI and reconciles on the next successful
                // sync. (Root-cause fix for "meal templates occasionally disappear".)
                console.warn("[Templates] Fetch failed/timed out — keeping local cache, skipping merge/commit.");
              } else {
                const firestoreTemplates = validateTemplates(rawTemplates, "Firestore");
                const localCached = loadCachedTemplates();
                if (localCached === null) {
                  // Mirror image of the `rawTemplates === null` branch above. There
                  // the cloud read failed and we kept the local cache; here the LOCAL
                  // read failed. Treating it as empty would merge cloud-only state
                  // over a cache we could not read, and would drop every tombstone
                  // with it — resurrecting templates the user deleted offline.
                  console.warn("[Templates] Local cache unreadable — skipping merge, commit and deletion reconcile.");
                } else {
                  const liveLocal = localCached.filter((e) => !e._deletedAt);

                  if (firestoreTemplates.length === 0 && liveLocal.length > 0) {
                    console.log(`[Templates] Migrating ${liveLocal.length} local template(s) to Firestore.`);
                    await Promise.allSettled(liveLocal.map((t) => saveUserTemplate(firebaseUser.uid, t)));
                    if (isStillActiveUser()) {
                      const mergedTpl = mergeTemplates(liveLocal, localCached);
                      setTemplates(mergedTpl);
                      saveTemplates(mergedTpl);
                    } else {
                      console.warn("[Templates] Active user changed during migration — skipping local commit.");
                    }
                  } else {
                    const mergedTpl = mergeTemplates(firestoreTemplates, localCached);
                    setTemplates(mergedTpl);
                    saveTemplates(mergedTpl);

                    if (isStillActiveUser()) {
                      const firestoreIds = new Set(firestoreTemplates.map((t) => t.id));
                      const missingLocalTemplates = mergedTpl.filter((t) => !firestoreIds.has(t.id));

                      if (missingLocalTemplates.length > 0) {
                        console.log(`[Templates] Reconciling ${missingLocalTemplates.length} local-only template(s) to Firestore.`);
                        await Promise.allSettled(
                          missingLocalTemplates.map((t) => saveUserTemplate(firebaseUser.uid, t))
                        );
                      }
                    }
                  }

                  // Reconcile offline deletions: push tombstones still present in
                  // Firestore. Reuses `localCached` rather than re-reading — the
                  // second read was both redundant and a second failure point.
                  if (isStillActiveUser()) {
                    const tombstones = localCached.filter((e) => !!e._deletedAt);
                    for (const tombstone of tombstones) {
                      if (!isStillActiveUser()) {
                        console.warn("[Templates] Active user changed during deletion reconcile — aborting remaining deletions.");
                        break;
                      }
                      const stillInFirestore = rawTemplates.some((t) => t.id === tombstone.id);
                      if (stillInFirestore) {
                        await deleteUserTemplate(firebaseUser.uid, tombstone.id)
                          .then(() => removeTombstone(tombstone.id))
                          .catch((e) => console.warn(`[Templates] Failed to sync offline deletion "${tombstone.id}":`, e));
                      } else {
                        removeTombstone(tombstone.id);
                      }
                    }
                  }
                }
              }
            } catch (e) {
              console.warn("[Templates] Sync failed, keeping local cache:", e);
            } finally {
              isTemplateSyncInProgress.current = false;
            }
          }

          // ─── Workout Template Sync: Fetch + Migrate + Merge + Reconcile ────────
          // Same shape as Meal Template Sync above, including tombstone/deletion
          // reconciliation now that a delete-workout-template flow exists.
          if (CLOUD_SYNC_ENABLED && !isWorkoutTemplateSyncInProgress.current) {
            isWorkoutTemplateSyncInProgress.current = true;
            const isStillActiveUser = () => auth.currentUser?.uid === firebaseUser.uid;
            try {
              const rawWorkoutTemplates = await withTimeout(
                fetchUserWorkoutTemplates(firebaseUser.uid), 2000, "fetchUserWorkoutTemplates", null, timeoutHandler
              );

              if (!isStillActiveUser()) {
                console.warn("[WorkoutTemplates] Active user changed during fetch — aborting sync (no commit).");
              } else if (rawWorkoutTemplates === null) {
                console.warn("[WorkoutTemplates] Fetch failed/timed out — keeping local cache, skipping merge/commit.");
              } else {
                const firestoreWorkoutTemplates = validateWorkoutTemplates(rawWorkoutTemplates, "Firestore");
                const localCachedWorkout = loadCachedWorkoutTemplates();
                if (localCachedWorkout === null) {
                  // Same reasoning as the meal-template branch above: a local read
                  // that failed is not an empty cache. Merging over it would drop
                  // local-only templates and every tombstone with them.
                  console.warn("[WorkoutTemplates] Local cache unreadable — skipping merge, commit and deletion reconcile.");
                } else {
                  const liveLocalWorkout = localCachedWorkout.filter((e) => !e._deletedAt);

                  if (firestoreWorkoutTemplates.length === 0 && liveLocalWorkout.length > 0) {
                    console.log(`[WorkoutTemplates] Migrating ${liveLocalWorkout.length} local template(s) to Firestore.`);
                    await Promise.allSettled(liveLocalWorkout.map((t) => saveUserWorkoutTemplate(firebaseUser.uid, t)));
                    if (isStillActiveUser()) {
                      const mergedWtpl = mergeWorkoutTemplates(liveLocalWorkout, localCachedWorkout);
                      setWorkoutTemplates(mergedWtpl);
                      saveWorkoutTemplates(mergedWtpl);
                    } else {
                      console.warn("[WorkoutTemplates] Active user changed during migration — skipping local commit.");
                    }
                  } else {
                    const mergedWtpl = mergeWorkoutTemplates(firestoreWorkoutTemplates, localCachedWorkout);
                    setWorkoutTemplates(mergedWtpl);
                    saveWorkoutTemplates(mergedWtpl);

                    if (isStillActiveUser()) {
                      const firestoreWorkoutIds = new Set(firestoreWorkoutTemplates.map((t) => t.id));
                      const missingLocalWorkoutTemplates = mergedWtpl.filter((t) => !firestoreWorkoutIds.has(t.id));
                      if (missingLocalWorkoutTemplates.length > 0) {
                        console.log(`[WorkoutTemplates] Reconciling ${missingLocalWorkoutTemplates.length} local-only template(s) to Firestore.`);
                        await Promise.allSettled(
                          missingLocalWorkoutTemplates.map((t) => saveUserWorkoutTemplate(firebaseUser.uid, t))
                        );
                      }
                    }
                  }

                  // Reconcile offline deletions. Reuses `localCachedWorkout` rather
                  // than re-reading, same as the meal branch.
                  if (isStillActiveUser()) {
                    const workoutTombstones = localCachedWorkout.filter((e) => !!e._deletedAt);
                    for (const tombstone of workoutTombstones) {
                      if (!isStillActiveUser()) {
                        console.warn("[WorkoutTemplates] Active user changed during deletion reconcile — aborting remaining deletions.");
                        break;
                      }
                      const stillInFirestore = rawWorkoutTemplates.some((t) => t.id === tombstone.id);
                      if (stillInFirestore) {
                        await deleteUserWorkoutTemplate(firebaseUser.uid, tombstone.id)
                          .then(() => removeWorkoutTombstone(tombstone.id))
                          .catch((e) => console.warn(`[WorkoutTemplates] Failed to sync offline deletion "${tombstone.id}":`, e));
                      } else {
                        removeWorkoutTombstone(tombstone.id);
                      }
                    }
                  }
                }
              }
            } catch (e) {
              console.warn("[WorkoutTemplates] Sync failed, keeping local cache:", e);
            } finally {
              isWorkoutTemplateSyncInProgress.current = false;
            }
          }
        } catch (err) {
          console.warn("Vaelor Sync Warning Exception managed: ", err);

          try {
            const storedUidAfterFail = localStorage.getItem("vaelor_cache_owner_uid");
            // Apply the same guest-promotion guard as the primary path:
            // null means a guest session; treat it as a valid match (not a cross-account switch).
            const isCacheSafeAfterFail = storedUidAfterFail === null || storedUidAfterFail === firebaseUser.uid;
            if (isCacheSafeAfterFail) {
              const lsAnswers = parseJsonSafe<OnboardingAnswers>(localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS));
              const lsAnalysis = parseJsonSafe<GeminiAnalysisPayload>(localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS));
              if (lsAnswers) setAnswers(lsAnswers);
              if (lsAnalysis) setAiAnalysis(lsAnalysis);
              // Stamp UID so recovery does not re-trigger wipe on next login
              safeSetItem("vaelor_cache_owner_uid", firebaseUser.uid);
              if (firebaseUser.email) safeSetItem("vaelor_cache_owner_email", firebaseUser.email);
            } else {
              console.warn("[Vaelor Sync Fail Path Cache Check] Cache UID mismatch (account switch). Restricting local storage loading.");
              setAnswers(null);
              setAiAnalysis(null);
              setFoodLogs([]);
              setSleepLogs([]);
              setWeightLogs([]);
              setWorkoutLogs([]);
              setWeeklySnapshots([]);
              setTemplates([]);
              setWorkoutTemplates([]);
              setSubscriptionState(null);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.WORKOUT_LOGS);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.JOURNEY_START);
              localStorage.removeItem(LOCAL_STORAGE_KEYS.SUBSCRIPTION_STATE);
              localStorage.removeItem("vaelor_meal_templates");
              localStorage.removeItem("vaelor_cache_owner_uid");
              localStorage.removeItem("vaelor_cache_owner_email");
              localStorage.removeItem("hasSeenIntro");
              localStorage.removeItem("hasCompletedOnboarding");
              localStorage.removeItem("hasCreatedProfile");
              safeSetItem("vaelor_session_active", "false");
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
          const hasAnswers = !!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
          const hasAnalysis = !!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
          if (hasAnswers && hasAnalysis) {
            setStartupState("AUTHED_READY");
          } else {
            setStartupState("NEEDS_ONBOARDING");
          }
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
        setStartupState("UNAUTHENTICATED");
        setFirebaseChecked(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Re-entry guard for reconnect & foreground push reconciliation (reconcilePushOnly).
  // Prevents concurrent online + appStateChange events from running duplicate upload/delete passes.
  // Released in a finally block so transient network or storage errors never cause a permanent lockout.
  const isReconcilePushInProgress = useRef(false);

  // Push-only reconciliation for reconnect/resume. Uploads local logs (food, sleep, weight,
  // workout) and weekly snapshots missing from the cloud, and re-attempts tombstoned deletes
  // still present in the cloud.
  // Deliberately NEVER pulls cloud→local (that stays in the auth-state sync), so
  // a reconnect can't stale-overwrite in-memory edits. No-op if the active user
  // changed mid-flight.
  const reconcilePushOnly = async (uid: string) => {
    if (!CLOUD_SYNC_ENABLED || (typeof navigator !== "undefined" && !navigator.onLine) || auth.currentUser?.uid !== uid) return;
    if (isReconcilePushInProgress.current) {
      console.log("[Vaelor Reconnect] Reconcile already in progress; skipping duplicate trigger.");
      return;
    }
    isReconcilePushInProgress.current = true;
    try {
      await executeReconnectSync(uid, {
        isStillActiveUser: () => auth.currentUser?.uid === uid,
        isOnline: () => (typeof navigator !== "undefined" ? navigator.onLine : true),
      });
    } catch (e) {
      console.warn("[Vaelor Reconnect] Unexpected reconciliation error:", e);
    } finally {
      isReconcilePushInProgress.current = false;
    }
  };

  // Reconnect / app-resume / hardware-back wiring.
  //  • window 'online' + Capacitor 'appStateChange' (foreground): push pending
  //    offline changes and re-check entitlement, instead of waiting for the next
  //    incidental auth-state firing (~hourly).
  //  • Capacitor 'backButton': route the Android hardware/gesture back through
  //    the SPA router (navigate(-1)) instead of falling through to Capacitor's
  //    default, which can exit the app outright. Exits only at a root screen.
  //    @capacitor/app is dynamic-imported inside the native guard so it never
  //    affects the web bundle. NOTE: requires `npx cap sync` + an on-device test
  //    — native behavior cannot be exercised in the browser preview.
  useEffect(() => {
    if (!CLOUD_SYNC_ENABLED) return;

    const reconcile = () => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      reconcilePushOnly(uid);
      getCurrentCustomerInfo().then((info) => { if (info) applyCustomerInfo(info); });
    };

    window.addEventListener("online", reconcile);
    const removers: Array<() => void> = [
      () => window.removeEventListener("online", reconcile),
    ];

    if (Capacitor.isNativePlatform()) {
      // This effect only runs once for the app's lifetime (mount-only deps below),
      // unlike e.g. ProgressScreen's per-scan-open @capacitor/app import, which
      // naturally retries every time the barcode scanner reopens. A failed chunk
      // load here (plausible right after a deploy, app resumed from background)
      // has no other retry path, so the hardware back button would silently stop
      // working for the entire session — one short delayed retry covers the
      // common transient case (CDN propagation, cache staleness) without the
      // disruption of a full page reload.
      let cancelled = false;
      const registerCapacitorAppListeners = (attempt: number) => {
        import("@capacitor/app").then(({ App: CapApp }) => {
          if (cancelled) return;
          CapApp.addListener("appStateChange", ({ isActive }) => {
            if (isActive) reconcile();
          }).then((h) => removers.push(() => h.remove()));

          CapApp.addListener("backButton", ({ canGoBack }) => {
            // Priority 1: If any modal/sheet/overlay is active, dismiss topmost overlay
            if (dispatchBackHandler()) {
              return;
            }

            // Priority 2: Standard route back navigation or app exit
            const path = window.location.pathname;
            const atRoot = path === "/" || path === "/dashboard";
            if (canGoBack && !atRoot) {
              navigate(-1);
            } else {
              CapApp.exitApp();
            }
          }).then((h) => removers.push(() => h.remove()));
        }).catch((e) => {
          if (cancelled) return;
          if (attempt === 0) {
            setTimeout(() => registerCapacitorAppListeners(1), 2000);
            return;
          }
          console.warn("[Vaelor] @capacitor/app listeners unavailable after retry:", e);
        });
      };
      registerCapacitorAppListeners(0);
      removers.push(() => { cancelled = true; });
    }

    return () => { removers.forEach((r) => r()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Route security and state-redirection engine
  useEffect(() => {
    // If still in BOOT_LOADING or AUTHED_PROFILE_HYDRATING, do not make premature routing decisions
    if (startupState === "BOOT_LOADING" || startupState === "AUTHED_PROFILE_HYDRATING") {
      return;
    }
    if (!firebaseChecked && startupState !== "CACHED_READY") return;

    // Skip redirection on simulated preview routes
    if (location.pathname.startsWith("/preview-")) return;

    // Legal pages are public (Play Store / compliance require an unauthenticated
    // URL). Never redirect them through the auth/onboarding gate.
    if (location.pathname.startsWith("/legal")) return;

    // Validate PARSEABILITY, not mere presence. A corrupted-but-present key
    // (e.g. a write truncated by a mid-write crash) previously counted as
    // "completed", routing the user into the main app with a null profile. A
    // corrupt key is cleared here so the auto-calibrator watchdog or a clean
    // re-onboarding can recover instead of leaving a state/route mismatch.
    const rawStoredAnswers = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    const rawStoredAnalysis = localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    const hasStoredAnswers = parseJsonSafe(rawStoredAnswers) !== null;
    const hasStoredAnalysis = parseJsonSafe(rawStoredAnalysis) !== null;
    if (rawStoredAnswers && !hasStoredAnswers) localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    if (rawStoredAnalysis && !hasStoredAnalysis) localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);

    // Auth status logic:
    // With CLOUD_SYNC_ENABLED, user is authenticated if user is NOT null or in CACHED_READY state.
    // Without CLOUD_SYNC_ENABLED (offline/guest mode), the user is always treated as authenticated (for the offline app).
    const isAuthed = !CLOUD_SYNC_ENABLED || user !== null || startupState === "CACHED_READY";
    
    // Onboarding status logic:
    // Completed if the in-memory profile is populated (survives a corrupt cache)
    // OR both keys are present AND valid in storage.
    const isOnboardingCompleted = (!!answers && !!aiAnalysis) || (hasStoredAnswers && hasStoredAnalysis);

    // Prevent routing checks until Firestore profile data is fully resolved (success, fallback, or fail)
    // for users who do NOT already have a complete local profile.
    if (CLOUD_SYNC_ENABLED && user && !isOnboardingCompleted) {
      if (syncStatus.profile === "PENDING" || syncStatus.profile === "FETCHING") {
        console.log("[Vaelor Onboarding Redirect] Waiting for profile hydration to complete...");
        return;
      }
    }

    // Sync localStorage markers immediately based on calculated state to ensure true alignment
    if (isOnboardingCompleted && isAuthed) {
      if (localStorage.getItem("hasSeenIntro") !== "true") safeSetItem("hasSeenIntro", "true");
      if (localStorage.getItem("hasCompletedOnboarding") !== "true") safeSetItem("hasCompletedOnboarding", "true");
      if (localStorage.getItem("hasCreatedProfile") !== "true") safeSetItem("hasCreatedProfile", "true");
      if (localStorage.getItem("vaelor_session_active") !== "true") safeSetItem("vaelor_session_active", "true");
    }



    // Debug Logs as explicitly requested by user:
    console.log(`[Vaelor Onboarding Debug] ` +
                `Auth state: ${user ? `AUTHENTICATED (${user.email || user.uid})` : (CLOUD_SYNC_ENABLED ? "NOT_AUTHENTICATED (Cloud Sync Active)" : "AUTHENTICATED (Offline Mode)")}, ` +
                `Onboarding state: ${isOnboardingCompleted ? "COMPLETED" : "NOT_COMPLETED"}, ` +
                `Profile existence: stateAnswers=${!!answers}, stateAnalysis=${!!aiAnalysis}, localAnswers=${hasStoredAnswers}, localAnalysis=${hasStoredAnalysis}, ` +
                `Route selected: ${location.pathname}`);

    const secureRoutes = [
      "/dashboard", "/nutrition", "/training", "/progress", "/recovery", "/weekly-report",
      "/profile", "/settings", "/account", "/about", "/trial-activation", "/trial-expired",
      "/profile/edit", "/profile/logout_confirm",
      "/profile/settings", "/profile/account", "/profile/about", "/profile/legal",
      "/profile/premium"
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
  }, [user, answers, aiAnalysis, location.pathname, navigate, firebaseChecked, syncStatus.profile, startupState]);

  // Trial-expiry detection: separate from the route-security effect above —
  // this one only ever ADDS a redirect to /trial-expired, never removes access.
  // Skipped on preview/onboarding/the expiry route itself (avoids a redirect
  // loop) and while still on the trial-activation reveal (never interrupt that).
  useEffect(() => {
    if (!firebaseChecked) return;
    if (location.pathname.startsWith("/preview-")) return;
    const exempt = ["/", "/trial-expired", "/trial-activation", "/intro", "/onboarding", "/analyzing", "/profile-setup"];
    if (exempt.includes(location.pathname)) return;
    if (shouldShowTrialExpiryScreen(subscriptionState)) {
      navigate("/trial-expired");
    }
  }, [subscriptionState, location.pathname, firebaseChecked, navigate]);

  useEffect(() => {
    const today = new Date().toDateString();
    const lastActive = localStorage.getItem(LOCAL_STORAGE_KEYS.LAST_ACTIVE);
    if (lastActive && lastActive !== today) {
       // A new day starting: trackers auto-reset
    }
    safeSetItem(LOCAL_STORAGE_KEYS.LAST_ACTIVE, today);
  }, []);
  
  const appRenderCount = useRef(0);
  appRenderCount.current++;

  // Re-entry guard: prevents concurrent login-triggered upload batches from running in parallel.
  // Using a ref (not state) so that writes to it do not trigger re-renders.
  // Reset to false after each upload attempt (success or failure) so subsequent logins can proceed.
  const isLogSyncInProgress = useRef(false);

  // Re-entry guard for meal template sync — mirrors isLogSyncInProgress. Prevents two
  // overlapping onAuthStateChanged firings (e.g. login → logout → login) from running
  // the template sync concurrently. Released in a finally block so it never sticks.
  const isTemplateSyncInProgress = useRef(false);
  const isWorkoutTemplateSyncInProgress = useRef(false);

  // Tracks whether Purchases.configure() has run this app PROCESS (not session) —
  // it is a true one-shot call, never re-invocable, so this must NEVER be reset on
  // logout. Every login after the first (including after a logout, same process)
  // must take the logInRevenueCat branch below, which is the only supported way to
  // re-point an already-configured SDK at a (possibly different) uid. Resetting this
  // on logout previously caused initRevenueCat() to be called again post-logout,
  // which silently no-op'd (already configured) and never called Purchases.logIn —
  // returning users appeared unsubscribed until the app was fully killed and
  // restarted. See docs/project/KNOWN_BUGS.md "Recently Fixed" for the incident.
  const revenueCatInitRef = useRef(false);

  // Trigger when onboarding completes
  const handleOnboardingComplete = async (answersData: OnboardingAnswers) => {
    console.log("[Vaelor Diagnostic] onboarding complete");
    // safeSetItem (never throws) instead of raw setItem: a QuotaExceededError or
    // a storage-disabled WebView on ANY of these writes would previously throw
    // synchronously and abort BEFORE setAnswers/navigate ran, silently dropping
    // the just-completed onboarding with no feedback. React state is the session
    // source of truth, so proceeding past a failed persist is safe.
    safeSetItem("hasSeenIntro", "true");
    safeSetItem("hasCompletedOnboarding", "true");
    safeSetItem(LOCAL_STORAGE_KEYS.JOURNEY_START, Date.now().toString());
    setAnswers(answersData);
    setIsAnalyzing(true);
    navigate("/analyzing");

    const biomechanicsResult = runPhysiqueCore(answersData);

    const finalAnalysis = generatePhysiqueReportFallback(answersData, biomechanicsResult);

    console.log("[Vaelor Diagnostic] profile generated");
    setAiAnalysis(finalAnalysis);
    setIsAnalyzing(false);

    // Persist session markers & files. The analysis is written BEFORE the
    // answers so we never end up with answers-without-analysis persisted (the
    // routing gate requires both; answers-only would strand the user). If either
    // critical write fails, warn — the profile lives in React state for now but
    // won't survive an app restart.
    const analysisPersisted = safeSetItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS, JSON.stringify(finalAnalysis));
    const answersPersisted = safeSetItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS, JSON.stringify(answersData));
    safeSetItem("vaelor_session_active", "true");
    if (!analysisPersisted || !answersPersisted) {
      showSyncError("Your profile is ready, but this device couldn't save it locally (storage may be full). It's active now — but if it's missing after you reopen the app, you may need to redo onboarding.");
    }

    if (auth.currentUser) {
      safeSetItem("vaelor_cache_owner_uid", auth.currentUser.uid);
      if (auth.currentUser.email) {
        safeSetItem("vaelor_cache_owner_email", auth.currentUser.email);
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

  // Grants the one-time, app-side 45-day Vaelor Plus trial. Called once, from
  // TrialActivationScreen, immediately after onboarding completion. No-ops if
  // this account has already had a trial (idempotent against double-invocation).
  const handleStartVaelorPlusTrial = async () => {
    if (subscriptionState?.hasUsedTrial) return;

    // Mitigates trial farming via Delete Account + re-signup: hasUsedTrial above
    // is keyed by Firebase uid, which a deleted account no longer has. This
    // email-keyed, append-only ledger (firestore.rules: trialClaims) survives
    // account deletion, so recreating the same Google account cannot claim a
    // second trial. See claimTrialForEmail's doc comment for the exact mechanism
    // and its one acknowledged limit (a genuinely different email).
    if (auth.currentUser?.email) {
      const claim = await claimTrialForEmail(auth.currentUser.email, auth.currentUser.uid);
      if (claim === "already-used") {
        console.warn("[Vaelor Plus] This email has already claimed a Vaelor Plus trial — not granting a second one.");
        return;
      }
      // "unknown" (offline/transient failure) falls through and still grants —
      // not proof of prior use, and punishing a legitimate new user for a flaky
      // connection is a worse outcome than the rare double-grant this allows.
    }

    const patch = startVaelorPlusTrial();
    applySubscriptionState(patch);

    if (auth.currentUser) {
      // Deliberately NOT swallowed. The previous version caught this and only
      // logged, with a comment claiming the write "retries implicitly on next
      // login sync" — it does not: nothing re-runs the grant, and the next login
      // overwrites the optimistic local trial with the (trial-less) Firestore
      // doc. Rethrowing lets TrialActivationRoute leave "hasSeenTrialActivation"
      // unset so the grant is genuinely retried on the next launch.
      await updateSubscriptionState(auth.currentUser.uid, patch);
    }
  };

  // Marks the one-time trial-expiry screen as seen. Idempotent — safe to call
  // even if already marked (e.g. the user dismisses it more than once
  // somehow); it just re-writes the same value.
  const handleDismissTrialExpiry = async () => {
    applySubscriptionState({ hasSeenTrialExpiry: true });
    if (auth.currentUser) {
      try {
        await updateSubscriptionState(auth.currentUser.uid, { hasSeenTrialExpiry: true });
      } catch (err) {
        console.error("[Vaelor Plus] hasSeenTrialExpiry cloud sync failed:", err);
      }
    }
  };

  const handleGoogleSignIn = async (): Promise<boolean> => {
    setIsAuthLoading(true);
    setAuthError(null);
    try {
      const success = await loginWithGoogle();
      if (success && auth.currentUser) {
        // Auth succeeded! Commit health data consent for the authenticated user session.
        saveHealthDataConsent(createHealthDataConsentRecord(true));
        return true;
      }
      // Auth failed or was cancelled (no authenticated user).
      clearHealthDataConsent();
      setIsAuthLoading(false);
      return false;
    } catch (err) {
      // Auth failed or was cancelled with an exception. Clear consent so no pre-auth record is left behind.
      clearHealthDataConsent();
      console.error("Vaelor Google auth trigger failure: ", err);
      const errMsg = err instanceof Error ? err.message : String(err);
      if (errMsg.includes("api-key-not-valid") || errMsg.includes("invalid-api-key") || errMsg.includes("invalid api-key")) {
        setAuthError("Sign-in is unavailable because cloud sync is not configured. Your data remains saved on this device. To enable Google sign-in, configure your Firebase credentials (VITE_FIREBASE_* environment variables).");
      } else if (errMsg.includes("unauthorized-domain") || errMsg.includes("auth/unauthorized-domain")) {
        setAuthError(`Firebase Unauthorized Domain: The current domain '${window.location.hostname}' is not authorized in your Firebase Project under Authentication > Settings > Authorized domains. To resolve this: 1) Go to your Firebase Console. 2) Go to Authentication > Settings > Authorized domains. 3) Add '${window.location.hostname}' as an authorized domain. 4) Refresh and retry.`);
      } else {
        setAuthError(`Authentication failed: ${errMsg}`);
      }
      setIsAuthLoading(false);
      return false;
    }
  };

  // Erases all persistent parameters completely (Data & Privacy deletes baseline)
  const handleReset = async () => {
    await logoutUser();
    logOutRevenueCat();
    // Do NOT reset revenueCatInitRef here — see its declaration comment. The SDK
    // stays configured; the next sign-in re-points it via logInRevenueCat.
    setAnswers(null);
    setAiAnalysis(null);
    setFoodLogs([]);
    setSleepLogs([]);
    setWeightLogs([]);
    setWorkoutLogs([]);
    setWeeklySnapshots([]);
    setTemplates([]);
    setWorkoutTemplates([]);
    setSubscriptionState(null);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WORKOUT_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.JOURNEY_START);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.USAGE_REFERENCE_TIMEZONE);
    // Cleared (not preserved) for the same cross-account-leak reason as handleLogout.
    localStorage.removeItem("vaelor_meal_templates");
    localStorage.removeItem(WORKOUT_TEMPLATES_KEY);
    localStorage.removeItem(RECENT_FOODS_KEY);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.SUBSCRIPTION_STATE);
    localStorage.removeItem("vaelor_session_active");
    navigate('/');
  };

  const handleEraseAllData = async () => {
    if (CLOUD_SYNC_ENABLED && user) {
      // Marks the erase as started BEFORE anything is destroyed. If the app dies
      // between the cloud delete and the local wipe, the next launch sees an
      // empty cloud profile alongside an intact local one; this flag is what
      // tells that reconciliation "the emptiness is intentional, finish the
      // erase" instead of "the cloud is damaged, restore it from local".
      safeSetItem("vaelor_erase_in_progress", "1");
      try {
        await eraseUserCloudData(user.uid);
      } catch (err) {
        localStorage.removeItem("vaelor_erase_in_progress");
        console.error("Failed to erase cloud data:", err);
        // Abort: do NOT wipe local state or navigate away. eraseUserCloudData now
        // throws when the cloud delete didn't fully land, so wiping local here
        // would show the user a clean slate while their data quietly resurrects
        // on next login — a lie, given the "cannot be undone" confirmation they
        // just accepted. Surface the failure and leave everything intact.
        showSyncError("Couldn't erase your cloud data (you may be offline). Nothing was deleted — your information is intact. Please try again when you're back online.");
        return;
      }
    }

    setAnswers(null);
    setAiAnalysis(null);
    setFoodLogs([]);
    setSleepLogs([]);
    setWeightLogs([]);
    setWorkoutLogs([]);
    setWeeklySnapshots([]);
    setTemplates([]);
    setWorkoutTemplates([]);

    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WORKOUT_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.JOURNEY_START);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.USAGE_REFERENCE_TIMEZONE);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT);
    clearHealthDataConsent();
    localStorage.removeItem("vaelor_meal_templates");
    localStorage.removeItem(WORKOUT_TEMPLATES_KEY);
    localStorage.removeItem(RECENT_FOODS_KEY);

    localStorage.removeItem("hasSeenIntro");
    localStorage.removeItem("hasCompletedOnboarding");
    localStorage.removeItem("hasCreatedProfile");
    localStorage.removeItem("vaelor_session_active");
    // Erase completed end-to-end — clear the marker so a future empty-cloud
    // reading is treated as damage to repair, not as an unfinished erase.
    localStorage.removeItem("vaelor_erase_in_progress");

    navigate('/');
  };

  // Permanently deletes the account: all Firestore data + the users/{uid} doc,
  // then the Firebase Auth identity. Distinct from Erase All Data (which keeps
  // the account). Throws on failure so the caller (ProfileDrawer) can surface
  // the outcome; deletion order is Firestore-first, Auth-second.
  const handleDeleteAccount = async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      throw new Error("offline");
    }
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error("no-user");

    // 1. Re-authenticate up front so the session is fresh AND cancellation
    //    happens before anything is deleted (clean abort, no partial state).
    await reauthenticateWithGoogle();

    // 2. Firestore data first (authorized while the Auth user still exists).
    await deleteUserAccountData(uid);

    // 3. Auth identity second.
    await deleteCurrentAuthUser();

    // 3b. Detach RevenueCat from the now-deleted uid (reverts to an anonymous
    // appUserID). handleLogout and handleReset both already do this; skipping it
    // here left the SDK pointed at the deleted account, so a purchase made by the
    // NEXT account on this device could be attributed to the old one.
    logOutRevenueCat();

    // 4. Wipe all local caches/state — the account no longer exists.
    setAnswers(null);
    setAiAnalysis(null);
    setFoodLogs([]);
    setSleepLogs([]);
    setWeightLogs([]);
    setWorkoutLogs([]);
    setWeeklySnapshots([]);
    setTemplates([]);
    setWorkoutTemplates([]);
    // Subscription state MUST be cleared here, exactly as handleLogout and
    // handleReset already do. Omitting it let the deleted account's premium/trial
    // tier survive in memory and in localStorage, and because this function also
    // clears vaelor_cache_owner_uid (below), the next sign-in was treated as a
    // harmless "guest promotion" and SKIPPED the cross-account mismatch wipe that
    // would otherwise have caught it — so a brand-new account rendered as Plus
    // until its own Firestore fetch landed.
    setSubscriptionState(null);

    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WORKOUT_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.JOURNEY_START);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.USAGE_REFERENCE_TIMEZONE);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.SUBSCRIPTION_STATE);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT);
    clearHealthDataConsent();
    // Literal rather than importing ONBOARDING_DRAFT_KEY from OnboardingFlow:
    // that module is lazy-loaded (App.tsx:18) and importing a value from it here
    // would pull the whole onboarding chunk into the main bundle. Keep in sync
    // with ONBOARDING_DRAFT_KEY in src/components/OnboardingFlow.tsx.
    localStorage.removeItem("vaelor_onboarding_draft");
    localStorage.removeItem("vaelor_meal_templates");
    localStorage.removeItem(WORKOUT_TEMPLATES_KEY);
    localStorage.removeItem(RECENT_FOODS_KEY);
    localStorage.removeItem("vaelor_cache_owner_uid");
    localStorage.removeItem("vaelor_cache_owner_email");
    localStorage.removeItem("hasSeenIntro");
    localStorage.removeItem("hasCompletedOnboarding");
    localStorage.removeItem("hasCreatedProfile");
    localStorage.removeItem("hasSeenTrialActivation");
    localStorage.removeItem("vaelor_session_active");

    navigate('/');
  };

  // Logs out active session and wipes cached user-specific session state securely
  const handleLogout = async () => {
    await logoutUser();
    // Detach RevenueCat from this user (reverts to an anonymous appUserID) so the
    // next account doesn't inherit this one's entitlement. No-op until RevenueCat
    // is configured (native + keyed). Do NOT reset revenueCatInitRef — see its
    // declaration comment; the next sign-in re-points the SDK via logInRevenueCat,
    // not a fresh configure() (which can only ever run once per process).
    logOutRevenueCat();

    setAnswers(null);
    setAiAnalysis(null);
    setFoodLogs([]);
    setSleepLogs([]);
    setWeightLogs([]);
    setWorkoutLogs([]);
    setWeeklySnapshots([]);
    setTemplates([]);
    setWorkoutTemplates([]);
    setSubscriptionState(null);

    // Force clear ALL user-specific cache on logout to avoid residual bleed
    // across accounts on a shared device.
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.FOOD_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.SLEEP_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEIGHT_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WORKOUT_LOGS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.JOURNEY_START);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.USAGE_REFERENCE_TIMEZONE);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT);
    clearHealthDataConsent();
    // Meal templates + subscription state MUST be cleared on logout. Preserving
    // them previously leaked account A's templates into account B's Firestore
    // (the next login read them from the local cache and synced them up) and let
    // B briefly render A's premium tier. Same-account re-login re-fetches both
    // from Firestore, so nothing is lost for the legitimate case.
    localStorage.removeItem("vaelor_meal_templates");
    localStorage.removeItem(WORKOUT_TEMPLATES_KEY);
    localStorage.removeItem(RECENT_FOODS_KEY);
    localStorage.removeItem(LOCAL_STORAGE_KEYS.SUBSCRIPTION_STATE);
    localStorage.removeItem("vaelor_cache_owner_uid");
    localStorage.removeItem("vaelor_cache_owner_email");
    localStorage.removeItem("hasSeenIntro");
    localStorage.removeItem("hasCompletedOnboarding");
    localStorage.removeItem("hasCreatedProfile");
    safeSetItem("vaelor_session_active", "false");

    setUser(null);
    setStartupState("UNAUTHENTICATED");
    setFirebaseChecked(true);

    navigate('/');
  };

  // Restores session securely
  const handleRestore = () => {
    if ((!CLOUD_SYNC_ENABLED || user) && answers) {
      safeSetItem("vaelor_session_active", "true");
      navigate("/dashboard");
    } else {
      handleGoogleSignIn();
    }
  };

  const handleUpdateAnswers = async (updates: Partial<OnboardingAnswers>) => {
    if (!answers) return;
    const updated = { ...answers, ...updates };
    // Always commit locally first — cloud write is secondary backup.
    setAnswers(updated);
    safeSetItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS, JSON.stringify(updated));
    
    if (auth.currentUser) {
      safeSetItem("vaelor_cache_owner_uid", auth.currentUser.uid);
      if (auth.currentUser.email) {
        safeSetItem("vaelor_cache_owner_email", auth.currentUser.email);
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
      (updates.desiredPhysiqueStyle !== undefined && updates.desiredPhysiqueStyle !== answers.desiredPhysiqueStyle) ||
      (updates.targetTimeline !== undefined && updates.targetTimeline !== answers.targetTimeline) ||
      (updates.targetWeight !== undefined && updates.targetWeight !== answers.targetWeight) ||
      (updates.massTargetMode !== undefined && updates.massTargetMode !== answers.massTargetMode);

    let finalAnalysis = aiAnalysis;

    if (hasMaterialChange) {
      console.log("[Vaelor] Material profile change detected. Regenerating analysis.");

      const biomechanicsResult = runPhysiqueCore(updated);

      finalAnalysis = generatePhysiqueReportFallback(updated, biomechanicsResult);
      setAiAnalysis(finalAnalysis);
      safeSetItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS, JSON.stringify(finalAnalysis));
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

  // Periodic tick so week-completion detection isn't purely write-triggered.
  // Without this, a user who doesn't log anything for several days can be left
  // looking at a stale Weekly Report long after a new week should have completed,
  // since the snapshot effect below previously only re-ran on log/profile writes.
  const [snapshotRefreshTick, setSnapshotRefreshTick] = useState(0);

  // User-initiated pull-to-refresh: reconciles offline mutations, fetches latest
  // logs from cloud, refreshes subscription/entitlement, and updates local state.
  const handleRefresh = useCallback(async () => {
    const minWait = new Promise(resolve => setTimeout(resolve, 600));
    try {
      const uid = auth.currentUser?.uid;
      if (uid && CLOUD_SYNC_ENABLED) {
        // 1. Reconcile any pending local changes to Firestore
        await reconcilePushOnly(uid);

        // 2. Refresh customer info / entitlement
        getCurrentCustomerInfo().then(info => {
          if (info) applyCustomerInfo(info);
        }).catch(err => console.warn("[Vaelor Refresh] Entitlement refresh warning:", err));

        // 3. Fetch latest logs concurrently from Firestore
        const [foodRes, sleepRes, weightRes, workoutRes] = await Promise.allSettled([
          withTimeout(fetchUserFoodLogs(uid), 4000, "fetchUserFoodLogs", []),
          withTimeout(fetchUserSleepLogs(uid), 4000, "fetchUserSleepLogs", []),
          withTimeout(fetchUserWeightLogs(uid), 4000, "fetchUserWeightLogs", []),
          withTimeout(fetchUserWorkoutLogs(uid), 4000, "fetchUserWorkoutLogs", [])
        ]);

        const fLogs = foodRes.status === "fulfilled" ? foodRes.value : [];
        const sLogs = sleepRes.status === "fulfilled" ? sleepRes.value : [];
        const wLogs = weightRes.status === "fulfilled" ? weightRes.value : [];
        const woLogs = workoutRes.status === "fulfilled" ? workoutRes.value : [];

        // Read current local logs and merge
        const localFood = loadFoodLogs();
        const localSleep = loadSleepLogs();
        const localWeight = loadWeightLogs();
        const localWorkout = loadWorkoutLogs();

        if (auth.currentUser?.uid === uid) {
          if (localFood !== null) {
            const merged = mergeLogs(localFood, fLogs);
            setFoodLogs(merged);
            saveFoodLogs(merged);
          }
          if (localSleep !== null) {
            const merged = mergeLogs(localSleep, sLogs);
            setSleepLogs(merged);
            saveSleepLogs(merged);
          }
          if (localWeight !== null) {
            const merged = mergeLogs(localWeight, wLogs);
            setWeightLogs(merged);
            saveWeightLogs(merged);
          }
          if (localWorkout !== null) {
            const merged = mergeLogs(localWorkout, woLogs);
            setWorkoutLogs(merged);
            saveWorkoutLogs(merged);
          }
        }
      } else {
        // Local / preview / offline mode: reload from storage
        const localFood = loadFoodLogs();
        const localSleep = loadSleepLogs();
        const localWeight = loadWeightLogs();
        const localWorkout = loadWorkoutLogs();
        if (localFood) setFoodLogs(localFood);
        if (localSleep) setSleepLogs(localSleep);
        if (localWeight) setWeightLogs(localWeight);
        if (localWorkout) setWorkoutLogs(localWorkout);
      }

      // Re-trigger snapshot evaluation tick
      setSnapshotRefreshTick(t => t + 1);
    } catch (err) {
      console.warn("[Vaelor Refresh] Unexpected refresh error:", err);
    } finally {
      await minWait;
    }
  }, [CLOUD_SYNC_ENABLED]);
  useEffect(() => {
    const interval = setInterval(() => setSnapshotRefreshTick(t => t + 1), 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Re-register enabled meal reminder schedules on cold boot (only if permission was previously granted)
  useEffect(() => {
    initAppBootReminders();
  }, []);

  // Retroactive Weekly Snapshot Generation Engine
  useEffect(() => {
    if (!answers || !aiAnalysis || !firebaseChecked) return;

    // Harden the weekly-snapshot backfill: a single malformed week/log must not
    // throw out of this effect (which would hit the error boundary). On failure
    // we skip this pass and log in dev; snapshots simply update on the next run.
    try {
    // Resolve permanent journey start timestamp
    let journeyStart = localStorage.getItem(LOCAL_STORAGE_KEYS.JOURNEY_START);
    let journeyStartTs: number;
    if (journeyStart) {
      const parsed = parseInt(journeyStart, 10);
      journeyStartTs = isNaN(parsed) ? Date.now() : parsed;
    } else {
      let earliest = Infinity;
      for (const f of foodLogs) if (f.timestamp < earliest) earliest = f.timestamp;
      for (const s of sleepLogs) if (s.timestamp < earliest) earliest = s.timestamp;
      for (const w of weightLogs) if (w.timestamp < earliest) earliest = w.timestamp;
      
      if (earliest === Infinity) {
        journeyStartTs = Date.now();
      } else {
        journeyStartTs = earliest;
      }
      safeSetItem(LOCAL_STORAGE_KEYS.JOURNEY_START, journeyStartTs.toString());
    }

    const now = Date.now();

    // Adherence-aligned day boundaries (the 4:30am cutoff used everywhere else). Using
    // getAdherenceDate here — rather than raw calendar midnight — ensures a founding log
    // made between midnight and 4:30am is attributed to the correct adherence day.
    const startDay = getAdherenceDate(journeyStartTs);
    startDay.setHours(0, 0, 0, 0);

    // Derive from storage, not from mount-time state. `weeklySnapshots` is
    // seeded by `loadWeeklySnapshots() ?? []`, so an unreadable read would make
    // this look like "no reports yet" and persist a truncated history below.
    const storedSnapshots = loadWeeklySnapshots();
    if (storedSnapshots === null) {
      showSyncError("Weekly report history could not be read on this device, so no new report was saved.");
      return;
    }

    let updatedSnapshots = [...storedSnapshots];
    let hasNewSnapshots = false;

    // Legacy snapshots preservation & migration boundary:
    // If the user has legacy snapshots (snapshotVersion !== 2), their latest legacy week
    // covers up to startDay + (maxLegacyWeekNum * 7 days) + 4.5h.
    // Calendar weeks begin after that point so history is never relabeled or duplicated.
    const legacySnapshots = updatedSnapshots.filter(s => s.snapshotVersion !== 2);
    let calendarStartTs = journeyStartTs;
    if (legacySnapshots.length > 0) {
      const maxLegacyWeekNum = Math.max(...legacySnapshots.map(s => s.weekNumber));
      // Use calendar Date arithmetic (not fixed msPerDay addition) so the cutoff
      // lands at exactly 04:30:00.000 local time across DST transitions.
      const cutoffDate = new Date(
        startDay.getFullYear(),
        startDay.getMonth(),
        startDay.getDate() + (maxLegacyWeekNum * 7),
        4, 30, 0, 0
      );
      calendarStartTs = cutoffDate.getTime();
    }

    const completedWeeks = getCompletedCalendarWeeks(calendarStartTs, now);
    if (completedWeeks.length === 0) return;

    // Core biomechanics calculation from canonical profile answers
    const biomechanics = runPhysiqueCore(answers);

    const targetCals = biomechanics.targetCalories;
    const targetPro = biomechanics.macros.protein.grams;
    const targetCarbs = biomechanics.macros.carbs.grams;
    const targetFats = biomechanics.macros.fats.grams;
    const strategy = biomechanics.recommendedStrategy;

    for (const weekBounds of completedWeeks) {
      const alreadyHas = updatedSnapshots.some(s => s.weekKey === weekBounds.weekKey);
      if (alreadyHas) continue;

      // Filter logs for this specific calendar week using adherence day matching
      const weekAdherenceSet = new Set(weekBounds.adherenceDays);
      const weekFood = foodLogs.filter(f => weekAdherenceSet.has(resolveAdherenceDay(f)));
      const weekSleep = sleepLogs.filter(s => weekAdherenceSet.has(resolveAdherenceDay(s)));
      const weekWeight = weightLogs.filter(w => weekAdherenceSet.has(resolveAdherenceDay(w)));
      const weekWorkouts = workoutLogs.filter(w => weekAdherenceSet.has(resolveAdherenceDay(w)));

      // Distinct adherence days with logs in this week
      const sleepDates = new Set(weekSleep.map(s => resolveAdherenceDay(s)));
      const foodDates = new Set(weekFood.map(f => resolveAdherenceDay(f)));
      const weightDates = new Set(weekWeight.map(w => resolveAdherenceDay(w)));
      const workoutDates = new Set(weekWorkouts.map(w => resolveAdherenceDay(w)));
      const totalLoggedDays = new Set([
        ...Array.from(sleepDates),
        ...Array.from(foodDates),
        ...Array.from(weightDates),
        ...Array.from(workoutDates),
      ]).size;
      const weekLoggedDayCount = totalLoggedDays;
      const behavioralLoggedDays = new Set([
        ...Array.from(sleepDates),
        ...Array.from(foodDates),
        ...Array.from(workoutDates),
      ]).size;

      // User tenure in this calendar week:
      const signupAdherenceDay = resolveAdherenceDay({ timestamp: journeyStartTs });
      const signupAdherenceIndex = weekBounds.adherenceDays.indexOf(signupAdherenceDay);
      const isInitialWeek = signupAdherenceIndex >= 0;
      const availableDaysInWeek = isInitialWeek ? Math.max(1, 7 - signupAdherenceIndex) : 7;
      const isPartialWeek = isInitialWeek && availableDaysInWeek < 7;

      // Onboarding-ramp gate & meaningful evidence gate:
      // 1. Initial week requires available tenure >= 4 days (joined on or before Thursday).
      //    Friday, Saturday, and Sunday signups do not receive a premature weekly snapshot at first close.
      // 2. Initial week requires meaningful evidence of at least 3 logged adherence days,
      //    including at least one active behavioral tracking domain (food, sleep, or workouts).
      if (isInitialWeek && (availableDaysInWeek < 4 || totalLoggedDays < 3 || behavioralLoggedDays === 0)) continue;

      // For any subsequent week, a completely empty week is not backfilled.
      if (weekFood.length === 0 && weekSleep.length === 0 && weekWeight.length === 0 && weekWorkouts.length === 0) continue;

      const trainingSummary = computeWeeklyTrainingSummary(weekWorkouts, weekBounds.startTimestamp, weekBounds.endTimestampExclusive);

      // Compute recovery parameters evaluated at week close with domain-aware consistency
      const recoveryData = computeRecoveryData({
        foodLogs: weekFood,
        sleepLogs: weekSleep,
        weightLogs: weekWeight,
        currentTime: weekBounds.endTimestampExclusive - 1000,
        targetCals,
        targetPro,
        targetCarbs,
        targetFats,
        strategy,
        bodyweightFallback: answers.weight,
        availableDaysCount: availableDaysInWeek,
        consistencyMode: 'domain_aware',
      });

      // Compute warnings & top action
      const review = computeAdaptiveTargetReview(recoveryData, strategy, targetCals);
      
      const facts = computeTopActionFacts({ recoveryData, targetCals, targetPro, strategy });
      const actions = facts.map(factToAction);

      // Task 27 aligned domain confidence levels for Weekly Intelligence
      const foodConfidenceLevel: 'None' | 'Low' | 'Medium' | 'High' =
        foodDates.size === 0 ? 'None' : foodDates.size < 3 ? 'Low' : foodDates.size < 5 ? 'Medium' : 'High';
      const sleepConfidenceLevel: 'None' | 'Low' | 'Medium' | 'High' =
        sleepDates.size === 0 ? 'None' : sleepDates.size < 3 ? 'Low' : sleepDates.size < 5 ? 'Medium' : 'High';

      // Aggregate logging coverage percentage across available tenure days (backward-compatible)
      const dataConfidencePct = Math.min(100, Math.round((totalLoggedDays / availableDaysInWeek) * 100));

      let calAdherenceDays = 0;
      recoveryData.calsByDay.forEach(cals => {
        if (Math.abs(cals - targetCals) / targetCals <= 0.10) calAdherenceDays++;
      });

      let proAdherenceDays = 0;
      recoveryData.proByDay.forEach(pro => {
        if (pro >= targetPro - 15) proAdherenceDays++;
      });

      const calDelta = Math.round(recoveryData.avgDailyCals - targetCals);
      const proDelta = Math.round(recoveryData.avgDailyPro - targetPro);

      // Generate narratives
      let oneSentence = "No data recorded this week.";
      if (weekLoggedDayCount < 3) {
        oneSentence = "Limited data this week — log at least 3 days for a full breakdown.";
      } else if (!recoveryData.hasData) {
        oneSentence = weekWorkouts.length > 0
          ? "Workouts recorded this week — log sleep or nutrition to unlock recovery insights."
          : "Weight recorded this week — log sleep or nutrition to unlock recovery insights.";
      } else if (recoveryData.finalScore >= 80) {
        if (weekFood.length > 0 && weekSleep.length > 0) {
          if (proAdherenceDays >= 5 && calAdherenceDays >= 5) {
            oneSentence = "Strong week. Recovery remained high and protein adherence stayed consistent.";
          } else if (recoveryData.sleepScore >= 75 && recoveryData.nutritionScore >= 75) {
            oneSentence = "Strong week with high readiness across all recovery factors.";
          } else if (recoveryData.sleepScore < 75 && recoveryData.avgSleepHours > 0) {
            oneSentence = `Strong week overall. Sleep averaged ${recoveryData.avgSleepHours.toFixed(1)} hrs but recovery held up through solid nutrition.`;
          } else {
            oneSentence = "Strong week with high readiness across most recovery factors.";
          }
        } else if (weekFood.length > 0) {
          if (proAdherenceDays >= 5 && calAdherenceDays >= 5) {
            oneSentence = "Strong week. Nutrition execution remained high with consistent calorie and protein targets.";
          } else if (recoveryData.nutritionScore >= 75) {
            oneSentence = "Strong week with high nutrition adherence on tracked days.";
          } else {
            oneSentence = "Strong week overall based on your tracked nutrition.";
          }
        } else if (weekSleep.length > 0) {
          if (recoveryData.sleepScore >= 75) {
            oneSentence = "Strong week. Sleep quality and duration remained high across tracked nights.";
          } else {
            oneSentence = "Strong week overall based on your tracked sleep.";
          }
        } else {
          oneSentence = "Strong week with high readiness across tracked factors.";
        }
      } else if (recoveryData.finalScore >= 60) {
        if (weekSleep.length > 0 && recoveryData.sleepScore < 75 && recoveryData.avgSleepHours > 0 && recoveryData.avgSleepHours < 7) {
          oneSentence = (weekFood.length > 0 && recoveryData.nutritionScore >= 70)
            ? "Sleep consistency limited recovery despite solid nutrition execution."
            : `Sleep averaged ${recoveryData.avgSleepHours.toFixed(1)} hrs this week — below the recovery threshold.`;
        } else if (weekFood.length > 0 && recoveryData.nutritionScore < 75) {
          oneSentence = proAdherenceDays < 4
            ? "Protein adherence was the primary bottleneck this week."
            : "Nutrition consistency fell short of target, limiting recovery potential this week.";
        } else if (recoveryData.consistencyScore < 75) {
          oneSentence = "Incomplete tracking days made it harder to measure recovery accurately this week.";
        } else {
          oneSentence = "Moderate week — one or more recovery factors fell short of target.";
        }
      } else {
        if (weekSleep.length > 0 && recoveryData.sleepScore < 75) {
          oneSentence = `Sleep was significantly below threshold this week, limiting recovery to ${Math.round(recoveryData.finalScore)}/100.`;
        } else if (weekFood.length > 0 && recoveryData.nutritionScore < 75) {
          oneSentence = `Nutrition adherence broke down across multiple factors, limiting recovery to ${Math.round(recoveryData.finalScore)}/100.`;
        } else {
          oneSentence = `Recovery was significantly impaired this week, scoring ${Math.round(recoveryData.finalScore)}/100.`;
        }
      }

      let coachParagraph = "";
      if (weekLoggedDayCount >= 3) {
        const parts: string[] = [];
        if (recoveryData.hasData) {
          parts.push(`Your readiness scored ${Math.round(recoveryData.finalScore)}/100 this week on your ${strategy} strategy.`);
        } else {
          parts.push(`Recovery readiness requires sleep or nutrition logs to evaluate on your ${strategy} strategy.`);
        }

        if (weekSleep.length > 0 && recoveryData.avgSleepHours > 0) {
          const nights = weekSleep.length;
          const nightLabel = `${nights} tracked night${nights !== 1 ? "s" : ""}`;
          if (recoveryData.avgSleepHours >= 7.5) {
            parts.push(`Sleep averaged ${recoveryData.avgSleepHours.toFixed(1)} hours across ${nightLabel}, well above the recovery threshold.`);
          } else if (recoveryData.avgSleepHours >= 7) {
            parts.push(`Sleep averaged ${recoveryData.avgSleepHours.toFixed(1)} hours across ${nightLabel}, clearing the 7-hour minimum.`);
          } else {
            parts.push(`Sleep averaged ${recoveryData.avgSleepHours.toFixed(1)} hours across ${nightLabel} — ${(7 - recoveryData.avgSleepHours).toFixed(1)} hours short of the recovery minimum.`);
          }
        }

        if (weekFood.length > 0 && recoveryData.avgDailyCals > 0) {
          const td = weekFood.length;
          const actualProGap = Math.abs(Math.round(recoveryData.avgDailyPro - targetPro));
          if (proAdherenceDays >= 5) {
            parts.push(`Protein target was hit on ${proAdherenceDays} of ${td} tracked days, keeping muscle support consistent.`);
          } else if (proAdherenceDays > 0) {
            parts.push(`Protein target was hit on ${proAdherenceDays} of ${td} tracked days — an average shortfall of ${actualProGap > 0 ? `${actualProGap}g daily` : "less than 15g daily"}.`);
          } else {
            parts.push(`Protein target was missed on all ${td} tracked days, with an average daily shortfall of ${actualProGap}g.`);
          }

          if (Math.abs(calDelta) <= 100) {
            parts.push(`Calorie intake stayed within ${Math.abs(calDelta)} kcal of target on average.`);
          } else if (calDelta < 0) {
            parts.push(`Calories averaged ${Math.abs(calDelta)} kcal below target across tracked days.`);
          } else {
            parts.push(`Calories averaged ${calDelta} kcal above target across tracked days.`);
          }
        }

        if (recoveryData.hasReliableWeightTrend) {
          const dir = recoveryData.weeklyWeightDelta > 0 ? "+" : "";
          let weightCtx = "";
          if (strategy === "Cut") {
            if (recoveryData.ratePct >= recoveryData.expMinPct && recoveryData.ratePct <= recoveryData.expMaxPct) {
              weightCtx = ", on track for your Cut strategy";
            } else if (recoveryData.ratePct > recoveryData.expMaxPct) {
              weightCtx = recoveryData.weeklyWeightDelta > 0 ? ", gaining weight against your Cut target" : ", losing slower than the target Cut rate";
            } else {
              weightCtx = ", losing faster than the safe Cut floor";
            }
          } else if (strategy === "Lean Bulk") {
            if (recoveryData.ratePct >= recoveryData.expMinPct && recoveryData.ratePct <= recoveryData.expMaxPct) {
              weightCtx = ", on track for your Lean Bulk";
            } else if (recoveryData.ratePct < recoveryData.expMinPct) {
              weightCtx = recoveryData.weeklyWeightDelta < 0 ? ", losing weight against your Lean Bulk target" : ", gaining slower than the target Bulk rate";
            } else {
              weightCtx = ", gaining faster than the safe Bulk ceiling";
            }
          } else {
            if (recoveryData.ratePct >= recoveryData.expMinPct && recoveryData.ratePct <= recoveryData.expMaxPct) {
              weightCtx = `, on track for your ${strategy} strategy`;
            } else if (recoveryData.ratePct > recoveryData.expMaxPct) {
              weightCtx = ", drifting above your target maintenance band";
            } else {
              weightCtx = ", drifting below your target maintenance band";
            }
          }
          parts.push(`Weight moved ${dir}${recoveryData.weeklyWeightDelta.toFixed(1)} kg this week${weightCtx}.`);
        }

        if (weekFood.length > 0 || weekSleep.length > 0) {
          if (dataConfidencePct >= 70) {
            parts.push(`Data quality was high at ${dataConfidencePct}% weekly coverage.`);
          } else if (dataConfidencePct >= 40) {
            parts.push(`${dataConfidencePct}% of days had complete logs — more consistent tracking will sharpen these insights.`);
          } else if (dataConfidencePct > 0) {
            parts.push(`Only ${dataConfidencePct}% of days were fully logged, limiting the accuracy of this report.`);
          }
        }

        if (review && (review.severity === "RED" || review.severity === "AMBER")) {
          parts.push(review.reasonText);
        }

        coachParagraph = parts.join(" ");
      }

      const snapshot: WeeklySnapshot = {
        snapshotVersion: 2,
        weekKey: weekBounds.weekKey,
        weekNumber: weekBounds.isoWeekNumber,
        startDate: weekBounds.startDate,
        endDate: weekBounds.endDate,
        weekStartTimestamp: weekBounds.startTimestamp,
        weekEndTimestampExclusive: weekBounds.endTimestampExclusive,
        label: weekBounds.label,
        dayRange: weekBounds.dayRange,
        timestamp: Date.now(),
        scoreVersion: 2,
        finalScore: Math.round(recoveryData.finalScore),
        oneSentence,
        coachParagraph,
        dataConfidencePct,
        sleepScore: Math.round(recoveryData.sleepScore),
        nutritionScore: Math.round(recoveryData.nutritionScore),
        consistencyScore: Math.round(recoveryData.consistencyScore),
        weightTrendScore: Math.round(recoveryData.weightTrendScore),
        avgDailyCals: recoveryData.avgDailyCals,
        targetCals,
        calDelta,
        calAdherenceDays,
        avgDailyPro: recoveryData.avgDailyPro,
        targetPro,
        proDelta,
        proAdherenceDays,
        avgDailyCarbs: recoveryData.avgDailyCarbs,
        targetCarbs,
        avgDailyFats: recoveryData.avgDailyFats,
        targetFats,
        avgSleepHours: recoveryData.avgSleepHours,
        weeklyWeightDelta: recoveryData.weeklyWeightDelta,
        recentWeight: weekWeight,
        strategy,
        cnsStatus: !recoveryData.hasData
          ? "Insufficient Data"
          : recoveryData.finalScore >= 80
          ? "High Readiness"
          : recoveryData.finalScore >= 60
          ? "Moderate Readiness"
          : recoveryData.finalScore >= 40
          ? "Low Readiness"
          : "Critical Fatigue",
        cnsSub: review ? review.reasonText : "",
        cnsColor: !recoveryData.hasData
          ? "text-zinc-400"
          : recoveryData.finalScore >= 80
          ? "text-emerald-400"
          : recoveryData.finalScore >= 60
          ? "text-white"
          : recoveryData.finalScore >= 40
          ? "text-amber-400"
          : "text-red-400",
        warnings: recoveryData.warnings,
        topActions: actions,
        trainingSummary,
        isPartialWeek,
        availableDaysCount: availableDaysInWeek,
        totalLoggedDays,
        foodDaysCount: foodDates.size,
        sleepDaysCount: sleepDates.size,
        foodConfidence: foodConfidenceLevel,
        sleepConfidence: sleepConfidenceLevel,
      };

      updatedSnapshots.push(snapshot);
      hasNewSnapshots = true;
    }

    if (hasNewSnapshots) {
      updatedSnapshots.sort((a, b) => {
        const aTime = a.weekStartTimestamp ?? a.timestamp;
        const bTime = b.weekStartTimestamp ?? b.timestamp;
        if (aTime !== bTime) return aTime - bTime;
        return a.weekNumber - b.weekNumber;
      });
      setWeeklySnapshots(updatedSnapshots);
      saveWeeklySnapshots(updatedSnapshots);

      // Mirror to Firestore. Weekly reports were previously localStorage-ONLY —
      // the one data type in the app with no cloud copy at all — so a reinstall,
      // device change, or Android "clear storage" silently destroyed the user's
      // entire report history with no recovery path. Doc ids are deterministic
      // from weekKey or weekNumber, so this is an idempotent upsert, never duplicate weeks.
      // Fire-and-forget with an explicit catch: handleFirestoreError rethrows on
      // non-offline errors, and a failed mirror must not break local generation.
      if (auth.currentUser) {
        saveUserWeeklySnapshots(auth.currentUser.uid, updatedSnapshots).catch(err => {
          console.error("[Vaelor Snapshots] Cloud mirror failed (local copy is intact):", err);
        });
      }
    }
    } catch (err) {
      console.error("[Vaelor] Weekly snapshot generation failed; skipping this pass:", err);
    }
  }, [foodLogs, sleepLogs, weightLogs, answers, aiAnalysis, firebaseChecked, snapshotRefreshTick]);

  // Fact to Action helper inside App component scope
  function factToAction(fact: any): any {
    const foodHint = fact.foodHint;
    let title = "", context = "", action = "";
    if (fact.type === 'protein') {
      if (fact.pattern === 'lowIntake') {
        title = "Protein Drops on Lower-Intake Days";
        context = `Protein fell short on ${fact.lowProDaysCount} of ${fact.trackedProDays} tracked days — mostly on days when total calories were also low. When eating volume drops, protein tends to fall furthest.`;
        action = foodHint
          ? `On any lighter day, log ${foodHint} first. Anchoring protein before other foods prevents the gap from compounding silently.`
          : `On lighter eating days, prioritise your highest-protein meal first to lock in protein before calories fill elsewhere.`;
      } else if (fact.pattern === 'weekendDrop') {
        title = "Weekend Protein Dropoff";
        context = `Protein averages ~${Math.round(fact.wkdayProAvg)}g on weekdays but drops to ~${Math.round(fact.wkendProAvg)}g on weekends — a ${Math.round(fact.wkdayProAvg - fact.wkendProAvg)}g gap compounding your weekly shortfall.`;
        action = foodHint
          ? `This weekend, plan one meal around ${foodHint}. It alone would close most of the weekend gap before it carries into the recovery score.`
          : `Plan one structured protein meal this weekend. Unstructured days are where protein targets slip most.`;
      } else {
        title = "Consistent Protein Shortfall";
        context = `Averaging ${Math.round(fact.avgDailyPro)}g daily against a ${Math.round(fact.targetPro)}g target — a ${Math.round(fact.deficit)}g gap across all ${fact.trackedProDays} tracked days this week.`;
        action = foodHint
          ? `Add a serving of ${foodHint} to one meal daily. Based on your recent logs, this single addition would close most of the protein gap.`
          : `Prioritise a protein-first meal approach going forward. Daily gaps of this size are the hardest to recover from across a week.`;
      }
    } else if (fact.type === 'calorieDeficit') {
      if (fact.pattern === 'weekdayHeavy') {
        title = "Calorie Gap on Weekdays";
        context = `Calories average ${Math.round(fact.wkdayCalAvg)} kcal on weekdays vs ${Math.round(fact.wkendCalAvg)} kcal on weekends. The ${Math.round(fact.calDiff)} kcal shortfall is concentrated in the weekday pattern.`;
        action = `Add a consistent mid-morning or afternoon snack on work days. A small, repeatable addition closes the gap without disrupting meal structure.`;
      } else if (fact.pattern === 'weekendHeavy') {
        title = "Calorie Drop on weekends";
        context = `Weekend intake averages ${Math.round(fact.wkendCalAvg)} kcal — ${Math.round(fact.targetCals - fact.wkendCalAvg)} kcal below target. Weekdays are closer to plan at ${Math.round(fact.wkdayCalAvg)} kcal.`;
        action = `Plan one additional structured meal on weekend days. Logging meals in advance on weekends prevents the pattern from repeating.`;
      } else {
        title = `${Math.round(fact.calDiff)} kcal Daily Shortfall`;
        context = `Averaging ${Math.round(fact.avgDailyCals)} kcal against a ${Math.round(fact.targetCals)} kcal target across ${fact.trackedCalDays} tracked days.`;
        action = `Slightly increase portions at your most frequent logged meal. A ${Math.round(fact.calDiff / 2)}–${Math.round(fact.calDiff)} kcal addition distributed across two meals is the cleanest fix.`;
      }
    } else if (fact.type === 'calorieSurplus') {
      title = `${Math.round(fact.surplus)} kcal Daily Surplus`;
      context = `Averaging ${Math.round(fact.avgDailyCals)} kcal against a ${Math.round(fact.targetCals)} kcal target — a ${Math.round(fact.surplus)} kcal surplus across tracked days.`;
      action = `Review the portion size at your most calorie-dense logged meal. A reduction of ${Math.round(fact.surplus * 0.6)}–${Math.round(fact.surplus)} kcal at one sitting is usually enough to realign.`;
    } else if (fact.type === 'sleep') {
      const avgHrsFmt = `${Math.floor(fact.avgSleepHours)}h ${Math.round((fact.avgSleepHours % 1) * 60)}m`;
      if (fact.pattern === 'consistency') {
        title = "Inconsistent Sleep Schedule";
        context = `Sleep duration swings ~${(Math.round(fact.sleepVariance * 10) / 10).toFixed(1)} hrs between nights this week. Variable bedtimes disrupt the slow-wave and REM cycles that drive muscle repair and CNS recovery.`;
        action = `Set one fixed wake-up time and hold it for 7 days regardless of bedtime. Consistent wake times reset circadian rhythm faster than any other single sleep intervention.`;
      } else {
        title = "Sleep Below Recovery Threshold";
        context = `Averaging ${avgHrsFmt} nightly — ${Math.floor(fact.sleepDeficit)}h ${Math.round((fact.sleepDeficit % 1) * 60)}m below the 7-hour recovery minimum. Sleep is the highest-weighted factor in the recovery score at 35%.`;
        action = `Shift your nightly bedtime ${Math.round(fact.sleepDeficit * 60)} minutes earlier and maintain it consistently. Brief, consistent extensions compound faster than a single long recovery night.`;
      }
    } else if (fact.type === 'weightTrend') {
      const wd = fact.weeklyWeightDelta;
      if (fact.pattern === 'cutGain') {
        title = "Weight Trending Up on a Cut";
        context = `Weight moved +${wd.toFixed(1)} kg this week against your Cut deficit target.`;
        action = `Audit the largest calorie meal in your recent logs. Reducing one high-calorie addition is usually enough to realign the weekly balance.`;
      } else if (fact.pattern === 'cutLossFast') {
        title = "Dropping Weight Too Fast";
        context = `Losing ${Math.abs(wd).toFixed(1)} kg/wk on a Cut — exceeding the safe fat loss rate.`;
        action = `Add 200–250 kcal to your daily intake distributed across meals. Slowing the rate protects lean tissue.`;
      } else if (fact.pattern === 'bulkLoss') {
        title = "Weight Dropping on a Bulk";
        context = `Weight dropped ${Math.abs(wd).toFixed(1)} kg this week while targeting a Lean Bulk surplus.`;
        action = `Add 200–300 kcal to the meal closest to training. Closing the energy gap is the highest-priority recovery action for the upcoming week.`;
      } else {
        title = "Gaining Faster Than Planned";
        context = `+${wd.toFixed(1)} kg this week exceeds the recommended Lean Bulk surplus ceiling.`;
        action = `Reduce your highest-calorie logged meal by 150–200 kcal over the next several days and re-evaluate the trend before making larger adjustments.`;
      }
    } else if (fact.type === 'consistency') {
      title = "Recovery Data Gaps";
      context = `${fact.missingDays} of the last 7 days ${fact.missingDays === 1 ? "has" : "have"} missing sleep or food logs${fact.missingDayNames.length > 0 ? ` (${fact.missingDayNames.slice(0, 3).join(", ")})` : ""}. Incomplete days lower the score directly via the 20% consistency weighting.`;
      action = `Aim for complete daily sleep and meal logs going forward. Consistent entries sharpen weekly recovery and adaptive target accuracy.`;
    }
    return { title, context, action, impact: fact.impact };
  }

  const handleAddFoodLog = async (log: FoodLog): Promise<boolean> => {
    if (!isHealthConsentActive()) {
      showSyncError("Health data consent is required to log food or nutrition data. Please enable consent in Profile ▸ Settings.");
      return false;
    }
    // Free-tier daily cap (10/day; Plus/trial unlimited).
    if (!isPremiumAccess(subscriptionState, undefined, getCachedPaidEntitlementVerification())) {
      const { allowed } = await tryConsumeUsage("foodLog");
      if (!allowed) {
        setFoodLogLimitReached(true);
        return false;
      }
    }

    // Local-first, and fully decoupled from React's batched render cycle. The
    // AUTHORITATIVE local write is a synchronous localStorage read-modify-write:
    // when several foods are logged in the same tick (a meal template logs N
    // items via forEach), each call re-reads the freshly-persisted array and
    // appends to it, so every entry survives — not just the final one. React
    // state is then set to that same complete array for the UI. The cloud write
    // stays best-effort and never rolls back local data on failure.
    //
    // Stamp adherenceDay HERE — the single choke point every UI creation path
    // (manual entry, NI search, meal templates, barcode scan) funnels through —
    // rather than at each of those call sites. See FoodLog's doc comment.
    const stampedLog: FoodLog = { ...log, adherenceDay: log.adherenceDay ?? getAdherenceDateStr(log.timestamp) };
    const localFood = loadFoodLogs();
    if (localFood === null) {
      showSyncError("This entry could not be saved on this device.");
      return false;
    } else {
      const next = [...localFood, stampedLog];
      saveFoodLogs(next);
      setFoodLogs(next);
    }
    if (auth.currentUser) {
      try {
        await saveUserFoodLog(auth.currentUser.uid, stampedLog);
      } catch (err) {
        console.error("[Vaelor Sync] Food log cloud save failed:", err);
        if (localFood !== null) {
          showSyncError("Food entry saved locally but could not sync to cloud. It will upload automatically on next login.");
        }
      }
    }
    return true;
  };

  // ── Meal template mutations ───────────────────────────────────────────────────
  // Local-first: localStorage + state commit immediately; Firestore sync is a
  // background best-effort. ProgressScreen calls these via props.
  const handleAddTemplate = (template: MealTemplate) => {
    if (!isHealthConsentActive()) {
      showSyncError("Health data consent is required to save meal templates. Please enable consent in Profile ▸ Settings.");
      return;
    }
    const updated = saveTemplate(template);  // localStorage (enforces cap + tombstone preservation)
    if (updated === null) {
      showSyncError("This template could not be saved on this device.");
      return;
    }
    setTemplates(updated);
    if (CLOUD_SYNC_ENABLED && auth.currentUser?.uid) {
      saveUserTemplate(auth.currentUser.uid, template).catch((e) => {
        console.error("[Templates] Failed to sync new template to Firestore:", e);
        showSyncError("Meal template saved locally but could not sync to cloud. It will upload automatically on next login.");
      });
    }
  };

  const handleDeleteTemplate = (id: string) => {
    markTemplateDeletedLocally(id);   // localStorage tombstone — survives until cloud delete confirms
    setTemplates(loadTemplates() ?? []);     // re-read: tombstoned entry filtered out of the UI list
    if (CLOUD_SYNC_ENABLED && auth.currentUser?.uid) {
      deleteUserTemplate(auth.currentUser.uid, id)
        .then(() => removeTombstone(id))
        .catch((e) => console.warn(`[Templates] Failed to delete "${id}" from Firestore:`, e));
    }
  };

  // Local-first, mirrors handleAddFoodLog's synchronous read-modify-write —
  // no daily cap in v1 (Training logging is free-tier unlimited; only the
  // Recommended Sets number itself is Plus-gated, checked in the UI layer).
  // Stamps adherenceDay the same way handleAddFoodLog does, so workout logs
  // respect the same 4:30 AM local-time day boundary as food/sleep/weight
  // logs — required for any future Recovery Engine correlation with training.
  const handleAddWorkoutLog = (log: WorkoutLog) => {
    if (!isHealthConsentActive()) {
      showSyncError("Health data consent is required to log workout data. Please enable consent in Profile ▸ Settings.");
      return;
    }
    const stampedLog: WorkoutLog = { ...log, adherenceDay: log.adherenceDay ?? getAdherenceDateStr(log.timestamp) };
    const localWorkout = loadWorkoutLogs();
    if (localWorkout === null) {
      showSyncError("This entry could not be saved on this device.");
    } else {
      const next = [...localWorkout, stampedLog];
      saveWorkoutLogs(next);
      setWorkoutLogs(next);
    }
    if (auth.currentUser) {
      saveUserWorkoutLog(auth.currentUser.uid, stampedLog).catch((err) => {
        console.error("[Vaelor Sync] Workout log cloud save failed:", err);
        if (localWorkout !== null) {
          showSyncError("Workout entry saved locally but could not sync to cloud. It will upload automatically on next login.");
        }
      });
    }
  };

  const handleAddWorkoutTemplate = (template: WorkoutTemplate) => {
    if (!isHealthConsentActive()) {
      showSyncError("Health data consent is required to save workout templates. Please enable consent in Profile ▸ Settings.");
      return;
    }
    const updated = saveWorkoutTemplate(template); // localStorage (enforces cap)
    if (updated === null) {
      showSyncError("This template could not be saved on this device.");
      return;
    }
    setWorkoutTemplates(updated);
    if (CLOUD_SYNC_ENABLED && auth.currentUser?.uid) {
      saveUserWorkoutTemplate(auth.currentUser.uid, template).catch((e) => {
        console.error("[WorkoutTemplates] Failed to sync new template to Firestore:", e);
        showSyncError("Workout template saved locally but could not sync to cloud. It will upload automatically on next login.");
      });
    }
  };

  const handleDeleteWorkoutLog = async (id: string) => {
    // See handleDeleteFoodLog: neither, or both.
    const localWorkout = loadWorkoutLogs();
    if (localWorkout === null) {
      showSyncError("This entry could not be deleted on this device.");
      return;
    }
    addToDeletedLogs(id);
    const updated = localWorkout.filter((log) => log.id !== id);
    setWorkoutLogs(updated);
    saveWorkoutLogs(updated);
    if (auth.currentUser) {
      try {
        await deleteUserWorkoutLog(auth.currentUser.uid, id);
      } catch (err) {
        console.error("[Vaelor Sync] Workout log cloud delete failed:", err);
        showSyncError("Workout entry removed locally but cloud delete failed. It may reappear on next login — please try again when online.");
      }
    }
  };

  const handleDeleteWorkoutTemplate = (id: string) => {
    markWorkoutTemplateDeletedLocally(id);  // localStorage tombstone — survives until cloud delete confirms
    setWorkoutTemplates(loadWorkoutTemplates() ?? []);  // re-read: tombstoned entry filtered out of the UI list
    if (CLOUD_SYNC_ENABLED && auth.currentUser?.uid) {
      deleteUserWorkoutTemplate(auth.currentUser.uid, id)
        .then(() => removeWorkoutTombstone(id))
        .catch((e) => console.warn(`[WorkoutTemplates] Failed to delete "${id}" from Firestore:`, e));
    }
  };

  const handleAddSleepLog = async (log: SleepLog) => {
    if (!isHealthConsentActive()) {
      showSyncError("Health data consent is required to log sleep data. Please enable consent in Profile ▸ Settings.");
      return;
    }
    // Stamp adherenceDay HERE (see FoodLog's doc comment / handleAddFoodLog).
    const stampedLog: SleepLog = { ...log, adherenceDay: log.adherenceDay ?? getAdherenceDateStr(log.timestamp) };
    const localSleep = loadSleepLogs();
    if (localSleep === null) {
      showSyncError("This entry could not be saved on this device.");
    } else {
      const updated = [...localSleep, stampedLog];
      setSleepLogs(updated);
      saveSleepLogs(updated);
    }
    if (auth.currentUser) {
      try {
        await saveUserSleepLog(auth.currentUser.uid, stampedLog);
      } catch (err) {
        console.error("[Vaelor Sync] Sleep log cloud save failed:", err);
        showSyncError("Sleep entry saved locally but could not sync to cloud. It will upload automatically on next login.");
      }
    }
  };

  const handleAddWeightLog = async (log: WeightLog) => {
    if (!isHealthConsentActive()) {
      showSyncError("Health data consent is required to log weight data. Please enable consent in Profile ▸ Settings.");
      return;
    }
    // Stamp adherenceDay HERE (see FoodLog's doc comment / handleAddFoodLog).
    const stampedLog: WeightLog = { ...log, adherenceDay: log.adherenceDay ?? getAdherenceDateStr(log.timestamp) };
    const localWeight = loadWeightLogs();
    if (localWeight === null) {
      showSyncError("This entry could not be saved on this device.");
    } else {
      const updated = [...localWeight, stampedLog];
      setWeightLogs(updated);
      saveWeightLogs(updated);
    }
    if (auth.currentUser) {
      try {
        await saveUserWeightLog(auth.currentUser.uid, stampedLog);
      } catch (err) {
        console.error("[Vaelor Sync] Weight log cloud save failed:", err);
        showSyncError("Weight entry saved locally but could not sync to cloud. It will upload automatically on next login.");
      }
    }
  };

  const handleDeleteWeightLog = async (id: string) => {
    // See handleDeleteFoodLog: neither, or both.
    const localWeight = loadWeightLogs();
    if (localWeight === null) {
      showSyncError("This entry could not be deleted on this device.");
      return;
    }
    addToDeletedLogs(id);
    const updated = localWeight.filter((log) => log.id !== id);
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
    // See handleDeleteFoodLog: neither, or both.
    const localSleep = loadSleepLogs();
    if (localSleep === null) {
      showSyncError("This entry could not be deleted on this device.");
      return;
    }
    addToDeletedLogs(id);
    const updated = localSleep.filter((log) => log.id !== id);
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

  const handleDeleteFoodLog = async (id: string) => {
    // Deletes bail entirely rather than partially applying, unlike the add
    // handlers above. Tombstoning or deleting from the cloud while the local
    // copy is unreadable would leave the two permanently disagreeing: the log
    // gone from Firestore, still present locally, and no durable tombstone to
    // stop the next merge resurrecting it. Neither, or both.
    const localFood = loadFoodLogs();
    if (localFood === null) {
      showSyncError("This entry could not be deleted on this device.");
      return;
    }
    addToDeletedLogs(id);
    const updated = localFood.filter((log) => log.id !== id);
    setFoodLogs(updated);
    saveFoodLogs(updated);
    if (auth.currentUser) {
      try {
        await deleteUserFoodLog(auth.currentUser.uid, id);
      } catch (err) {
        console.error("[Vaelor Sync] Food log cloud delete failed:", err);
        showSyncError("Food entry removed locally but cloud delete failed. It may reappear on next login — please try again when online.");
      }
    }
  };

  const appTransitionKey = useMemo(() => {
    const firstSeg = location.pathname.split("/")[1] || "";
    const appRoutes = [
      "dashboard", "nutrition", "training", "progress", "recovery", "weekly-report", "profile", "settings", "account", "about",
      "preview-dashboard", "preview-nutrition", "preview-training", "preview-progress", "preview-recovery", "preview-weekly-report", "preview-profile", "preview-settings", "preview-account", "preview-about", "preview-data"
    ];
    if (appRoutes.includes(firstSeg)) {
      return "app-group";
    }
    return firstSeg || "/";
  }, [location.pathname]);

  // Public hosted legal pages (sourced from docs/legal/*.md). Rendered as a
  // standalone branch — outside the auth/loader gate and the app's
  // AnimatePresence screen-transition system — so they load instantly for
  // anyone (Play Store / compliance require a public, unauthenticated URL).
  const legalDocMap: Record<string, "privacy" | "terms" | "medical" | "grievance" | "subscription" | "refund"> = {
    "/legal/privacy": "privacy",
    "/legal/terms": "terms",
    "/legal/medical-disclaimer": "medical",
    "/legal/contact": "grievance",
    "/legal/subscription": "subscription",
    "/legal/refund": "refund",
  };
  const matchedLegalDoc = legalDocMap[location.pathname];
  if (matchedLegalDoc) {
    return (
      <div className={`w-full h-full relative overflow-hidden ${BACKGROUND.canvas} ${FONT.body}`}>
        <ScreenErrorBoundary screenName={`legal-${matchedLegalDoc}`}>
          <Suspense fallback={<ScreenFallback />}>
            <LegalPage doc={matchedLegalDoc} />
          </Suspense>
        </ScreenErrorBoundary>
      </div>
    );
  }

  if (!isVisualLoadingComplete) {
    return (
      <div className={`w-full h-full flex flex-col justify-center items-center ${BACKGROUND.canvas} text-center p-8 relative overflow-hidden ${FONT.body} select-none`}>
        {/* Subtle ambient radial sheen on neutral-gray canvas */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.015)_0%,transparent_70%)] pointer-events-none" />

        {/* Centered Vaelor Symbol + Wordmark */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col items-center justify-center relative z-10"
        >
          <div className="mb-4 flex items-center justify-center">
            <img
              src="/vaelor-logo.png"
              aria-hidden="true"
              alt=""
              className="theme-invertible-logo"
              style={{
                display: 'block',
                width: '240px',
                maxWidth: '75vw',
                height: '60px',
                objectFit: 'cover',
                objectPosition: 'center 42%',
                margin: '0 auto',
              }}
            />
          </div>
          <div className="flex items-center justify-center">
            <img
              src="/vaelor-logo.png"
              alt="VAELOR"
              className="theme-invertible-logo"
              style={{
                display: 'block',
                width: '280px',
                maxWidth: '80vw',
                height: '22px',
                objectFit: 'cover',
                objectPosition: 'center 65%',
                margin: '0 auto',
              }}
            />
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className={`w-full h-full relative overflow-hidden ${BACKGROUND.canvas} ${FONT.body}`}>
      <AnimatePresence mode="wait">
        <motion.div key={appTransitionKey} className="w-full h-full">
          <Routes location={location}>
            {/* Core Onboarding Sequence Routes */}
            <Route path="/" element={
              <motion.div key="welcome" data-theme="dark" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full bg-[var(--bg-canvas)]">
               <ScreenErrorBoundary screenName="welcome">
                <WelcomeScreen
                  onStart={() => {
                    // Start fresh: wipe temporary credentials and reset React memory state to onboarding cleanly
                    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS);
                    localStorage.removeItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS);
                    // Deliberately restarting onboarding must also drop any saved
                    // in-progress draft, or the resume-from-interruption feature
                    // would repopulate the form with the run they just abandoned.
                    // Keep in sync with ONBOARDING_DRAFT_KEY in OnboardingFlow.tsx
                    // (literal here to avoid pulling that lazy chunk into main).
                    localStorage.removeItem("vaelor_onboarding_draft");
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
                      ? (!!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS) && ((!!user && localStorage.getItem("vaelor_cache_owner_uid") === user.uid) || startupState === "CACHED_READY")) 
                      : !!localStorage.getItem(LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS)
                  }
                  onGoogleSignIn={handleGoogleSignIn}
                  isAuthed={!CLOUD_SYNC_ENABLED || !!user || startupState === "CACHED_READY"}
                  autherName={user?.displayName || undefined}
                  isAuthLoading={isAuthLoading}
                  authError={authError}
                  onClearError={() => setAuthError(null)}
                  onLogout={handleLogout}
                />
               </ScreenErrorBoundary>
              </motion.div>
            } />
            <Route path="/intro" element={
              <motion.div key="intro" data-theme="dark" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full bg-[var(--bg-canvas)]">
               <ScreenErrorBoundary screenName="intro">
                <Suspense fallback={<ScreenFallback />}>
                <IntroSequenceScreen
                  onComplete={() => {
                    safeSetItem("hasSeenIntro", "true");
                    navigate('/onboarding');
                  }}
                  onSkip={() => {
                    safeSetItem("hasSeenIntro", "true");
                    navigate('/onboarding');
                  }}
                />
                </Suspense>
               </ScreenErrorBoundary>
              </motion.div>
            } />
            <Route path="/onboarding" element={
              <motion.div key="onboarding" data-theme="dark" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full bg-[var(--bg-canvas)]">
               <ScreenErrorBoundary screenName="onboarding">
                <Suspense fallback={<ScreenFallback />}>
                <OnboardingFlow onComplete={handleOnboardingComplete} onBackToWelcome={() => navigate('/')} />
                </Suspense>
               </ScreenErrorBoundary>
              </motion.div>
            } />

            <Route path="/analyzing" element={
              // Guard against an infinite "Calibrating Intelligence" hold: this
              // screen waits for isReady, which never flips if the route was
              // reached abnormally (deep link / restored tab) with no profile and
              // nothing analyzing. Redirect such entries back to onboarding.
              (!answers && !isAnalyzing) ? <Navigate to="/onboarding" replace /> : (
              <motion.div key="analyzing" data-theme="dark" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full bg-[var(--bg-canvas)]">
               <ScreenErrorBoundary screenName="analyzing">
                <Suspense fallback={<ScreenFallback />}>
                <AnalysisScreen
                  onComplete={() => {
                    safeSetItem("hasSeenIntro", "true");
                    safeSetItem("hasCompletedOnboarding", "true");
                    safeSetItem("hasCreatedProfile", "true");
                    navigate('/trial-activation');
                  }}
                  isReady={!isAnalyzing && aiAnalysis !== null}
                />
                </Suspense>
               </ScreenErrorBoundary>
              </motion.div>
              )
            } />

            <Route path="/trial-activation" element={
              <motion.div key="trial-activation" data-theme="dark" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full bg-[var(--bg-canvas)]">
               <ScreenErrorBoundary screenName="trial-activation">
                <TrialActivationRoute
                  onStartTrial={handleStartVaelorPlusTrial}
                  onContinue={() => navigate('/dashboard')}
                />
               </ScreenErrorBoundary>
              </motion.div>
            } />

            <Route path="/trial-expired" element={
              <motion.div key="trial-expired" data-theme="dark" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full bg-[var(--bg-canvas)]">
               <ScreenErrorBoundary screenName="trial-expired">
                <TrialExpiryRoute
                  subscriptionState={subscriptionState}
                  onDismiss={handleDismissTrialExpiry}
                  onGoToDashboard={() => navigate('/dashboard')}
                  onGoToVaelorPlus={() => navigate('/profile/premium')}
                />
               </ScreenErrorBoundary>
              </motion.div>
            } />

            <Route path="/profile-setup" element={
              <motion.div key="profile-setup" data-theme="dark" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="w-full h-full bg-[var(--bg-canvas)]">
               <ScreenErrorBoundary screenName="profile-setup">
                <Suspense fallback={<ScreenFallback />}>
                <AnalysisScreen
                  onComplete={() => {
                    safeSetItem("hasSeenIntro", "true");
                    safeSetItem("hasCompletedOnboarding", "true");
                    safeSetItem("hasCreatedProfile", "true");
                    navigate('/dashboard');
                  }}
                  isReady={!isAnalyzing && aiAnalysis !== null}
                />
                </Suspense>
               </ScreenErrorBoundary>
              </motion.div>
            } />

            {/* Standard Dashboard, Submenu Settings, Data and Custom Sub-Tabs Routes */}
            <Route path="/dashboard" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/nutrition" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/nutrition/food-logger" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/nutrition/meal-templates" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/training" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/progress" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/recovery" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/weekly-report" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/profile" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/settings" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/account" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/about" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/profile/edit" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/profile/logout_confirm" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/profile/settings" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/profile/account" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/profile/about" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/profile/legal" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />
            <Route path="/profile/premium" element={<StandardAppScreen onRefresh={handleRefresh} user={user} answers={answers} aiAnalysis={aiAnalysis} onLogout={handleLogout} onReset={handleReset} onEraseAllData={handleEraseAllData}onUpdateAnswers={handleUpdateAnswers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} snapshots={weeklySnapshots} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} onGoogleSignIn={handleGoogleSignIn} syncError={syncError} showSyncError={showSyncError} onDismissSyncError={dismissSyncError} onDeleteAccount={handleDeleteAccount} subscriptionState={subscriptionState} foodLogLimitReached={foodLogLimitReached} onDismissFoodLogLimit={() => setFoodLogLimitReached(false)} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEntitlementChange={applyCustomerInfo} />} />

            {/* Preview-Based Simulated Ecosystem Routes */}
            <Route path="/preview-dashboard" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-nutrition" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-nutrition/food-logger" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-nutrition/meal-templates" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-training" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-progress" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-recovery" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-weekly-report" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} snapshots={weeklySnapshots} />} />
            <Route path="/preview-profile" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-settings" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-account" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-about" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-data" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-profile/edit" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-profile/logout_confirm" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-profile/settings" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-profile/account" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-profile/about" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-profile/legal" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />
            <Route path="/preview-profile/premium" element={<PreviewAppScreen onRefresh={handleRefresh} showSyncError={showSyncError} onLogout={handleLogout} onReset={handleReset} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={handleAddFoodLog} onAddSleepLog={handleAddSleepLog} onAddWeightLog={handleAddWeightLog} onDeleteWeightLog={handleDeleteWeightLog} onDeleteSleepLog={handleDeleteSleepLog} onDeleteFoodLog={handleDeleteFoodLog} templates={templates} onAddTemplate={handleAddTemplate} onDeleteTemplate={handleDeleteTemplate} workoutLogs={workoutLogs} workoutTemplates={workoutTemplates} onAddWorkoutLog={handleAddWorkoutLog} onAddWorkoutTemplate={handleAddWorkoutTemplate} onDeleteWorkoutLog={handleDeleteWorkoutLog} onDeleteWorkoutTemplate={handleDeleteWorkoutTemplate} onEraseAllData={handleEraseAllData} />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
      {/* DevToggle gated on the exact same condition it already checks internally
          (!import.meta.env.PROD) — this is a bundle-inclusion optimization only,
          not a behavior change. isDevEnvironment is deliberately NOT used here
          since it additionally covers /preview-* production routes, where
          DevToggle's onboarding-state-bypass tool has never been shown. */}
      {!import.meta.env.PROD && (
        <Suspense fallback={null}>
          <DevToggle />
        </Suspense>
      )}
      {isDevEnvironment && (
        <Suspense fallback={null}>
        <DebugConsole
          renderCount={appRenderCount.current}
          globalCalorieTarget={
            answers 
              ? runPhysiqueCore(answers).targetCalories
              : 0
          }
          authState={user ? (import.meta.env.DEV ? `AUTHENTICATED (${user.email || user.uid})` : "AUTHENTICATED") : (CLOUD_SYNC_ENABLED ? "NOT_AUTHENTICATED (Cloud Sync Active)" : "AUTHENTICATED (Offline Mode)")}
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
        </Suspense>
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
