import React, { useState } from "react";
import { User, Activity, Edit3, Settings, Shield, LogOut, ArrowLeft, Brain } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../../types";
import { EditProfileMenu } from "./EditProfileMenu";
import { ProfileIntelligence } from "./ProfileIntelligence";
import { User as FirebaseUser } from "firebase/auth";
import { isFirebaseSetupPlaceholder, CLOUD_SYNC_ENABLED } from "../../utils/firebase";
import { mockAnswers, mockAiAnalysis } from "../../utils/mockData";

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
  onDeleteLocalData: () => void;
  activeSection: string | null;
  onSectionChange: (section: string | null) => void;
  onGoogleSignIn?: () => Promise<void>;
  biomechanics: any;
}

export function ProfileDrawer({ 
  isOpen, 
  onClose, 
  user,
  answers, 
  foodLogs,
  sleepLogs,
  weightLogs,
  onUpdateAnswers, 
  onLogout, 
  onDeleteLocalData,
  activeSection,
  onSectionChange,
  onGoogleSignIn,
  biomechanics
}: ProfileDrawerProps) {
  
  // Local state for inline data and privacy deletes confirmation
  const [confirmingAction, setConfirmingAction] = useState<'clear_data' | 'delete_profile' | null>(null);

  const handleBack = () => {
    if (confirmingAction) {
      setConfirmingAction(null);
    } else {
      onSectionChange(null); // return to main Profile
    }
  };

  const handleClose = () => {
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
             initial={{ opacity: 0 }}
             animate={{ opacity: 1 }}
             exit={{ opacity: 0 }}
             transition={{ duration: 0.25, ease: "easeOut" }}
             onClick={handleClose}
             className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[900]"
          />
          
          {/* Drawer Panel */}
          <motion.div
             initial={{ x: "100%" }}
             animate={{ x: 0 }}
             exit={{ x: "100%" }}
             transition={{ type: "tween", ease: [0.16, 1, 0.3, 1], duration: 0.38 }}
             style={{ transform: "translate3d(0, 0, 0)", willChange: "transform" }}
             className="fixed top-0 right-0 bottom-0 w-[85%] max-w-sm bg-[#070708] border-l border-white/5 z-[1000] shadow-2xl flex flex-col"
          >
             {/* Dynamic Header */}
             <div className="p-5 border-b border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                   <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-zinc-800 to-zinc-900 border border-white/10 flex items-center justify-center">
                     <span className="text-white text-sm font-light tracking-wider font-mono">
                       {(answers.firstName || "U").substring(0, 1).toUpperCase()}
                     </span>
                   </div>
                   <div className="flex flex-col">
                     <span className="text-white text-sm font-medium tracking-tight h-5">
                       {answers.firstName || "Physique User"}
                     </span>
                     <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-mono">
                       {answers.goal || "Intelligence Optimization"}
                     </span>
                   </div>
                </div>
                <button onClick={handleClose} className="p-2 -mr-2 text-zinc-500 hover:text-white transition-colors">
                  <span className="sr-only">Close Profile</span>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
             </div>
             
             {/* Main Options Menu */}
             {!activeSection && (
              <div className="p-6 flex flex-col gap-6 overflow-y-auto flex-1 font-sans">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                  <span className="text-[8px] uppercase tracking-[0.25em] text-emerald-400 font-mono font-medium">PROFILE CALIBRATED</span>
                </div>
                
                <div className="space-y-1">
                  <button onClick={() => onSectionChange("intelligence")} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/[0.03] transition-colors group">
                    <Brain className="w-4 h-4 text-zinc-400 group-hover:text-zinc-100" />
                    <span className="text-xs text-zinc-300 group-hover:text-white flex-1 text-left select-none">Profile Intelligence</span>
                  </button>
                  <button onClick={() => onSectionChange("edit")} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/[0.03] transition-colors group">
                    <Edit3 className="w-4 h-4 text-zinc-400 group-hover:text-zinc-100" />
                    <span className="text-xs text-zinc-300 group-hover:text-white flex-1 text-left select-none">Edit Profile</span>
                  </button>
                  <button onClick={() => onSectionChange("account")} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/[0.03] transition-colors group">
                    <User className="w-4 h-4 text-zinc-400 group-hover:text-zinc-100" />
                    <span className="text-xs text-zinc-300 group-hover:text-white flex-1 text-left select-none">Account Management</span>
                  </button>
                  <button onClick={() => onSectionChange("data")} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/[0.03] transition-colors group">
                    <Activity className="w-4 h-4 text-zinc-400 group-hover:text-zinc-100" />
                    <span className="text-xs text-zinc-300 group-hover:text-white flex-1 text-left select-none">Data & Privacy</span>
                  </button>
                  <button onClick={() => onSectionChange("settings")} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/[0.03] transition-colors group">
                    <Settings className="w-4 h-4 text-zinc-400 group-hover:text-zinc-100" />
                    <span className="text-xs text-zinc-300 group-hover:text-white flex-1 text-left select-none">App Settings</span>
                  </button>
                  <button onClick={() => onSectionChange("about")} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/[0.03] transition-colors group">
                    <Shield className="w-4 h-4 text-zinc-400 group-hover:text-zinc-100" />
                    <span className="text-xs text-zinc-300 group-hover:text-white flex-1 text-left select-none">About Vaelor</span>
                  </button>
                </div>
                
                <div className="mt-auto pt-8">
                  <button 
                    onClick={() => onSectionChange("logout_confirm")} 
                    className="w-full flex items-center justify-center gap-2 p-3 rounded-xl border border-red-500/20 text-red-500/90 hover:bg-red-500/10 transition-colors uppercase tracking-[0.2em] text-[9px] font-sans font-bold"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Log Out
                  </button>
                </div>
              </div>
             )}

             {/* Dynamic Section Submenus */}
             {activeSection === "intelligence" && (
                <ProfileIntelligence 
                  answers={answers} 
                  foodLogs={foodLogs} 
                  sleepLogs={sleepLogs} 
                  weightLogs={weightLogs} 
                  onBack={handleBack} 
                  biomechanics={biomechanics}
                />
             )}

             {activeSection === "edit" && (
                <EditProfileMenu onBack={handleBack} answers={answers} onUpdateAnswers={onUpdateAnswers} />
             )}

             {activeSection === "account" && (
                <div className="flex flex-col h-full bg-[#070708] font-sans">
                  <div className="p-4 border-b border-white/5 flex items-center justify-between">
                    <button onClick={handleBack} className="text-zinc-500 hover:text-white text-[10px] uppercase tracking-widest flex items-center gap-1">
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <span className="text-[9px] uppercase tracking-widest text-[#FFF]/80 font-mono font-medium">Account</span>
                  </div>
                  
                  <div className="p-6 flex flex-col gap-4 flex-grow overflow-y-auto">
                    {user ? (
                      // Dynamic Logged-in Cloud Account state
                      <div className="space-y-4">
                        <div className="p-4 rounded-xl border border-white/5 bg-white/[0.01]">
                          <span className="block text-[8px] text-zinc-500 uppercase tracking-widest mb-1 font-mono font-semibold">Registration Status</span>
                          <span className="inline-flex items-center gap-1.5 text-xs text-white">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                            Cloud Synced Profile
                          </span>
                        </div>

                        <div className="p-4 rounded-xl border border-white/5 bg-white/[0.01] space-y-3">
                          <span className="block text-[8px] text-zinc-500 uppercase tracking-widest font-mono font-semibold">User Details</span>
                          <div className="space-y-1">
                            <span className="block text-xs font-semibold text-white leading-none">
                              {user.displayName || "Elite User"}
                            </span>
                            <span className="block text-[10px] text-zinc-400 font-mono">
                              {user.email || "no-email-linked@google.com"}
                            </span>
                          </div>
                          {user.photoURL && (
                            <img 
                              src={user.photoURL} 
                              alt="Profile" 
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-full border border-white/10 mt-1"
                            />
                          )}
                        </div>

                        <div className="p-4 rounded-xl border border-white/5 bg-white/[0.01]">
                          <span className="block text-[8px] text-zinc-500 uppercase tracking-widest mb-1 font-mono font-semibold">Subscription Tier</span>
                          <span className="text-xs text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-indigo-400 font-semibold tracking-wider font-mono">
                            PRO CLINICAL ACCESS
                          </span>
                        </div>
                      </div>
                    ) : (
                      // Guest/Offline state
                      <div className="space-y-4">
                        <div className="p-4 rounded-xl border border-white/5 bg-white/[0.01]">
                          <span className="block text-[8px] text-zinc-500 uppercase tracking-widest mb-1 font-mono font-semibold">Registration Status</span>
                          <span className="block text-xs text-zinc-300 font-medium">Local Guest Profile</span>
                          <p className="text-[10px] text-zinc-500 leading-relaxed mt-1">
                            All your assessments, food records, weight history, and fitness calibrations reside securely in the browser's persistent sandbox.
                          </p>
                        </div>

                        {!CLOUD_SYNC_ENABLED ? (
                          <div className="p-4 rounded-xl border border-white/5 bg-white/[0.01] space-y-2">
                            <span className="block text-[8px] text-zinc-500 uppercase tracking-widest font-mono font-bold">Cloud Sync</span>
                            <p className="text-[10px] text-zinc-400 leading-relaxed font-light">
                              Physique backing with Google Synced profiles is disabled during local development mode. Your assessments and tracking logs are safe on this device.
                            </p>
                            <button 
                              disabled 
                              className="w-full flex items-center justify-center gap-2 p-3 mt-2 rounded-xl border border-white/5 bg-zinc-900/30 text-zinc-600 cursor-not-allowed text-[10px] uppercase tracking-wider font-mono font-bold"
                            >
                              Cloud Sync Coming Soon
                            </button>
                          </div>
                        ) : isFirebaseSetupPlaceholder ? (
                          // Firebase is incomplete warning state
                          <div className="p-4 rounded-xl border border-yellow-500/10 bg-yellow-500/[0.02] space-y-2">
                            <span className="block text-[8px] text-yellow-500 uppercase tracking-widest font-mono font-bold">PROVISIONING PENDING</span>
                            <p className="text-[10px] text-zinc-400 leading-relaxed font-light">
                              Connect with Google is running offline because automatic database setup is waiting for terms approval in AI Studio. Define credentials inside `VITE_FIREBASE_*` to activate.
                            </p>
                            <button 
                              disabled 
                              className="w-full flex items-center justify-center gap-2 p-3 mt-2 rounded-xl border border-white/5 bg-zinc-900/50 text-zinc-600 cursor-not-allowed text-[10px] uppercase tracking-wider font-mono font-bold"
                            >
                              Sync with Google (Disabled)
                            </button>
                          </div>
                        ) : (
                          // Real Firebase available - allow login linking
                          <div className="p-4 rounded-xl border border-white/5 bg-white/[0.01] space-y-3">
                            <span className="block text-[8px] text-zinc-500 uppercase tracking-widest font-mono font-semibold">Cloud Sync</span>
                            <p className="text-[10px] text-zinc-400 leading-relaxed font-light">
                              Link your local physique intelligence reports with Google Auth to sync calories and tracking metrics globally across screens.
                            </p>
                            <button 
                              onClick={onGoogleSignIn}
                              className="w-full flex items-center justify-center gap-2 p-3 mt-2 rounded-xl border border-white/10 hover:border-white/20 bg-zinc-900/50 hover:bg-zinc-900/90 text-white transition-colors active:scale-[0.98] text-[10px] uppercase tracking-wider font-mono font-semibold"
                            >
                              Connect Google Account
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
             )}

             {activeSection === "data" && (
                <div className="flex flex-col h-full bg-[#070708] font-sans">
                  <div className="p-4 border-b border-white/5 flex items-center justify-between">
                    <button onClick={handleBack} className="text-zinc-500 hover:text-white text-[10px] uppercase tracking-widest flex items-center gap-1">
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <span className="text-[9px] uppercase tracking-widest text-[#FFF]/80 font-mono">Data & Privacy</span>
                  </div>
                  
                  <div className="p-6 flex flex-col gap-4 flex-grow justify-between">
                    <div className="space-y-4">
                      {/* Export My Data */}
                      <button 
                        onClick={() => {
                          const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
                            profile: answers,
                            clinicalTimestamp: new Date().toISOString()
                          }, null, 2));
                          const downloadAnchor = document.createElement('a');
                          downloadAnchor.setAttribute("href", dataStr);
                          downloadAnchor.setAttribute("download", `vaelor_physique_backup_${answers.firstName || 'profile'}.json`);
                          document.body.appendChild(downloadAnchor);
                          downloadAnchor.click();
                          downloadAnchor.remove();
                        }}
                        className="w-full text-left p-4 rounded-xl border border-white/5 hover:bg-white/[0.02] transition-colors group select-none cursor-pointer"
                      >
                         <span className="block text-xs text-white group-hover:text-emerald-400 transition-colors">Export My Data</span>
                         <span className="block text-[10px] text-zinc-500 mt-1">Export your baseline physiological answers as a local JSON profile.</span>
                      </button>

                      {/* Clear Local Data is now interactive with confirmation */}
                      {confirmingAction === 'clear_data' ? (
                        <div className="p-4 rounded-xl border border-red-500/30 bg-red-500/[0.02] space-y-3">
                          <span className="block text-[9px] uppercase font-mono tracking-wider text-red-500">Confirm local data reset?</span>
                          <p className="text-[10px] text-zinc-400 leading-relaxed">
                            This will clear calorie logs, weight logs, and active session, resetting the physique intelligence workspace.
                          </p>
                          <div className="flex gap-2 pt-1">
                            <button 
                              onClick={() => setConfirmingAction(null)} 
                              className="flex-1 p-2 rounded-lg border border-white/10 text-white hover:bg-white/5 text-[9px] uppercase tracking-wider font-mono font-bold"
                            >
                              Cancel
                            </button>
                            <button 
                              onClick={() => {
                                onDeleteLocalData();
                                window.location.reload();
                              }}
                              className="flex-1 p-2 rounded-lg bg-red-500 text-black hover:bg-red-400 text-[9px] uppercase tracking-wider font-mono font-bold"
                            >
                              Reset
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button 
                          onClick={() => setConfirmingAction('clear_data')}
                          className="w-full text-left p-4 rounded-xl border border-red-500/20 hover:bg-red-500/[0.03] transition-colors"
                        >
                           <span className="block text-xs text-red-400">Clear Local Data</span>
                           <span className="block text-[10px] text-zinc-600 mt-1">Reset tracking parameters while preserving registration status.</span>
                        </button>
                      )}

                      {/* Delete Profile and logs */}
                      {confirmingAction === 'delete_profile' ? (
                        <div className="p-4 rounded-xl border border-red-500/40 bg-red-500/5 space-y-3">
                          <span className="block text-[9px] uppercase font-mono tracking-wider text-red-500">Permanently Delete Baseline?</span>
                          <p className="text-[10px] text-zinc-400 leading-relaxed">
                            This clears everything from secure client storage. There is no backup.
                          </p>
                          <div className="flex gap-2 pt-1">
                            <button 
                              onClick={() => setConfirmingAction(null)} 
                              className="flex-1 p-2 rounded-lg border border-white/10 text-white hover:bg-white/5 text-[9px] uppercase tracking-wider font-mono font-bold"
                            >
                              Cancel
                            </button>
                            <button 
                              onClick={() => {
                                onDeleteLocalData();
                                window.location.reload();
                              }}
                              className="flex-1 p-2 rounded-lg bg-red-500 text-black hover:bg-red-400 text-[9px] uppercase tracking-wider font-mono font-bold"
                            >
                              Delete All
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button 
                          onClick={() => setConfirmingAction('delete_profile')}
                          className="w-full text-left p-4 rounded-xl border border-red-500/20 hover:bg-red-500/[0.04] transition-colors active:scale-[0.99]"
                        >
                           <span className="block text-xs text-red-500 font-medium">Delete Profile Data</span>
                           <span className="block text-[10px] text-red-500/50 mt-1">Permanently erase all VAELOR history and analytics.</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
             )}

             {activeSection === "settings" && (
                <div className="flex flex-col h-full bg-[#070708] font-sans">
                  <div className="p-4 border-b border-white/5 flex items-center justify-between">
                    <button onClick={handleBack} className="text-zinc-500 hover:text-white text-[10px] uppercase tracking-widest flex items-center gap-1">
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <span className="text-[9px] uppercase tracking-widest text-[#FFF]/80 font-mono">App Settings</span>
                  </div>
                  <div className="p-6 flex flex-col gap-4 flex-grow">
                    <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.02]">
                       <span className="block text-[8px] text-emerald-500 uppercase tracking-widest mb-1 font-mono">Theme Selection</span>
                       <span className="block text-xs text-white">Vaelor High-Contrast Cinematic Dark</span>
                    </div>
                    
                    <div className="p-4 rounded-xl border border-white/5 bg-white/[0.01]">
                       <span className="block text-[8px] text-zinc-500 uppercase tracking-widest mb-1 font-mono">Telemetry & Pings</span>
                       <span className="block text-xs text-zinc-400">Disabled For Privacy</span>
                    </div>

                    <div className="p-4 rounded-xl border border-white/5 bg-white/[0.01]">
                       <span className="block text-[8px] text-zinc-500 uppercase tracking-widest mb-1 font-mono">Daily Reset Time</span>
                       <span className="block text-xs text-white font-mono">04:30 AM (Standard UTC)</span>
                    </div>

                     {!import.meta.env.PROD && (
                       <div className="p-4 rounded-xl border border-dashed border-zinc-800 bg-black/50 mt-4 flex flex-col gap-2">
                         <span className="block text-[8px] text-[#ff8a00] uppercase tracking-widest mb-1 font-mono font-bold">Developer Bypass (Dev Only)</span>
                         <button 
                           onClick={() => {
                             localStorage.setItem("hasSeenIntro", "false");
                             localStorage.setItem("hasCompletedOnboarding", "false");
                             localStorage.setItem("hasCreatedProfile", "false");
                             localStorage.removeItem("vaelor_session_active");
                             localStorage.removeItem("vaelor_onboarding_answers");
                             localStorage.removeItem("vaelor_onboarding_analysis");
                             window.location.href = "/";
                           }}
                           className="w-full text-left p-2.5 rounded-lg border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] transition-colors text-xs text-zinc-300 font-sans cursor-pointer"
                         >
                           Go To Intro
                         </button>
                         <button 
                           onClick={() => {
                             localStorage.setItem("hasSeenIntro", "true");
                             localStorage.setItem("hasCompletedOnboarding", "false");
                             localStorage.setItem("hasCreatedProfile", "false");
                             localStorage.removeItem("vaelor_onboarding_answers");
                             localStorage.removeItem("vaelor_onboarding_analysis");
                             window.location.href = "/onboarding";
                           }}
                           className="w-full text-left p-2.5 rounded-lg border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] transition-colors text-xs text-zinc-300 font-sans cursor-pointer"
                         >
                           Go To Onboarding
                         </button>
                         <button 
                           onClick={() => {
                             localStorage.setItem("hasSeenIntro", "true");
                             localStorage.setItem("hasCompletedOnboarding", "true");
                             localStorage.setItem("hasCreatedProfile", "true");
                             localStorage.setItem("vaelor_session_active", "true");
                             if (!localStorage.getItem("vaelor_onboarding_answers")) {
                               localStorage.setItem("vaelor_onboarding_answers", JSON.stringify(mockAnswers));
                             }
                             if (!localStorage.getItem("vaelor_onboarding_analysis")) {
                               localStorage.setItem("vaelor_onboarding_analysis", JSON.stringify(mockAiAnalysis));
                             }
                             window.location.href = "/dashboard";
                           }}
                           className="w-full text-left p-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 hover:bg-emerald-500/20 transition-colors text-xs text-zinc-300 font-sans cursor-pointer"
                         >
                           Go To Dashboard
                         </button>
                       </div>
                     )}
                  </div>
                </div>
             )}

             {activeSection === "about" && (
                <div className="flex flex-col h-full bg-[#070708] font-sans">
                  <div className="p-4 border-b border-white/5 flex items-center justify-between">
                    <button onClick={handleBack} className="text-zinc-500 hover:text-white text-[10px] uppercase tracking-widest flex items-center gap-1">
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <span className="text-[9px] uppercase tracking-widest text-[#FFF]/80 font-mono">About Vaelor</span>
                  </div>
                  <div className="p-8 flex flex-col items-center justify-center text-center h-full gap-6">
                    <div className="flex items-center gap-2">
                       <span className="text-xs font-light tracking-[0.3em] uppercase text-white font-mono">VAELOR</span>
                    </div>
                    <p className="text-xs text-zinc-400 font-light leading-relaxed max-w-[240px]">
                      VAELOR is an adaptive physique intelligence system designed to simplify biological optimization through measurable recovery, nutrition, and structural adherence tracking.
                    </p>
                    <div className="space-y-1 bg-white/[0.01] border border-white/5 rounded-xl px-4 py-3">
                      <span className="block text-[8px] uppercase tracking-widest text-zinc-500 font-mono">Model: Vaelor Engine 1.0</span>
                      <span className="block text-[8px] uppercase tracking-widest text-zinc-600 font-mono">Build Stamp: 5042A</span>
                    </div>
                  </div>
                </div>
             )}

             {activeSection === "logout_confirm" && (
                <div className="flex flex-col h-full bg-[#070708] font-sans">
                  <div className="p-4 border-b border-white/5 flex items-center justify-between">
                    <button onClick={handleBack} className="text-zinc-500 hover:text-white text-[10px] uppercase tracking-widest flex items-center gap-1">
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <span className="text-[9px] uppercase tracking-widest text-red-500 font-mono">Session Safety</span>
                  </div>
                  <div className="p-8 flex flex-col items-center justify-center text-center h-full gap-5">
                    <div className="w-12 h-12 rounded-full border border-red-500/20 flex items-center justify-center bg-red-500/[0.03] mb-2">
                      <LogOut className="w-5 h-5 text-red-500" />
                    </div>
                    <h3 className="text-white text-base tracking-wider uppercase font-medium">Log out of active session?</h3>
                    <p className="text-zinc-400 text-xs font-light max-w-[220px]">
                      Your clinical physique logs remain fully backed up on this device. Your telemetry statistics will clear.
                    </p>
                    
                    <div className="flex gap-4 mt-6 w-full">
                      <button onClick={handleBack} className="flex-1 py-3 rounded-xl border border-white/10 hover:bg-white/5 transition-colors text-white text-[10px] uppercase tracking-wider font-mono">
                        Cancel
                      </button>
                      <button onClick={onLogout} className="flex-1 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 transition-colors text-[10px] uppercase tracking-wider font-mono font-bold">
                        Logout
                      </button>
                    </div>
                  </div>
                </div>
             )}

          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
