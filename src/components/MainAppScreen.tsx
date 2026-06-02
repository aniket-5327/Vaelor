import React, { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useLocation, useNavigate } from "react-router-dom";
import { MainAppLayout } from "./MainAppLayout";
import ResultsDashboard from "./ResultsDashboard";
import { ProgressScreen } from "./ProgressScreen";
import { RecoveryScreen } from "./RecoveryScreen";
import { TopNavigation } from "./TopNavigation";
import { ProfileDrawer } from "./Profile/ProfileDrawer";
import { OnboardingAnswers, GeminiAnalysisPayload, FoodLog, SleepLog, WeightLog } from "../types";
import { User as FirebaseUser } from "firebase/auth";
import { calculatePhysiqueCore } from "../utils/bioCalculators";

export const LOCAL_STORAGE_RESET_KEY = "vaelor_last_reset_date";

interface MainAppScreenProps {
  user: FirebaseUser | null;
  answers: OnboardingAnswers;
  aiAnalysis: GeminiAnalysisPayload | null;
  onReset: () => void;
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
  onDeleteLocalData: () => void;
  onEraseAllData?: () => Promise<void>;
  onGoogleSignIn?: () => Promise<void>;
}

export function MainAppScreen({ 
  user,
  answers, 
  aiAnalysis, 
  onReset, 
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
  onDeleteLocalData,
  onEraseAllData,
  onGoogleSignIn
}: MainAppScreenProps) {
  const location = useLocation();
  const navigate = useNavigate();

  // Extract clean path and preview status
  const isPreview = location.pathname.startsWith('/preview-');
  const pathWithoutPreview = isPreview ? location.pathname.substring(8) : location.pathname;
  const cleanPath = pathWithoutPreview.startsWith('/') ? pathWithoutPreview.substring(1) : pathWithoutPreview;

  // Determine active tab while preserving state when drawer is opened
  const [lastValidTab, setLastValidTab] = useState<'dashboard' | 'progress' | 'recovery'>(() => {
    const parts = cleanPath.split('/');
    const firstPart = parts[0];
    return ['dashboard', 'progress', 'recovery'].includes(firstPart) 
      ? (firstPart as 'dashboard' | 'progress' | 'recovery') 
      : 'dashboard';
  });

  useEffect(() => {
    const parts = cleanPath.split('/');
    const firstPart = parts[0];
    if (['dashboard', 'progress', 'recovery'].includes(firstPart)) {
      setLastValidTab(firstPart as 'dashboard' | 'progress' | 'recovery');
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
    'profile/intelligence',
    'profile/logout_confirm',
    'profile/settings', 
    'profile/account', 
    'profile/about', 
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
    } else if (section === 'intelligence') {
      navigate(`${basePath}profile/intelligence`);
    } else if (section === 'logout_confirm') {
      navigate(`${basePath}profile/logout_confirm`);
    } else {
      navigate(`${basePath}profile/${section}`);
    }
  };

  const biomechanics = React.useMemo(() => {
    return calculatePhysiqueCore(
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
  }, [answers]);

  return (
    <MainAppLayout showDock={showDock}>
      <TopNavigation onOpenProfile={handleOpenProfile} />
      
      <div className="absolute top-[68px] bottom-0 left-0 right-0">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="w-full h-full absolute inset-0"
            >
              <ResultsDashboard 
                initialAnswers={answers}
                aiAnalysis={aiAnalysis}
                onReset={onReset}
                isFallback={isFallback}
                onScroll={handleScroll}
                onUpdateAnswers={onUpdateAnswers}
                foodLogs={foodLogs}
                sleepLogs={sleepLogs}
                biomechanics={biomechanics}
              />
            </motion.div>
          )}
          
          {activeTab === 'progress' && (
            <motion.div
              key="progress"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="w-full h-full absolute inset-0"
            >
              <ProgressScreen answers={answers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onAddFoodLog={onAddFoodLog} onAddSleepLog={onAddSleepLog} onAddWeightLog={onAddWeightLog} onDeleteWeightLog={onDeleteWeightLog} onDeleteSleepLog={onDeleteSleepLog} onScroll={handleScroll} biomechanics={biomechanics} />
            </motion.div>
          )}
          
          {activeTab === 'recovery' && (
            <motion.div
              key="recovery"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="w-full h-full absolute inset-0"
            >
              <RecoveryScreen answers={answers} foodLogs={foodLogs} sleepLogs={sleepLogs} weightLogs={weightLogs} onScroll={handleScroll} biomechanics={biomechanics} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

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
        onDeleteLocalData={onDeleteLocalData}
        onEraseAllData={onEraseAllData}
        activeSection={activeSection}
        onSectionChange={handleSectionChange}
        onGoogleSignIn={onGoogleSignIn}
        biomechanics={biomechanics}
      />
    </MainAppLayout>
  );
}
