import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { User, Edit3, LogOut, ArrowLeft, FileText, Mail, Trash2, Sun, Moon, Check, Bell, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, SubscriptionState } from "../../types";
import type { CustomerInfo } from "@revenuecat/purchases-capacitor";
import { EditProfileMenu } from "./EditProfileMenu";
import { VaelorPlusSection } from "./VaelorPlusSection";
import { User as FirebaseUser } from "firebase/auth";
import { isFirebaseSetupPlaceholder, CLOUD_SYNC_ENABLED, getCachedVaelorId, fetchVaelorId, saveUserHealthDataConsent } from "../../utils/firebase";
import { safeSetItem } from "../../utils/storageSync";
import { resolveEffectiveTier, trialDaysRemaining, TEMPORARY_ALL_ACCESS_OVERRIDE } from "../../utils/subscription";
import { getCachedPaidEntitlementVerification } from "../../utils/revenuecat";
import { useTheme } from "../../context/ThemeContext";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../../styles/colors";
import { BACKDROP, ELEVATION } from "../../styles/elevation";
import { RADIUS, CARD_RADIUS } from "../../styles/radii";
import { TYPE } from "../../styles/typography";
import { badge, statusDot } from "../../styles/badges";
import { button } from "../../styles/buttons";
import { SUPPORT_EMAIL, LEGAL_ROUTES } from "../../config/legal";
import { createHealthDataConsentRecord, saveHealthDataConsent, loadHealthDataConsent, hasValidHealthConsent } from "../../utils/consent";
import { loadNotificationPrefs, saveNotificationPrefs, NotificationPrefs, DEFAULT_NOTIFICATION_PREFS } from "../../utils/storageSync";
import { requestNotificationPermission, syncMealReminders, MealType } from "../../utils/notificationEngine";
import { useBackHandler } from "../../utils/backButtonRegistry";

interface ProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void; // closing the entire drawer
  user: FirebaseUser | null;
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onUpdateAnswers: (updates: Partial<OnboardingAnswers>) => void;
  onLogout: () => void;
  onEraseAllData?: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  activeSection: string | null;
  onSectionChange: (section: string | null) => void;
  onGoogleSignIn?: () => Promise<boolean>;
  subscriptionState?: SubscriptionState | null;
  onEntitlementChange?: (info: CustomerInfo) => void | Promise<void>;
  showSyncError?: (msg: string) => void;
  vaelorId?: number | null;
}

export function ProfileDrawer({ 
  isOpen, 
  onClose, 
  user,
  answers, 
  foodLogs: _foodLogs,
  sleepLogs: _sleepLogs,
  weightLogs: _weightLogs,
  onUpdateAnswers, 
  onLogout,
  onEraseAllData,
  onDeleteAccount,
  activeSection,
  onSectionChange,
  onGoogleSignIn,
  subscriptionState,
  onEntitlementChange,
  showSyncError,
  vaelorId
}: ProfileDrawerProps) {
  const prefersReducedMotion = useReducedMotion();

  const navigate = useNavigate();
  const { resolvedTheme, setPreference: setThemePreference } = useTheme();
  const isLight = resolvedTheme === "light";

  const [resolvedVaelorId, setResolvedVaelorId] = useState<number | null>(() => vaelorId ?? getCachedVaelorId(user?.uid));

  useEffect(() => {
    if (vaelorId) {
      setResolvedVaelorId(vaelorId);
    } else if (user?.uid) {
      const cached = getCachedVaelorId(user.uid);
      if (cached) {
        setResolvedVaelorId(cached);
      } else {
        fetchVaelorId(user.uid).then((id) => {
          if (id) setResolvedVaelorId(id);
        });
      }
    }
  }, [vaelorId, user?.uid]);

  // Local state for erase confirmation modal
  const [showEraseConfirm, setShowEraseConfirm] = useState(false);

  // Local state for meal reminder notifications
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs() ?? DEFAULT_NOTIFICATION_PREFS);
  const notificationPrefsRef = useRef(notificationPrefs);
  notificationPrefsRef.current = notificationPrefs;

  // Check notification permissions once when entering "settings" (not on every time edit).
  useEffect(() => {
    if (activeSection !== "settings" || !Capacitor.isNativePlatform()) return;

    const currentPrefs = notificationPrefsRef.current;
    const hasAnyEnabled = Object.values(currentPrefs).some((m) => m.enabled);
    if (!hasAnyEnabled) return;

    LocalNotifications.checkPermissions()
      .then(async (status) => {
        if (status.display === "prompt") {
          const granted = await requestNotificationPermission();
          if (granted) {
            await syncMealReminders(notificationPrefsRef.current);
          }
        } else if (status.display === "granted") {
          await syncMealReminders(notificationPrefsRef.current);
        }
      })
      .catch((e) => console.warn("[ProfileDrawer] Permission check error:", e));
  }, [activeSection]);

  // Both handlers below derive the write from a FRESH read of storage, not from
  // `notificationPrefs` state. Two reasons, in order of severity:
  //
  //  1. State is seeded at mount by `loadNotificationPrefs() ?? DEFAULT_...`.
  //     If that read failed, state holds DEFAULTS, and writing state back would
  //     overwrite the user's real settings with defaults on the first toggle.
  //     A null read now aborts the write instead. Same defect class as task 1's
  //     handleAddFoodLog; this copies that handler's shape deliberately.
  //  2. It also removes the stale-closure race the previous functional-updater
  //     form existed to dodge. localStorage is the shared source of truth here
  //     and `saveNotificationPrefs` commits synchronously, so a second tap
  //     always reads the first tap's committed value. That is a stronger
  //     guarantee than `setState(prev => ...)` gave, not a weaker one.
  const handleToggleMeal = async (meal: MealType) => {
    const stored = loadNotificationPrefs();
    if (stored === null) {
      showSyncError?.("Reminder settings could not be read on this device, so this change was not saved.");
      return;
    }

    const nextEnabled = !stored[meal].enabled;
    if (nextEnabled) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        return;
      }
    }

    const next: NotificationPrefs = {
      ...stored,
      [meal]: { ...stored[meal], enabled: nextEnabled },
    };
    saveNotificationPrefs(next);
    setNotificationPrefs(next);
    syncMealReminders(next);
  };

  const handleTimeChange = (meal: MealType, timeString: string) => {
    if (!timeString) return;
    const [hStr, mStr] = timeString.split(":");
    const hour = parseInt(hStr, 10);
    const minute = parseInt(mStr, 10);

    if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return;
    }

    const stored = loadNotificationPrefs();
    if (stored === null) {
      showSyncError?.("Reminder settings could not be read on this device, so this change was not saved.");
      return;
    }

    const currentMeal = stored[meal];
    const next: NotificationPrefs = {
      ...stored,
      [meal]: { ...currentMeal, hour, minute },
    };
    saveNotificationPrefs(next);
    setNotificationPrefs(next);
    if (currentMeal.enabled) {
      syncMealReminders(next);
    }
  };

  // Legal-consent gates for Google Sign-In (Task 30).
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [agreedToHealthConsent, setAgreedToHealthConsent] = useState(false);
  const [hasGrantedHealthConsent, setHasGrantedHealthConsent] = useState(() => hasValidHealthConsent(loadHealthDataConsent()));

  const handleConnectGoogleWithConsent = async () => {
    if (!agreedToTerms || !agreedToHealthConsent) return;
    try {
      const success = await onGoogleSignIn?.();
      if (success) {
        setHasGrantedHealthConsent(true);
      } else {
        setHasGrantedHealthConsent(hasValidHealthConsent(loadHealthDataConsent()));
      }
    } catch {
      setHasGrantedHealthConsent(hasValidHealthConsent(loadHealthDataConsent()));
    }
  };

  const handleExplicitGrantHealthConsent = () => {
    const record = createHealthDataConsentRecord(true);
    if (!saveHealthDataConsent(record)) {
      showSyncError?.("Could not save health data consent on this device.");
      return;
    }
    setHasGrantedHealthConsent(true);
    if (user?.uid) {
      saveUserHealthDataConsent(user.uid, record).catch((err) => {
        console.error("[ProfileDrawer] Failed to persist granted healthDataConsent:", err);
        showSyncError?.("Consent saved on this device, but could not sync to cloud.");
      });
    }
  };

  const handleWithdrawHealthConsent = () => {
    const record = createHealthDataConsentRecord(false);
    if (!saveHealthDataConsent(record)) {
      showSyncError?.("Could not update health data consent on this device.");
      return;
    }
    setHasGrantedHealthConsent(false);
    if (user?.uid) {
      saveUserHealthDataConsent(user.uid, record).catch((err) => {
        console.error("[ProfileDrawer] Failed to persist withdrawn healthDataConsent:", err);
        showSyncError?.("Consent withdrawal saved on this device, but could not sync to cloud.");
      });
    }
  };

  // Delete Account flow state. Distinct from erase: escalated (typed DELETE),
  // re-authenticates, and removes the account entirely.
  const [deletePhase, setDeletePhase] = useState<"idle" | "confirm" | "deleting" | "error">("idle");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const DELETE_KEYWORD = "DELETE";

  const closeDeleteFlow = () => {
    setDeletePhase("idle");
    setDeleteConfirmText("");
    setDeleteError(null);
  };

  const runDeleteAccount = async () => {
    if (!onDeleteAccount) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setDeletePhase("error");
      setDeleteError("You're offline. Deleting your account requires an internet connection.");
      return;
    }
    setDeletePhase("deleting");
    setDeleteError(null);
    try {
      // On success the app resets to the Welcome screen and this drawer unmounts,
      // so no post-success state update is needed here.
      await onDeleteAccount();
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const message = err instanceof Error ? err.message : String(err);
      setDeletePhase("error");
      if (message === "offline") {
        setDeleteError("You're offline. Deleting your account requires an internet connection.");
      } else if (
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request" ||
        /cancel/i.test(message)
      ) {
        setDeleteError("Re-authentication was cancelled. No changes were made — your account is safe.");
      } else if (code === "auth/user-mismatch") {
        setDeleteError("Please re-authenticate with the same Google account you're signed in with.");
      } else {
        setDeleteError("Account deletion couldn't be completed. Some data may already be removed — please try again.");
      }
    }
  };

  const effectiveTier = resolveEffectiveTier(subscriptionState, undefined, getCachedPaidEntitlementVerification());
  const daysLeftInTrial = trialDaysRemaining(subscriptionState);

  const handleBack = () => {
    onSectionChange(null); // return to main Profile
  };

  const handleClose = () => {
    onClose();
  };

  // Layered Back & Escape dismissal: topmost modal -> active submenu -> drawer.
  const handleLayeredDismiss = () => {
    if (deletePhase !== "idle") {
      if (deletePhase !== "deleting") closeDeleteFlow();
      return;
    }
    if (showEraseConfirm) {
      setShowEraseConfirm(false);
      return;
    }
    if (activeSection) {
      onSectionChange(null);
      return;
    }
    onClose();
  };
  useBackHandler(isOpen, handleLayeredDismiss);
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleLayeredDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
             initial={{ opacity: 0 }}
             animate={{ opacity: 1 }}
             exit={{ opacity: 0 }}
             transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.2, ease: "easeOut" }}
             onClick={handleClose}
             className={`fixed inset-0 ${BACKDROP.scrim} z-[100]`}
          />
          
          {/* Drawer Panel */}
          <motion.div
             role="dialog"
             aria-modal="true"
             aria-label="Profile Menu"
             initial={prefersReducedMotion ? false : { x: "100%" }}
             animate={{ x: 0 }}
             exit={prefersReducedMotion ? { opacity: 0 } : { x: "100%" }}
             transition={prefersReducedMotion ? { duration: 0 } : { type: "tween", ease: [0.16, 1, 0.3, 1], duration: 0.32 }}
             style={{ transform: "translate3d(0, 0, 0)", willChange: "transform" }}
             className={`fixed top-0 right-0 bottom-0 w-[85%] max-w-sm ${BACKGROUND.raised} border-l ${BORDER.hairline} z-[110] ${ELEVATION.raised} flex flex-col`}
          >
             {/* Dynamic Header */}
             <div className={`p-4 border-b ${BORDER.hairline} flex items-center justify-between`}>
                <div className="flex items-center gap-3">
                   <div className={`w-10 h-10 ${RADIUS.full} ${BACKGROUND.surface} border ${BORDER.default} flex items-center justify-center`}>
                      <span className={`${TEXT.primary} text-sm font-semibold tracking-tight`}>
                        {(answers.firstName || "U").substring(0, 1).toUpperCase()}
                      </span>
                   </div>
                   <div className="flex flex-col">
                      <span className={`text-base font-semibold ${TEXT.primary} h-5`}>
                        {answers.firstName || "Physique User"}
                      </span>
                      <span className={`${TYPE.label} tabular-nums`}>
                        {resolvedVaelorId ? `UID: ${resolvedVaelorId}` : "UID: —"}
                      </span>
                   </div>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close Profile"
                  className={`min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 ${TEXT.disabled} hover:text-[var(--text-primary)] transition-colors`}
                >
                   <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                     <line x1="18" y1="6" x2="6" y2="18" />
                     <line x1="6" y1="6" x2="18" y2="18" />
                   </svg>
                </button>
             </div>
             
             {/* Main Options Menu */}
             {!activeSection && (
              <div className="p-6 flex flex-col gap-6 overflow-y-auto flex-1 font-sans">
                <div className="mb-2">
                  <span className={statusDot("success")}>
                    <span className={`w-1.5 h-1.5 ${RADIUS.full} ${COLOR.success.solid} animate-pulse shadow-[0_0_8px_var(--status-dot-glow)]`} />
                    Profile Ready
                  </span>
                </div>
                
                <div className="space-y-1">

                  <button onClick={() => onSectionChange("edit")} className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} hover:bg-[var(--surface-default)] transition-colors group`}>
                    <Edit3 className="w-5 h-5 text-[var(--text-primary)] transition-colors group-hover:drop-shadow-[0_0_6px_var(--text-glow-white)]" />
                    <span className={`text-sm ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Edit Profile</span>
                  </button>
                  <button onClick={() => onSectionChange("account")} className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} hover:bg-[var(--surface-default)] transition-colors group`}>
                    <User className="w-5 h-5 text-[var(--text-primary)] transition-colors group-hover:drop-shadow-[0_0_6px_var(--text-glow-white)]" />
                    <span className={`text-sm ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Account Management</span>
                  </button>
                  <button onClick={() => onSectionChange("settings")} className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} hover:bg-[var(--surface-default)] transition-colors group`}>
                    <Bell className="w-5 h-5 text-[var(--text-primary)] transition-colors group-hover:drop-shadow-[0_0_6px_var(--text-glow-white)]" />
                    <span className={`text-sm ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Meal Reminders</span>
                  </button>
                  <button onClick={() => onSectionChange("legal")} className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} hover:bg-[var(--surface-default)] transition-colors group`}>
                    <FileText className="w-5 h-5 text-[var(--text-primary)] transition-colors group-hover:drop-shadow-[0_0_6px_var(--text-glow-white)]" />
                    <span className={`text-sm ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Legal & Support</span>
                  </button>

                  {/* Appearance — binary dark/light toggle. Label states the action;
                      only the main app (dashboard/nutrition/progress/recovery + sub-pages)
                      responds — the onboarding funnel is dark-only. */}
                  <button
                    onClick={() => setThemePreference(isLight ? "dark" : "light")}
                    role="switch"
                    aria-checked={isLight}
                    className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} hover:bg-[var(--surface-default)] transition-colors group`}
                  >
                    {isLight
                      ? <Moon className="w-5 h-5 text-[var(--text-primary)] transition-colors group-hover:drop-shadow-[0_0_6px_var(--text-glow-white)]" />
                      : <Sun className="w-5 h-5 text-[var(--text-primary)] transition-colors group-hover:drop-shadow-[0_0_6px_var(--text-glow-white)]" />}
                    <span className={`text-sm ${TEXT.secondary} group-hover:text-[var(--text-primary)] flex-1 text-left select-none transition-colors`}>
                      {isLight ? "Switch to dark mode" : "Switch to light mode"}
                    </span>
                    <span className={`relative w-11 h-6 ${RADIUS.full} shrink-0 transition-colors ${isLight ? COLOR.intelligence.solid : "bg-[var(--surface-hover)]"}`}>
                      <span className={`absolute top-0.5 left-0.5 w-5 h-5 ${RADIUS.full} bg-white shadow-sm transition-transform duration-200 ${isLight ? "translate-x-5" : "translate-x-0"}`} />
                    </span>
                  </button>
                </div>
                
                <div className="mt-auto pt-8">
                  <button 
                    onClick={() => onSectionChange("logout_confirm")} 
                    className={`w-full ${button("danger", "md")} uppercase tracking-[0.1em] text-xs`}
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Log Out
                  </button>
                </div>
              </div>
             )}

             {/* Dynamic Section Submenus */}


             {activeSection === "edit" && (
                <EditProfileMenu onBack={handleBack} answers={answers} onUpdateAnswers={onUpdateAnswers} />
             )}

              {activeSection === "account" && (
                <div className={`flex flex-col h-full ${BACKGROUND.raised} font-sans`}>
                  <div className={`p-3 border-b ${BORDER.hairline} flex items-center justify-between`}>
                    <button
                      type="button"
                      onClick={handleBack}
                      className={`min-h-[44px] px-2 -ml-2 text-xs uppercase tracking-wider ${TEXT.disabled} hover:text-[var(--text-primary)] transition-colors flex items-center gap-1`}
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <span className={`text-sm font-semibold ${TEXT.primary}`}>Account</span>
                  </div>
                  
                  <div className="p-6 flex flex-col gap-4 flex-grow overflow-y-auto">
                    {user ? (
                      // Dynamic Logged-in Cloud Account state
                      <div className="space-y-4">
                        <div className={`p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} space-y-3`}>
                          <span className={`block ${TYPE.label}`}>User Details</span>
                          <div className="space-y-1">
                            <span className={`block text-xs font-semibold ${TEXT.primary} leading-none`}>
                              {user.displayName || "Vaelor User"}
                            </span>
                            {resolvedVaelorId && (
                              <span className={`block text-xs tabular-nums ${TEXT.tertiary}`}>
                                UID: {resolvedVaelorId}
                              </span>
                            )}
                            <span className={`block text-xs ${TEXT.secondary}`}>
                              {user.email || "No email linked"}
                            </span>
                          </div>
                          {user.photoURL && (
                            <img 
                              src={user.photoURL} 
                              alt="Profile" 
                              referrerPolicy="no-referrer"
                              className={`w-10 h-10 ${RADIUS.full} border ${BORDER.default} mt-1`}
                            />
                          )}
                        </div>
                      </div>
                    ) : (
                      // Guest/Offline state
                      <div className="space-y-4">

                        {!CLOUD_SYNC_ENABLED ? (
                          <div className={`p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} space-y-2`}>
                            <span className={`block ${TYPE.label}`}>Cloud Sync</span>
                            <p className={TYPE.body.secondary}>
                              Physique backing with Google Synced profiles is disabled during local development mode. Your assessments and tracking logs are safe on this device.
                            </p>
                            <button 
                              disabled 
                              className={`w-full ${button("secondary", "md")} mt-2 cursor-not-allowed text-xs uppercase tracking-wider opacity-30`}
                            >
                              Cloud Sync Coming Soon
                            </button>
                          </div>
                        ) : isFirebaseSetupPlaceholder ? (
                          // Firebase is incomplete warning state
                          <div className={`p-4 ${RADIUS.md} border ${COLOR.warning.border} ${COLOR.warning.tint} space-y-2`}>
                            <span className={`text-xs font-semibold uppercase tracking-wider ${COLOR.warning.text}`}>Provisioning Pending</span>
                            <p className={TYPE.body.secondary}>
                              Google sign-in is running offline because cloud sync is not configured. Define your Firebase credentials (`VITE_FIREBASE_*`) to activate.
                            </p>
                            <button 
                              disabled 
                              className={`w-full ${button("secondary", "md")} mt-2 cursor-not-allowed text-xs uppercase tracking-wider opacity-30`}
                            >
                              Sync with Google (Disabled)
                            </button>
                          </div>
                        ) : (
                          // Real Firebase available - allow login linking
                          <div className={`p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} space-y-3`}>
                            <span className={TYPE.label}>Cloud Sync</span>
                            <p className={TYPE.body.secondary}>
                              Link your local physique reports with Google Auth to sync calories and tracking metrics globally across screens.
                            </p>

                            {/* Checkbox 1: Terms acceptance & Privacy Policy acknowledgement */}
                            <div className="flex items-start gap-1">
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={agreedToTerms}
                                aria-label="I have read and agree to the Privacy Policy and Terms"
                                onClick={() => setAgreedToTerms((v) => !v)}
                                className="shrink-0 w-11 h-11 -m-3 flex items-center justify-center"
                              >
                                <span
                                  className={`w-4 h-4 ${RADIUS.sm} border flex items-center justify-center transition-colors ${
                                    agreedToTerms
                                      ? "bg-[var(--sandbox-header-bg)] border-[var(--sandbox-header-bg)]"
                                      : `${SURFACE.subtle} ${BORDER.default}`
                                  }`}
                                >
                                  {agreedToTerms && <Check className="w-3 h-3 text-[var(--sandbox-header-ink)]" strokeWidth={3} />}
                                </span>
                              </button>
                              <p className={`text-xs leading-relaxed ${TEXT.tertiary} text-left pl-2`}>
                                I have read and agree to the{" "}
                                <button
                                  type="button"
                                  onClick={() => navigate(LEGAL_ROUTES.privacy)}
                                  className={`${TEXT.secondary} underline underline-offset-2 hover:text-[var(--text-primary)] transition-colors`}
                                >
                                  Privacy Policy
                                </button>{" "}
                                and{" "}
                                <button
                                  type="button"
                                  onClick={() => navigate(LEGAL_ROUTES.terms)}
                                  className={`${TEXT.secondary} underline underline-offset-2 hover:text-[var(--text-primary)] transition-colors`}
                                >
                                  Terms
                                </button>
                                .
                              </p>
                            </div>

                            {/* Checkbox 2: Explicit Health Data Processing Consent (Task 30) */}
                            <div className="flex items-start gap-1 mt-2">
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={agreedToHealthConsent}
                                aria-label="I consent to Vaelor processing my health and fitness data"
                                onClick={() => setAgreedToHealthConsent((v) => !v)}
                                className="shrink-0 w-11 h-11 -m-3 flex items-center justify-center"
                              >
                                <span
                                  className={`w-4 h-4 ${RADIUS.sm} border flex items-center justify-center transition-colors ${
                                    agreedToHealthConsent
                                      ? "bg-[var(--sandbox-header-bg)] border-[var(--sandbox-header-bg)]"
                                      : `${SURFACE.subtle} ${BORDER.default}`
                                  }`}
                                >
                                  {agreedToHealthConsent && <Check className="w-3 h-3 text-[var(--sandbox-header-ink)]" strokeWidth={3} />}
                                </span>
                              </button>
                              <p className={`text-xs leading-relaxed ${TEXT.tertiary} text-left pl-2`}>
                                I consent to Vaelor processing my health & fitness data (bodyweight, body composition, food/nutrition logs, calories/macros, sleep, workouts, and derived recovery analytics) to provide app features.
                              </p>
                            </div>

                            <button
                              onClick={handleConnectGoogleWithConsent}
                              disabled={!agreedToTerms || !agreedToHealthConsent}
                              className={`w-full ${button("secondary", "md")} mt-3 text-xs uppercase tracking-wider`}
                            >
                              Connect Google Account
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Health Data Consent — visible to ALL users (signed-in and signed-out) */}
                    {hasGrantedHealthConsent ? (
                      <div className={`p-4 ${RADIUS.md} bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-2`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Check className={`w-4 h-4 ${COLOR.success.text} shrink-0`} />
                            <span className={`text-xs font-semibold ${TEXT.primary}`}>Health Data Consent Granted</span>
                          </div>
                          <span className={badge("success")}>Active</span>
                        </div>
                        <p className={TYPE.body.secondary}>
                          You have authorized Vaelor to process bodyweight, nutrition, sleep, and recovery metrics for personalized tracking features.
                        </p>
                        <button
                          onClick={handleWithdrawHealthConsent}
                          className={`w-full ${button("danger", "sm")} text-xs uppercase tracking-wider mt-1`}
                        >
                          Withdraw Health Data Consent
                        </button>
                      </div>
                    ) : (
                      <div className={`p-4 ${RADIUS.md} bg-[var(--surface-subtle)] border border-[var(--border-hairline)] space-y-2`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <AlertTriangle className={`w-4 h-4 ${COLOR.warning.text} shrink-0`} />
                            <span className={`text-xs font-semibold ${TEXT.primary}`}>Health Data Consent Pending / Withdrawn</span>
                          </div>
                          <span className={badge("warning")}>Inactive</span>
                        </div>
                        <p className={TYPE.body.secondary}>
                          Vaelor requires explicit consent to process your bodyweight, nutrition, sleep, and recovery metrics. Personalized analytics remain paused while consent is inactive.
                        </p>
                        <button
                          onClick={handleExplicitGrantHealthConsent}
                          className={`w-full ${button("primary", "sm")} text-xs uppercase tracking-wider mt-1`}
                        >
                          Grant Health Data Consent
                        </button>
                      </div>
                    )}

                    {/* Vaelor Plus status card — placed ABOVE Danger Zone */}
                    <button
                      onClick={() => onSectionChange("premium")}
                      className={`w-full text-left p-4 ${RADIUS.md} border ${COLOR.premium.border} hover:border-[var(--premium-border-hover)] ${BACKGROUND.surface} transition-all duration-300 relative overflow-hidden group`}
                    >
                      <div className={`absolute top-0 right-0 w-16 h-16 bg-[var(--premium-corner-blur)] ${RADIUS.full} blur-xl pointer-events-none`} />
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-semibold ${TEXT.primary}`}>
                          Vaelor <span className={`font-semibold ${COLOR.premium.text}`}>Plus</span>
                        </span>
                        <span className={TEMPORARY_ALL_ACCESS_OVERRIDE || effectiveTier !== "free" ? badge("premium") : badge("neutral")}>
                          {TEMPORARY_ALL_ACCESS_OVERRIDE
                            ? "All Access (Preview)"
                            : effectiveTier === "premium"
                              ? "Active"
                              : effectiveTier === "trial"
                                ? `Trial · ${daysLeftInTrial}d left`
                                : "Free Plan"}
                        </span>
                      </div>
                      <p className={`${TYPE.body.secondary} mt-2`}>
                        {TEMPORARY_ALL_ACCESS_OVERRIDE
                          ? "All Vaelor Plus features are unlocked during preview. Paid subscriptions are not active yet."
                          : effectiveTier === "premium"
                            ? "All Vaelor Plus features are unlocked."
                            : effectiveTier === "trial"
                              ? "You're exploring Vaelor Plus. Subscribe anytime to keep it after your trial ends."
                              : "Upgrade to unlock Recovery Score, Weekly Reports, Adaptive Targets and more."}
                      </p>
                    </button>

                    {/* Critical Action: Erase All Data */}
                    <div className={`pt-4 border-t ${BORDER.hairline}`}>
                      <button
                        onClick={() => setShowEraseConfirm(true)}
                        className={`w-full ${button("danger", "md")} text-xs uppercase tracking-wider`}
                      >
                        Erase All Data
                      </button>
                    </div>

                    {/* Delete Account — permanently removes the account (all data +
                        the users/{uid} doc + the Google/Firebase login). Distinct from
                        Erase All Data, which keeps the account. Lives here rather than
                        Legal & Support since it's an account-management action. */}
                    <div className={`pt-4 border-t ${BORDER.hairline} space-y-2`}>
                      <span className={TYPE.label}>Danger Zone</span>
                      <p className={`text-xs ${TEXT.tertiary} leading-relaxed`}>
                        Permanently deletes your account and all data, and removes your sign-in. Unlike Erase All Data, this cannot be undone and you can't sign back in.
                      </p>
                      {onDeleteAccount ? (
                        <button
                          onClick={() => setDeletePhase("confirm")}
                          className={`w-full ${button("danger", "md")} text-xs uppercase tracking-wider flex items-center justify-center gap-2`}
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete Account
                        </button>
                      ) : (
                        <a
                          href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Account Deletion")}${user?.email ? `&body=${encodeURIComponent(`Please delete my Vaelor account associated with: ${user.email}`)}` : ""}`}
                          className={`w-full ${button("danger", "md")} text-xs uppercase tracking-wider flex items-center justify-center gap-2`}
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete Account
                        </a>
                      )}
                    </div>
                  </div>
                </div>
             )}

              {activeSection === "settings" && (
                <div className={`flex flex-col h-full ${BACKGROUND.raised} font-sans`}>
                  <div className={`p-4 border-b ${BORDER.hairline} flex items-center justify-between`}>
                    <button onClick={handleBack} className={`text-xs uppercase tracking-wider ${TEXT.disabled} hover:${TEXT.primary} transition-colors flex items-center gap-1`}>
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <span className={`text-sm font-semibold ${TEXT.primary}`}>Meal Reminders</span>
                  </div>
                  <div className="p-6 flex flex-col gap-4 flex-grow">
                    <div className={`p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} flex flex-col gap-3`}>
                      <div className="flex items-center gap-2 mb-1">
                        <Bell className={`w-3.5 h-3.5 ${TEXT.secondary}`} />
                        <span className={`block ${TYPE.label}`}>Meal Reminders</span>
                      </div>

                      {(["breakfast", "lunch", "dinner"] as MealType[]).map((meal) => {
                        const setting = notificationPrefs[meal];
                        const label = meal.charAt(0).toUpperCase() + meal.slice(1);
                        const timeVal = `${String(setting.hour).padStart(2, "0")}:${String(setting.minute).padStart(2, "0")}`;

                        return (
                          <div key={meal} className={`flex items-center justify-between p-3 ${RADIUS.sm} border ${BORDER.hairline} ${SURFACE.default}`}>
                            <div className="flex flex-col">
                              <span className={`text-xs font-semibold ${TEXT.primary}`}>{label}</span>
                              <span className={`text-xs ${TEXT.tertiary}`}>Daily reminder</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <input
                                type="time"
                                value={timeVal}
                                onChange={(e) => handleTimeChange(meal, e.target.value)}
                                disabled={!setting.enabled}
                                className={`text-xs tabular-nums px-2 py-1 ${RADIUS.sm} border ${BORDER.hairline} ${BACKGROUND.canvas} ${TEXT.primary} ${
                                  setting.enabled ? "" : "opacity-40 cursor-not-allowed"
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => handleToggleMeal(meal)}
                                role="switch"
                                aria-checked={setting.enabled}
                                className={`relative w-11 h-6 ${RADIUS.full} shrink-0 transition-colors ${
                                  setting.enabled ? COLOR.success.solid : SURFACE.hover
                                }`}
                                aria-label={`Toggle ${label} reminder`}
                              >
                                <span
                                  className={`absolute top-0.5 left-0.5 w-5 h-5 ${RADIUS.full} bg-white shadow-sm transition-transform duration-200 ${
                                    setting.enabled ? "translate-x-5" : "translate-x-0"
                                  }`}
                                />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                     {import.meta.env.DEV && (
                       <div className={`p-4 ${RADIUS.md} border border-dashed ${BORDER.strong} ${SURFACE.subtle} mt-4 flex flex-col gap-2`}>
                         <span className={`text-xs font-semibold uppercase tracking-wider ${COLOR.warning.text}`}>Developer Bypass (Dev Only)</span>
                         <button 
                           onClick={() => {
                             safeSetItem("hasSeenIntro", "false");
                             safeSetItem("hasCompletedOnboarding", "false");
                             safeSetItem("hasCreatedProfile", "false");
                             localStorage.removeItem("vaelor_session_active");
                             localStorage.removeItem("vaelor_onboarding_answers");
                             localStorage.removeItem("vaelor_onboarding_analysis");
                             // In-progress onboarding draft (OnboardingFlow.tsx
                             // ONBOARDING_DRAFT_KEY) — an explicit restart must not
                             // resurrect a half-finished funnel.
                             localStorage.removeItem("vaelor_onboarding_draft");
                             window.location.href = "/";
                           }}
                           className={`w-full text-left p-2.5 ${RADIUS.sm} border ${BORDER.hairline} ${SURFACE.default} hover:bg-[var(--surface-default)] transition-colors text-xs ${TEXT.secondary} font-sans cursor-pointer`}
                         >
                           Go To Intro
                         </button>
                         <button 
                           onClick={() => {
                             safeSetItem("hasSeenIntro", "true");
                             safeSetItem("hasCompletedOnboarding", "false");
                             safeSetItem("hasCreatedProfile", "false");
                             localStorage.removeItem("vaelor_onboarding_answers");
                             localStorage.removeItem("vaelor_onboarding_analysis");
                             localStorage.removeItem("vaelor_onboarding_draft");
                             window.location.href = "/onboarding";
                           }}
                           className={`w-full text-left p-2.5 ${RADIUS.sm} border ${BORDER.hairline} ${SURFACE.default} hover:bg-[var(--surface-default)] transition-colors text-xs ${TEXT.secondary} font-sans cursor-pointer`}
                         >
                           Go To Onboarding
                         </button>
                         <button 
                           onClick={async () => {
                             safeSetItem("hasSeenIntro", "true");
                             safeSetItem("hasCompletedOnboarding", "true");
                             safeSetItem("hasCreatedProfile", "true");
                             safeSetItem("vaelor_session_active", "true");
                             if (import.meta.env.DEV) {
                               const { mockAnswers, mockAiAnalysis } = await import("../../utils/mockData");
                               if (!localStorage.getItem("vaelor_onboarding_answers")) {
                                 safeSetItem("vaelor_onboarding_answers", JSON.stringify(mockAnswers));
                               }
                               if (!localStorage.getItem("vaelor_onboarding_analysis")) {
                                 safeSetItem("vaelor_onboarding_analysis", JSON.stringify(mockAiAnalysis));
                               }
                             }
                             window.location.href = "/dashboard";
                           }}
                           className={`w-full text-left p-2.5 ${RADIUS.sm} border ${COLOR.success.border} ${COLOR.success.tint} hover:bg-[var(--color-success-tint)] transition-colors text-xs ${TEXT.secondary} font-sans cursor-pointer`}
                         >
                           Go To Dashboard
                         </button>
                       </div>
                     )}
                  </div>
                </div>
             )}

              {activeSection === "legal" && (
                <div className={`flex flex-col h-full ${BACKGROUND.raised} font-sans`}>
                  <div className={`p-4 border-b ${BORDER.hairline} flex items-center justify-between`}>
                    <button onClick={handleBack} className={`text-xs uppercase tracking-wider ${TEXT.disabled} hover:${TEXT.primary} transition-colors flex items-center gap-1`}>
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <span className={`text-sm font-semibold ${TEXT.primary}`}>Legal & Support</span>
                  </div>

                  <div className="p-6 flex flex-col gap-4 flex-grow overflow-y-auto">
                    <div className="space-y-1">
                      <button
                        onClick={() => navigate(LEGAL_ROUTES.privacy)}
                        className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} hover:bg-[var(--surface-default)] transition-colors group`}
                      >
                        <FileText className={`w-4 h-4 ${TEXT.tertiary} group-hover:${TEXT.primary} transition-colors`} />
                        <span className={`text-xs ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Privacy Policy</span>
                      </button>

                      <button
                        onClick={() => navigate(LEGAL_ROUTES.terms)}
                        className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} hover:bg-[var(--surface-default)] transition-colors group`}
                      >
                        <FileText className={`w-4 h-4 ${TEXT.tertiary} group-hover:${TEXT.primary} transition-colors`} />
                        <span className={`text-xs ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Terms & Conditions</span>
                      </button>

                      <button
                        onClick={() => navigate(LEGAL_ROUTES.medical)}
                        className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} hover:bg-[var(--surface-default)] transition-colors group`}
                      >
                        <FileText className={`w-4 h-4 ${TEXT.tertiary} group-hover:${TEXT.primary} transition-colors`} />
                        <span className={`text-xs ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Medical Disclaimer</span>
                      </button>

                      <button
                        onClick={() => navigate(LEGAL_ROUTES.subscription)}
                        className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} hover:bg-[var(--surface-default)] transition-colors group`}
                      >
                        <FileText className={`w-4 h-4 ${TEXT.tertiary} group-hover:${TEXT.primary} transition-colors`} />
                        <span className={`text-xs ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Subscription Policy</span>
                      </button>

                      <button
                        onClick={() => navigate(LEGAL_ROUTES.refund)}
                        className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} hover:bg-[var(--surface-default)] transition-colors group`}
                      >
                        <FileText className={`w-4 h-4 ${TEXT.tertiary} group-hover:${TEXT.primary} transition-colors`} />
                        <span className={`text-xs ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Refund Policy</span>
                      </button>

                      <button
                        onClick={() => navigate(LEGAL_ROUTES.grievance)}
                        className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} hover:bg-[var(--surface-default)] transition-colors group`}
                      >
                        <FileText className={`w-4 h-4 ${TEXT.tertiary} group-hover:${TEXT.primary} transition-colors`} />
                        <span className={`text-xs ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Contact & Grievance</span>
                      </button>

                      <button
                        onClick={() => navigate(LEGAL_ROUTES.dataSources)}
                        className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} hover:bg-[var(--surface-default)] transition-colors group`}
                      >
                        <FileText className={`w-4 h-4 ${TEXT.tertiary} group-hover:${TEXT.primary} transition-colors`} />
                        <span className={`text-xs ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Nutrition Data Sources</span>
                      </button>

                      <a
                        href={`mailto:${SUPPORT_EMAIL}`}
                        className={`w-full flex items-center gap-3 p-4 ${RADIUS.md} border ${BORDER.hairline} ${SURFACE.subtle} hover:bg-[var(--surface-default)] transition-colors group`}
                      >
                        <Mail className={`w-4 h-4 ${TEXT.tertiary} group-hover:${TEXT.primary} transition-colors`} />
                        <span className={`text-xs ${TEXT.secondary} group-hover:${TEXT.primary} flex-1 text-left select-none transition-colors`}>Email Support</span>
                      </a>
                    </div>

                    {/* App Version */}
                    <div className={`mt-auto space-y-1 ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} px-4 py-3`}>
                      <span className={`block ${TYPE.label}`}>App Version</span>
                      <span className={`block text-xs ${TEXT.primary}`}>{__APP_VERSION__}</span>
                    </div>
                  </div>
                </div>
             )}

             {activeSection === "premium" && (
               <VaelorPlusSection onBack={handleBack} subscriptionState={subscriptionState} onEntitlementChange={onEntitlementChange} />
             )}

             {activeSection === "logout_confirm" && (
                <div className={`flex flex-col h-full ${BACKGROUND.raised} font-sans`}>
                  <div className={`p-4 border-b ${BORDER.hairline} flex items-center justify-between`}>
                    <button onClick={handleBack} className={`text-xs uppercase tracking-wider ${TEXT.disabled} hover:${TEXT.primary} transition-colors flex items-center gap-1`}>
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <span className={`text-xs font-semibold uppercase tracking-wider ${COLOR.danger.text}`}>Session Safety</span>
                  </div>
                  <div className="p-8 flex flex-col items-center justify-center text-center h-full gap-5">
                    <div className={`w-12 h-12 ${RADIUS.full} border ${COLOR.danger.border} ${COLOR.danger.tint} flex items-center justify-center mb-2`}>
                      <LogOut className={`w-5 h-5 ${COLOR.danger.text}`} />
                    </div>
                    <h3 className={`text-base font-semibold ${TEXT.primary}`}>Log out of active session?</h3>
                    <p className={`${TYPE.body.secondary} max-w-[240px]`}>
                      Signing out clears local session state on this device. Cloud-synced logs stay saved in your Google account.
                    </p>
                    
                    <div className="flex gap-4 mt-6 w-full">
                      <button onClick={handleBack} className={`flex-1 ${button("secondary", "md")} text-xs uppercase tracking-wider`}>
                        Cancel
                      </button>
                      <button onClick={onLogout} className={`flex-1 ${button("danger", "md")} text-xs uppercase tracking-wider font-bold`}>
                        Logout
                      </button>
                    </div>
                  </div>
                </div>
             )}

          </motion.div>

          {/* Erase All Data Confirmation Modal */}
          <AnimatePresence>
            {showEraseConfirm && (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="erase-data-title"
                className={`fixed inset-0 ${BACKDROP.scrim} backdrop-blur-md z-[120] flex items-center justify-center p-4`}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className={`w-full max-w-sm ${BACKGROUND.raised} border ${COLOR.danger.border} ${CARD_RADIUS} p-6 ${ELEVATION.raised} space-y-4`}
                >
                  <div className="space-y-3">
                    <h3 id="erase-data-title" className={`text-base font-semibold ${TEXT.primary} text-center`}>
                      Erase All Data?
                    </h3>
                    <div className={`text-xs ${TEXT.tertiary} leading-relaxed space-y-2`}>
                      <p>
                        This will permanently remove all tracking history, profile setup, food logs, recovery metrics, and onboarding data.
                      </p>
                      <p>
                        Your account will remain active.
                      </p>
                      <p className={`font-semibold ${TEXT.secondary}`}>
                        This action cannot be undone.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => setShowEraseConfirm(false)}
                      className={`flex-1 ${button("secondary", "md")} text-xs uppercase tracking-wider font-semibold`}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={async () => {
                        setShowEraseConfirm(false);
                        onClose(); // close drawer
                        if (onEraseAllData) {
                          await onEraseAllData();
                        }
                      }}
                      className={`flex-1 ${button("danger", "md")} text-xs uppercase tracking-wider font-bold`}
                    >
                      Erase Everything
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Delete Account Modal — escalated: typed DELETE + Google re-auth.
              Distinct from Erase All Data; removes the account entirely. */}
          <AnimatePresence>
            {deletePhase !== "idle" && (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-account-title"
                className={`fixed inset-0 ${BACKDROP.scrim} backdrop-blur-md z-[120] flex items-center justify-center p-4`}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className={`w-full max-w-sm ${BACKGROUND.raised} border ${COLOR.danger.border} ${CARD_RADIUS} p-6 ${ELEVATION.raised} space-y-4`}
                >
                  <div className="space-y-3">
                    <h3 id="delete-account-title" className={`text-base font-semibold ${TEXT.primary} text-center`}>
                      Delete Account?
                    </h3>
                    <div className={`text-xs ${TEXT.tertiary} leading-relaxed space-y-2`}>
                      <p>
                        This permanently deletes your account, your sign-in, and <span className={`font-semibold ${TEXT.secondary}`}>all</span> your data across every device — food, sleep, weight, templates, and profile.
                      </p>
                      <p>
                        You'll be signed out and won't be able to sign back in. This is different from Erase All Data, which keeps your account.
                      </p>
                      <div className={`text-xs ${COLOR.warning.text} ${COLOR.warning.tint} border ${COLOR.warning.border} ${RADIUS.md} p-2.5 leading-relaxed`}>
                        <span className="font-semibold">Important:</span> Deleting your Vaelor account does <span className="font-semibold underline">not</span> cancel active Google Play subscriptions. You must cancel active subscriptions separately in Google Play Store &gt; Payments &amp; subscriptions.
                      </div>
                      <p className={`font-semibold ${TEXT.secondary}`}>
                        This cannot be undone.
                      </p>
                    </div>
                  </div>

                  {deletePhase === "error" && deleteError && (
                    <div role="alert" className={`text-xs ${COLOR.danger.text} ${COLOR.danger.tint} border ${COLOR.danger.border} ${RADIUS.md} px-3 py-2 leading-relaxed`}>
                      {deleteError}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="delete-account-confirm-input" className={TYPE.label}>Type {DELETE_KEYWORD} to confirm</label>
                    <input
                      id="delete-account-confirm-input"
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      disabled={deletePhase === "deleting"}
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder={DELETE_KEYWORD}
                      className={`w-full ${SURFACE.default} border ${BORDER.default} focus:border-[var(--border-strong)] ${RADIUS.md} px-3 py-2.5 text-xs ${TEXT.primary} placeholder:text-[var(--text-disabled)] focus:outline-none disabled:opacity-50`}
                    />
                  </div>

                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={closeDeleteFlow}
                      disabled={deletePhase === "deleting"}
                      className={`flex-1 ${button("secondary", "md")} text-xs uppercase tracking-wider font-semibold disabled:opacity-50`}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={runDeleteAccount}
                      disabled={deletePhase === "deleting" || deleteConfirmText.trim().toUpperCase() !== DELETE_KEYWORD}
                      className={`flex-1 ${button("danger", "md")} text-xs uppercase tracking-wider font-bold`}
                    >
                      {deletePhase === "deleting" ? "Deleting…" : deletePhase === "error" ? "Try Again" : "Delete Account"}
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </>
      )}
    </AnimatePresence>
  );
}
