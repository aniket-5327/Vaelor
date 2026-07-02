import React, { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import { MainAppLayout } from "./MainAppLayout";
import ResultsDashboard from "./ResultsDashboard";
import { NutritionScreen, FoodFlow } from "./NutritionScreen";
import { ProgressScreen } from "./ProgressScreen";
import { WeeklyReportScreen } from "./WeeklyReportScreen";
import { RecoveryScreen } from "./RecoveryScreen";
import { TopNavigation } from "./TopNavigation";
import ScreenErrorBoundary from "./ScreenErrorBoundary";
import { ProfileDrawer } from "./Profile/ProfileDrawer";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, WeeklySnapshot } from "../types";
import { MealTemplate } from "../utils/templates";
import { User as FirebaseUser } from "firebase/auth";
import { runPhysiqueCore } from "../utils/bioCalculators";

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
  onGoogleSignIn?: () => Promise<void>;
  templates: MealTemplate[];
  onAddTemplate: (template: MealTemplate) => void;
  onDeleteTemplate: (id: string) => void;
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
  onDeleteTemplate
}: MainAppScreenProps) {
  const location = useLocation();
  const navigate = useNavigate();

  // Extract clean path and preview status
  const isPreview = location.pathname.startsWith('/preview-');
  const pathWithoutPreview = isPreview ? location.pathname.substring(9) : location.pathname;
  const cleanPath = pathWithoutPreview.startsWith('/') ? pathWithoutPreview.substring(1) : pathWithoutPreview;

  // Determine active tab while preserving state when drawer is opened
  const [lastValidTab, setLastValidTab] = useState<'dashboard' | 'nutrition' | 'progress' | 'recovery' | 'weekly-report'>(() => {
    const parts = cleanPath.split('/');
    const firstPart = parts[0];
    return ['dashboard', 'nutrition', 'progress', 'recovery', 'weekly-report'].includes(firstPart)
      ? (firstPart as 'dashboard' | 'nutrition' | 'progress' | 'recovery' | 'weekly-report')
      : 'dashboard';
  });

  useEffect(() => {
    const parts = cleanPath.split('/');
    const firstPart = parts[0];
    if (['dashboard', 'nutrition', 'progress', 'recovery', 'weekly-report'].includes(firstPart)) {
      setLastValidTab(firstPart as 'dashboard' | 'nutrition' | 'progress' | 'recovery' | 'weekly-report');
    }
  }, [cleanPath]);

  const activeTab = lastValidTab;
  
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
    'profile/about',
    'profile/legal',
    'settings',
    'account',
    'about'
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
    localStorage.setItem(LOCAL_STORAGE_RESET_KEY, today);
  }, []);
  
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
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
  };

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

  const biomechanics = React.useMemo(() => {
    return runPhysiqueCore(answers);
  }, [answers]);

  // ── NutritionScreen → ProgressScreen flow bridge ─────────────────────────
  const [pendingFlow, setPendingFlow] = useState<FoodFlow | null>(null);

  const handleOpenFlow = (flow: FoodFlow) => {
    setPendingFlow(flow);
    setLastValidTab('progress'); // mount ProgressScreen this render, not after useEffect round-trip
    const basePath = isPreview ? "/preview-" : "/";
    navigate(`${basePath}progress`);
  };

  const handleFlowClosed = () => {
    setLastValidTab('nutrition');
    const basePath = isPreview ? "/preview-" : "/";
    navigate(`${basePath}nutrition`);
  };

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
        <TopNavigation onOpenProfile={handleOpenProfile} />
      </ScreenErrorBoundary>
      
      <div className="absolute top-[68px] bottom-0 left-0 right-0">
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
                />
              </ScreenErrorBoundary>
            </motion.div>
          )}
          
          {activeTab === 'nutrition' && (
            <motion.div
              key="nutrition"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="w-full h-full absolute inset-0"
            >
              <ScreenErrorBoundary screenName="nutrition">
                <NutritionScreen onScroll={handleScroll} onOpenFlow={handleOpenFlow} />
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
                <ProgressScreen
                  answers={answers}
                  foodLogs={foodLogs}
                  sleepLogs={sleepLogs}
                  weightLogs={weightLogs}
                  onAddFoodLog={onAddFoodLog}
                  onAddSleepLog={onAddSleepLog}
                  onAddWeightLog={onAddWeightLog}
                  onDeleteWeightLog={onDeleteWeightLog}
                  onDeleteSleepLog={onDeleteSleepLog}
                  onDeleteFoodLog={onDeleteFoodLog}
                  onScroll={handleScroll}
                  biomechanics={biomechanics}
                  initialFlow={pendingFlow}
                  onFlowConsumed={() => setPendingFlow(null)}
                  onFlowClosed={handleFlowClosed}
                  templates={templates}
                  onAddTemplate={onAddTemplate}
                  onDeleteTemplate={onDeleteTemplate}
                />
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
                <WeeklyReportScreen
                  snapshots={snapshots}
                  onScroll={handleScroll}
                  onBack={handleBackFromWeeklyReport}
                />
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
                <RecoveryScreen answers={answers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onScroll={handleScroll} biomechanics={biomechanics} onOpenWeeklyReport={handleOpenWeeklyReport} />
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
          biomechanics={biomechanics}
        />
      </ScreenErrorBoundary>
    </MainAppLayout>
  );
}
