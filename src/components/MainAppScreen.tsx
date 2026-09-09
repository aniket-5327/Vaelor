import React, { useState, useRef, useEffect, useCallback, Suspense } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import { MainAppLayout } from "./MainAppLayout";
import ResultsDashboard from "./ResultsDashboard";
import { ScreenFallback } from "./ScreenFallback";
import { lazyWithRetry } from "../utils/lazyWithRetry";
import { safeSetItem } from "../utils/storageSync";
// Non-default tabs are code-split: only the Dashboard ships in the initial
// chunk; Nutrition/Progress/Weekly/Recovery load on first tab activation.
const NutritionScreen = lazyWithRetry(() => import("./NutritionScreen").then(m => ({ default: m.NutritionScreen })));
const FoodLoggerPage = lazyWithRetry(() => import("./Nutrition/FoodLoggerPage").then(m => ({ default: m.FoodLoggerPage })));
const NutritionalIntelligencePage = lazyWithRetry(() => import("./Nutrition/NutritionalIntelligencePage").then(m => ({ default: m.NutritionalIntelligencePage })));
const MealTemplatesPage = lazyWithRetry(() => import("./Nutrition/MealTemplatesPage").then(m => ({ default: m.MealTemplatesPage })));
const TrainingScreen = lazyWithRetry(() => import("./TrainingScreen").then(m => ({ default: m.TrainingScreen })));
const ProgressScreen = lazyWithRetry(() => import("./ProgressScreen").then(m => ({ default: m.ProgressScreen })));
const WeeklyReportScreen = lazyWithRetry(() => import("./WeeklyReportScreen").then(m => ({ default: m.WeeklyReportScreen })));
const RecoveryScreen = lazyWithRetry(() => import("./RecoveryScreen").then(m => ({ default: m.RecoveryScreen })));
import { TopNavigation } from "./TopNavigation";
import { Lock } from "lucide-react";
import ScreenErrorBoundary from "./ScreenErrorBoundary";
import { ProfileDrawer } from "./Profile/ProfileDrawer";
import { LockedFeatureSheet } from "./LockedFeatureSheet";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, WorkoutLog, WeeklySnapshot, SubscriptionState, type ActiveProtocol } from "../types";
import type { CustomerInfo } from "@revenuecat/purchases-capacitor";
import { MealTemplate } from "../utils/templates";
import { WorkoutTemplate } from "../utils/workoutTemplates";
import { User as FirebaseUser } from "firebase/auth";
import { runPhysiqueCore } from "../utils/bioCalculators";
import { isPremiumAccess } from "../utils/subscription";
import { getCachedPaidEntitlementVerification } from "../utils/revenuecat";
import { computeTrainingContext } from "../utils/trainingEngine";
import { BACKGROUND, TEXT, COLOR } from "../styles/colors";
import { RADIUS } from "../styles/radii";
import { FONT } from "../styles/typography";

export const LOCAL_STORAGE_RESET_KEY = "vaelor_last_reset_date";

interface MainAppScreenProps {
  user: FirebaseUser | null;
  answers: OnboardingAnswers;
  onReset: () => void;
  onUpdateAnswers: (updates: Partial<OnboardingAnswers>) => void;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  snapshots?: WeeklySnapshot[];
  onAddFoodLog: (log: FoodLog) => void;
  onAddSleepLog: (log: SleepLog) => void;
  onAddWeightLog: (log: WeightLog) => void;
  onDeleteWeightLog: (id: string) => void;
  onDeleteSleepLog: (id: string) => void;
  onDeleteFoodLog: (id: string) => void;
  onEraseAllData?: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  onGoogleSignIn?: () => Promise<boolean>;
  templates: MealTemplate[];
  onAddTemplate: (template: MealTemplate) => void;
  onDeleteTemplate: (id: string) => void;
  /** Optional (default []/no-op) so PreviewAppScreen's call site doesn't need updating. */
  workoutLogs?: WorkoutLog[];
  workoutTemplates?: WorkoutTemplate[];
  onAddWorkoutLog?: (log: WorkoutLog) => void;
  onAddWorkoutTemplate?: (template: WorkoutTemplate) => void;
  onDeleteWorkoutLog?: (id: string) => void;
  onDeleteWorkoutTemplate?: (id: string) => void;
  subscriptionState?: SubscriptionState | null;
  onEntitlementChange?: (info: CustomerInfo) => void | Promise<void>;
  showSyncError?: (msg: string) => void;
  vaelorId?: number | null;
}

export function MainAppScreen({
  user,
  answers,
  onReset,
  onUpdateAnswers,
  foodLogs,
  sleepLogs,
  weightLogs,
  snapshots = [],
  onAddFoodLog,
  onAddSleepLog,
  onAddWeightLog,
  onDeleteWeightLog,
  onDeleteSleepLog,
  onDeleteFoodLog,
  onEraseAllData,
  onDeleteAccount,
  onGoogleSignIn,
  templates,
  onAddTemplate,
  onDeleteTemplate,
  workoutLogs = [],
  workoutTemplates = [],
  onAddWorkoutLog = () => {},
  onAddWorkoutTemplate = () => {},
  onDeleteWorkoutLog = () => {},
  onDeleteWorkoutTemplate = () => {},
  subscriptionState,
  onEntitlementChange,
  showSyncError,
  vaelorId
}: MainAppScreenProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const isVaelorPlus = isPremiumAccess(subscriptionState, undefined, getCachedPaidEntitlementVerification());

  // Extract clean path and preview status
  const isPreview = location.pathname.startsWith('/preview-');
  const pathWithoutPreview = isPreview ? location.pathname.substring(9) : location.pathname;
  const cleanPath = pathWithoutPreview.startsWith('/') ? pathWithoutPreview.substring(1) : pathWithoutPreview;

  const goToVaelorPlus = () => navigate(isPreview ? '/preview-profile/premium' : '/profile/premium');
  // Bottom sheet re-arms whenever the user re-enters a locked tab (dismissing
  // it just leaves the static teaser visible until they navigate away and back).
  //
  // Tracked per-tab, not as one shared boolean: MainAppScreen is a single
  // long-lived instance across every main-app route (appTransitionKey is the
  // constant "app-group"), so a single flag meant dismissing the Recovery upsell
  // also permanently suppressed the Weekly Report upsell — and neither ever
  // re-armed — for the rest of the session, contradicting the comment above.
  const [dismissedLockedSheets, setDismissedLockedSheets] = useState<Record<string, boolean>>({});
  const dismissLockedSheet = (tab: string) =>
    setDismissedLockedSheets(prev => ({ ...prev, [tab]: true }));

  // Re-arm a tab/route's sheet once the user navigates away from it, so returning to a
  // locked view shows the upsell again (the documented intent).
  const previousTabRef = useRef<string | null>(null);
  const previousCleanPathRef = useRef<string | null>(null);

  // Determine active tab while preserving state when drawer is opened
  const [lastValidTab, setLastValidTab] = useState<'dashboard' | 'nutrition' | 'training' | 'progress' | 'recovery' | 'weekly-report'>(() => {
    const parts = cleanPath.split('/');
    const firstPart = parts[0];
    return ['dashboard', 'nutrition', 'training', 'progress', 'recovery', 'weekly-report'].includes(firstPart)
      ? (firstPart as 'dashboard' | 'nutrition' | 'training' | 'progress' | 'recovery' | 'weekly-report')
      : 'dashboard';
  });

  useEffect(() => {
    const parts = cleanPath.split('/');
    const firstPart = parts[0];
    if (['dashboard', 'nutrition', 'training', 'progress', 'recovery', 'weekly-report'].includes(firstPart)) {
      setLastValidTab(firstPart as 'dashboard' | 'nutrition' | 'training' | 'progress' | 'recovery' | 'weekly-report');
    }
  }, [cleanPath]);

  const activeTab = lastValidTab;

  // Re-arm a locked tab/path's upsell sheet once the user has navigated away from it
  // and come back, which is the behavior the sheet's own comment describes.
  useEffect(() => {
    const prevCleanPath = previousCleanPathRef.current;
    const prevTab = previousTabRef.current;

    setDismissedLockedSheets(prev => {
      let changed = false;
      const next = { ...prev };

      // Re-arm meal-templates when navigating away from /nutrition/meal-templates
      if (prevCleanPath === 'nutrition/meal-templates' && cleanPath !== 'nutrition/meal-templates') {
        if (next['meal-templates']) {
          delete next['meal-templates'];
          changed = true;
        }
      }

      // Re-arm locked tabs (recovery, weekly-report) when navigating away from them
      if (prevTab && prevTab !== activeTab) {
        if (next[prevTab]) {
          delete next[prevTab];
          changed = true;
        }
      }

      return changed ? next : prev;
    });

    previousCleanPathRef.current = cleanPath;
    previousTabRef.current = activeTab;
  }, [cleanPath, activeTab]);
  
  const [showDock, setShowDock] = useState(true);
  const lastScrollY = useRef(0);
  const scrollThreshold = 12;

  // Detect if profile routes are active
  const profilePaths = [
    'profile',
    'profile/edit',
    'profile/logout_confirm',
    'profile/settings',
    'profile/account',
    'profile/legal',
    'profile/premium',
    'settings',
    'account'
  ];
  const isProfileOpen = profilePaths.includes(cleanPath);
  
  const activeSection = isProfileOpen 
    ? (cleanPath === 'profile' ? null : cleanPath.replace('profile/', ''))
    : null;

  useEffect(() => {
    // Check if the daily reset should be triggered
    const today = new Date().toDateString();
    const lastResetDate = localStorage.getItem(LOCAL_STORAGE_RESET_KEY);
    
    if (lastResetDate && lastResetDate !== today) {
       console.log("Daily reset triggered: preserving historical records while clearing daily trackers");
    }
    safeSetItem(LOCAL_STORAGE_RESET_KEY, today);
  }, []);
  
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const currentScrollY = e.currentTarget.scrollTop;
    const diff = currentScrollY - lastScrollY.current;
    
    // Always show the dock when at the top of the page
    if (currentScrollY <= 40) {
      setShowDock(true);
      lastScrollY.current = currentScrollY;
      return;
    }

    if (Math.abs(diff) > scrollThreshold) {
      if (diff < 0) {
        setShowDock(true);
      } else if (diff > 0) {
        setShowDock(false);
      }
      lastScrollY.current = currentScrollY;
    }
  }, []);

  const handleOpenProfile = () => {
    const basePath = isPreview ? '/preview-' : '/';
    navigate(`${basePath}profile`);
  };

  const handleCloseProfile = () => {
    const basePath = isPreview ? '/preview-' : '/';
    navigate(`${basePath}${lastValidTab}`);
  };

  const handleSectionChange = (section: string | null) => {
    const basePath = isPreview ? '/preview-' : '/';
    if (!section) {
      navigate(`${basePath}profile`);
    } else if (section === 'edit') {
      navigate(`${basePath}profile/edit`);

    } else if (section === 'logout_confirm') {
      navigate(`${basePath}profile/logout_confirm`);
    } else {
      navigate(`${basePath}profile/${section}`);
    }
  };

  const biomechanics: ActiveProtocol = React.useMemo(() => {
    return runPhysiqueCore(answers);
  }, [answers]);

  // Recovery + Progress context for the Training tab's set recommendations.
  // Guarded: this runs at the shell level (not behind a screen error boundary),
  // so a malformed biomechanics object must degrade to null, never crash the app.
  // Same deterministic assembly RecoveryScreen uses — see computeTrainingContext.
  const trainingContext = React.useMemo(() => {
    try {
      return computeTrainingContext(answers, biomechanics, foodLogs, sleepLogs, weightLogs);
    } catch (e) {
      console.warn("[Training] Failed to assemble recovery/progress context; recommendations fall back to biometrics only.", e);
      return null;
    }
  }, [answers, biomechanics, foodLogs, sleepLogs, weightLogs]);

  const handleOpenWeeklyReport = () => {
    setLastValidTab('weekly-report');
    const basePath = isPreview ? "/preview-" : "/";
    navigate(`${basePath}weekly-report`);
  };

  // Weekly Report always returns to Recovery (never the dock's last tab).
  const handleBackFromWeeklyReport = () => {
    setLastValidTab('recovery');
    const basePath = isPreview ? "/preview-" : "/";
    navigate(`${basePath}recovery`);
  };

  return (
    <MainAppLayout showDock={showDock}>
      <ScreenErrorBoundary screenName="top-navigation">
        <TopNavigation onOpenProfile={handleOpenProfile} activeTab={activeTab} />
      </ScreenErrorBoundary>
      
      <div
        style={{ top: 'calc(4.25rem + env(safe-area-inset-top, 0px))' }}
        className="absolute bottom-0 left-0 right-0"
      >
        <AnimatePresence mode="sync">
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full absolute inset-0"
            >
              <ScreenErrorBoundary screenName="dashboard">
                <ResultsDashboard
                  initialAnswers={answers}
                  onReset={onReset}
                  onScroll={handleScroll}
                  onUpdateAnswers={onUpdateAnswers}
                  biomechanics={biomechanics}
                  foodLogs={foodLogs}
                />
              </ScreenErrorBoundary>
            </motion.div>
          )}
          
          {cleanPath === 'nutrition/food-logger' && (
            <motion.div
              key="nutrition-food-logger"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full absolute inset-0"
            >
              <ScreenErrorBoundary screenName="food-logger">
                <Suspense fallback={<ScreenFallback />}>
                  <FoodLoggerPage
                    answers={answers}
                    biomechanics={biomechanics}
                    foodLogs={foodLogs}
                    onAddFoodLog={onAddFoodLog}
                    onDeleteFoodLog={onDeleteFoodLog}
                    onScroll={handleScroll}
                    subscriptionState={subscriptionState}
                    onNavigateToVaelorPlus={goToVaelorPlus}
                  />
                </Suspense>
              </ScreenErrorBoundary>
            </motion.div>
          )}

          {cleanPath === 'nutrition/nutritional-intelligence' && (
            <motion.div
              key="nutrition-intelligence"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full absolute inset-0"
            >
              <ScreenErrorBoundary screenName="nutritional-intelligence">
                <Suspense fallback={<ScreenFallback />}>
                  <NutritionalIntelligencePage
                    answers={answers}
                    biomechanics={biomechanics}
                    foodLogs={foodLogs}
                    weightLogs={weightLogs}
                    onScroll={handleScroll}
                    subscriptionState={subscriptionState}
                    onNavigateToVaelorPlus={goToVaelorPlus}
                  />
                </Suspense>
              </ScreenErrorBoundary>
            </motion.div>
          )}

          {cleanPath === 'nutrition/meal-templates' && (
            <motion.div
              key="nutrition-meal-templates"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full absolute inset-0"
            >
              <ScreenErrorBoundary screenName="meal-templates">
                <Suspense fallback={<ScreenFallback />}>
                  {isVaelorPlus ? (
                    <MealTemplatesPage
                      answers={answers}
                      templates={templates}
                      onAddTemplate={onAddTemplate}
                      onDeleteTemplate={onDeleteTemplate}
                      onAddFoodLog={onAddFoodLog}
                      onScroll={handleScroll}
                      subscriptionState={subscriptionState}
                      onNavigateToVaelorPlus={goToVaelorPlus}
                    />
                  ) : (
                    <LockedTabTeaser
                      feature="mealTemplates"
                      onBack={() => navigate(isPreview ? '/preview-nutrition' : '/nutrition')}
                    >
                      <LockedFeatureSheet
                        feature="mealTemplates"
                        isOpen={!dismissedLockedSheets['meal-templates']}
                        onDismiss={() => dismissLockedSheet('meal-templates')}
                        onUnlock={goToVaelorPlus}
                      />
                    </LockedTabTeaser>
                  )}
                </Suspense>
              </ScreenErrorBoundary>
            </motion.div>
          )}

          {cleanPath === 'nutrition' && (
            <motion.div
              key="nutrition"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full absolute inset-0"
            >
              <ScreenErrorBoundary screenName="nutrition">
                <Suspense fallback={<ScreenFallback />}>
                  <NutritionScreen
                    onScroll={handleScroll}
                    foodLogs={foodLogs}
                    onDeleteFoodLog={onDeleteFoodLog}
                    answers={answers}
                    biomechanics={biomechanics}
                    templates={templates}
                    subscriptionState={subscriptionState}
                  />
                </Suspense>
              </ScreenErrorBoundary>
            </motion.div>
          )}

          {activeTab === 'training' && (
            <motion.div
              key="training"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full absolute inset-0"
            >
              <ScreenErrorBoundary screenName="training">
                <Suspense fallback={<ScreenFallback />}>
                  <TrainingScreen
                    answers={answers}
                    biomechanics={biomechanics}
                    workoutLogs={workoutLogs}
                    workoutTemplates={workoutTemplates}
                    onAddWorkoutLog={onAddWorkoutLog}
                    onAddWorkoutTemplate={onAddWorkoutTemplate}
                    onDeleteWorkoutLog={onDeleteWorkoutLog}
                    onDeleteWorkoutTemplate={onDeleteWorkoutTemplate}
                    recoveryData={trainingContext?.recoveryData ?? null}
                    progressDiagnosis={trainingContext?.progressDiagnosis ?? null}
                    subscriptionState={subscriptionState}
                    onNavigateToVaelorPlus={goToVaelorPlus}
                    onScroll={handleScroll}
                  />
                </Suspense>
              </ScreenErrorBoundary>
            </motion.div>
          )}

          {activeTab === 'progress' && (
            <motion.div
              key="progress"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full absolute inset-0"
            >
              <ScreenErrorBoundary screenName="progress">
                <Suspense fallback={<ScreenFallback />}>
                <ProgressScreen
                  answers={answers}
                  foodLogs={foodLogs}
                  sleepLogs={sleepLogs}
                  weightLogs={weightLogs}
                  onAddSleepLog={onAddSleepLog}
                  onAddWeightLog={onAddWeightLog}
                  onDeleteWeightLog={onDeleteWeightLog}
                  onDeleteSleepLog={onDeleteSleepLog}
                  onScroll={handleScroll}
                  biomechanics={biomechanics}
                />
                </Suspense>
              </ScreenErrorBoundary>
            </motion.div>
          )}

          {activeTab === 'weekly-report' && (
            <motion.div
              key="weekly-report"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full absolute inset-0"
            >
              <ScreenErrorBoundary screenName="weekly-report">
                <Suspense fallback={<ScreenFallback />}>
                {isVaelorPlus ? (
                  <WeeklyReportScreen
                    snapshots={snapshots}
                    onScroll={handleScroll}
                    onBack={handleBackFromWeeklyReport}
                  />
                ) : (
                  <LockedTabTeaser feature="weeklyReport" onBack={handleBackFromWeeklyReport}>
                    <LockedFeatureSheet
                      feature="weeklyReport"
                      isOpen={!dismissedLockedSheets['weekly-report']}
                      onDismiss={() => dismissLockedSheet('weekly-report')}
                      onUnlock={goToVaelorPlus}
                    />
                  </LockedTabTeaser>
                )}
                </Suspense>
              </ScreenErrorBoundary>
            </motion.div>
          )}

          {activeTab === 'recovery' && (
            <motion.div
              key="recovery"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full absolute inset-0"
            >
              <ScreenErrorBoundary screenName="recovery">
                <Suspense fallback={<ScreenFallback />}>
                {isVaelorPlus ? (
                  <RecoveryScreen answers={answers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} workoutLogs={workoutLogs} onScroll={handleScroll} biomechanics={biomechanics} onOpenWeeklyReport={handleOpenWeeklyReport} />
                ) : (
                  <LockedTabTeaser feature="recoveryScore">
                    <LockedFeatureSheet
                      feature="recoveryScore"
                      isOpen={!dismissedLockedSheets['recovery']}
                      onDismiss={() => dismissLockedSheet('recovery')}
                      onUnlock={goToVaelorPlus}
                    />
                  </LockedTabTeaser>
                )}
                </Suspense>
              </ScreenErrorBoundary>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <ScreenErrorBoundary screenName="profile-drawer">
        <ProfileDrawer
          isOpen={isProfileOpen}
          onClose={handleCloseProfile}
          user={user}
          answers={answers}
          foodLogs={foodLogs}
          sleepLogs={sleepLogs}
          weightLogs={weightLogs}
          onUpdateAnswers={onUpdateAnswers}
          onLogout={onReset}
          onEraseAllData={onEraseAllData}
          onDeleteAccount={onDeleteAccount}
          activeSection={activeSection}
          onSectionChange={handleSectionChange}
          onGoogleSignIn={onGoogleSignIn}
          subscriptionState={subscriptionState}
          onEntitlementChange={onEntitlementChange}
          showSyncError={showSyncError}
          vaelorId={vaelorId}
        />
      </ScreenErrorBoundary>
    </MainAppLayout>
  );
}

interface LockedTabTeaserProps {
  feature: "recoveryScore" | "weeklyReport" | "mealTemplates";
  onBack?: () => void;
  children: React.ReactNode;
}

/**
 * Static backdrop shown behind LockedFeatureSheet when a whole tab (Recovery,
 * Weekly Report) is Vaelor Plus-only. Deliberately simple — a branded lock
 * teaser, not a blurred render of the real screen (which would mean running
 * that screen's data computation just to hide it). The sheet itself carries
 * the actual upgrade copy; this is just what remains visible once dismissed.
 */
function LockedTabTeaser({ feature, onBack, children }: LockedTabTeaserProps) {
  const label = feature === "recoveryScore" ? "Recovery Score" : feature === "mealTemplates" ? "Meal Templates" : "Weekly Report";
  return (
    <div className={`w-full h-full flex flex-col items-center justify-center gap-4 ${BACKGROUND.canvas} ${FONT.body} px-8 text-center relative`}>
      {onBack && (
        <button onClick={onBack} className={`absolute top-4 left-4 text-xs uppercase tracking-wider ${TEXT.disabled} hover:${TEXT.primary} transition-colors`}>
          Back
        </button>
      )}
      <div className={`w-12 h-12 ${RADIUS.full} ${COLOR.premium.tint} border ${COLOR.premium.border} flex items-center justify-center`}>
        <Lock className={`w-5 h-5 ${COLOR.premium.text}`} />
      </div>
      <p className={`text-xs ${TEXT.tertiary}`}>{label} is a Vaelor Plus feature.</p>
      {children}
    </div>
  );
}
