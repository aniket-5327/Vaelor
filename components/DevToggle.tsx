import { useState } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { Settings } from "lucide-react";
import { mockAnswers, mockAiAnalysis } from "../utils/mockData";

export function DevToggle() {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  // ONLY appear in preview/development mode. NEVER appear for production users.
  if (import.meta.env.PROD) return null;

  return (
    <>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-[9998] w-10 h-10 rounded-full bg-[#0A0A0A]/80 backdrop-blur-md border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white transition-all shadow-xl active:scale-95 animate-pulse"
      >
        <Settings className="w-4 h-4" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-20 right-6 z-[9999] bg-[#0A0A0A]/90 backdrop-blur-md border border-white/10 rounded-xl p-3 shadow-2xl flex flex-col gap-2 min-w-[180px]"
          >
            <div className="text-[9px] uppercase tracking-wider text-zinc-500 font-mono font-bold px-2 pb-1 border-b border-white/5">
              Dev Onboarding Bypass
            </div>
            
            <button 
              onClick={() => {
                localStorage.setItem("hasSeenIntro", "false");
                localStorage.setItem("hasCompletedOnboarding", "false");
                localStorage.setItem("hasCreatedProfile", "false");
                localStorage.removeItem("vaelor_session_active");
                localStorage.removeItem("vaelor_onboarding_answers");
                localStorage.removeItem("vaelor_onboarding_analysis");
                setIsOpen(false);
                window.location.href = "/";
              }}
              className="text-left text-xs font-light text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 p-2 rounded-lg transition-colors"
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
                setIsOpen(false);
                window.location.href = "/onboarding";
              }}
              className="text-left text-xs font-light text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 p-2 rounded-lg transition-colors"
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
                setIsOpen(false);
                window.location.href = "/dashboard";
              }}
              className="text-left text-xs font-light text-zinc-300 hover:text-white bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 p-2 rounded-lg transition-colors"
            >
              Go To Dashboard
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
