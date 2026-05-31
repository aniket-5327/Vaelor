import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Activity, ShieldCheck, Cpu, Terminal, CheckCircle } from "lucide-react";

interface AnalysisScreenProps {
  onComplete: () => void;
  isReady: boolean;
}

const ONBOARDING_STAGES = [
  "Creating Account",
  "Syncing Cloud Profile",
  "Generating Physique Model",
  "Calibrating Intelligence",
  "Launching Dashboard"
];

const SCIENTIFIC_PHASES = [
  "Deconstructing somatic parameters...",
  "Calibrating biological constants (Mifflin-St Jeor)...",
  "Solving muscular skeletal leverage coefficients...",
  "Calculating Fat Free Mass Index (FFMI) ceiling...",
  "Running adaptive neural recovery simulations...",
  "Interfacing with server-side AI physical summarizer...",
  "Structuring custom elite macronutrient distributions..."
];

export default function AnalysisScreen({ onComplete, isReady }: AnalysisScreenProps) {
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [currentStage, setCurrentStage] = useState(0);
  const [showSuccess, setShowSuccess] = useState(false);

  // Phase text rotater (technical detail console reading)
  useEffect(() => {
    if (showSuccess) return;
    const textInterval = setInterval(() => {
      setPhaseIndex(prev => {
        if (prev < SCIENTIFIC_PHASES.length - 1) {
          return prev + 1;
        }
        return prev;
      });
    }, 800);

    return () => clearInterval(textInterval);
  }, [showSuccess]);

  // Handle stage increments smoothly (Simulating active system status calibration)
  useEffect(() => {
    if (showSuccess) return;

    const stageInterval = setInterval(() => {
      setCurrentStage(prev => {
        // If we reach "Calibrating Intelligence", hold there until the backend isReady is true
        if (prev === 3) {
          if (isReady) {
            return 4; // Move to Launching Dashboard
          }
          return 3;
        }
        if (prev >= 4) {
          return 4;
        }
        return prev + 1;
      });
    }, 1200);

    return () => clearInterval(stageInterval);
  }, [isReady, showSuccess]);

  // Force quick progression check when isReady resolves instantly
  useEffect(() => {
    if (isReady && currentStage < 4) {
      setCurrentStage(4);
    }
  }, [isReady, currentStage]);

  // Handle transitions and strict automatic completion trigger
  useEffect(() => {
    let successTimeout: ReturnType<typeof setTimeout>;
    
    if (currentStage === 4 && isReady && !showSuccess) {
      // Pause 400ms at Stage 4 before initiating success animation
      const delayTimeout = setTimeout(() => {
        setShowSuccess(true);
      }, 400);
      return () => clearTimeout(delayTimeout);
    }

    if (showSuccess) {
      console.log("[Vaelor Diagnostic] Profile Calibrated. Direct automatic transition scheduled in 500ms.");
      successTimeout = setTimeout(() => {
        console.log("[Vaelor Diagnostic] navigation started");
        onComplete();
      }, 500);
    }

    return () => {
      if (successTimeout) clearTimeout(successTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStage, isReady, showSuccess]);

  return (
    <div id="analysis-screen-container" className="flex flex-col h-full bg-[#050505] px-8 py-10 justify-between items-center text-center font-sans relative overflow-hidden">
      
      {/* Upper scanning telemetry accent */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-500/10 to-transparent animate-pulse" />
      <div className="absolute -top-[10%] left-1/2 -translate-x-1/2 w-64 h-64 bg-emerald-500/[0.02] rounded-full blur-3xl opacity-50" />

      {/* Brand Watermark top */}
      <div className="pt-4 z-10 transition-opacity duration-500" style={{ opacity: showSuccess ? 0 : 1 }}>
        <span className="text-[10px] font-sans tracking-[0.3em] text-zinc-500 block">VAELOR LABORATORY</span>
        <span className="text-[8px] font-sans text-zinc-600 block mt-1 uppercase">SOMA-PROFILER STATUS: {currentStage === 4 ? "COMPLETE" : "RUNNING"}</span>
      </div>

      {/* Main scanner core visual */}
      <div className="flex-1 flex flex-col justify-center items-center z-10 w-full px-4">
        
        {/* Futuristic glowing circular telemetry */}
        <div className={`relative w-36 h-36 mb-6 flex items-center justify-center transition-all duration-1000 ${showSuccess ? 'scale-110 opacity-0' : 'scale-100 opacity-100'}`}>
          
          {/* Animated pulsing outer bezel */}
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 8, ease: "linear" }}
            className="absolute inset-0 rounded-full border border-dashed border-white/5"
          />

          {/* Core circular scanner line */}
          <motion.div 
            animate={{ rotate: -360 }}
            transition={{ repeat: Infinity, duration: 5, ease: "linear" }}
            className={`absolute inset-2 rounded-full border border-white/10 ${currentStage === 4 ? 'border-emerald-500' : 'border-t-zinc-400 border-b-zinc-400'} transition-colors duration-500`}
          />
          
          {/* Internal rotating digital teeth */}
          <motion.div 
            animate={{ scale: [0.97, 1.03, 0.97] }}
            transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
            className="absolute inset-6 rounded-full border border-white/5 flex items-center justify-center bg-zinc-900/10 backdrop-blur-md shadow-inner"
          />

          <div className="absolute flex flex-col items-center">
            <motion.div
              animate={{ opacity: [0.4, 1, 0.4] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
            >
              <Activity className={`w-5 h-5 mb-1 ${currentStage === 4 ? 'text-emerald-400' : 'text-zinc-400'} transition-colors duration-500`} />
            </motion.div>
            <span className="text-2xl font-sans font-extralight tracking-tighter text-white">
              {currentStage + 1}/5
            </span>
            <span className="text-[8px] font-sans text-zinc-500 uppercase tracking-widest mt-0.5">Stage</span>
          </div>

        </div>

        {/* Status Stages vertical calibration checklist */}
        <div className={`w-full max-w-xs mt-2 mb-8 text-left space-y-3 bg-white/[0.01] border border-white/5 rounded-2xl p-5 backdrop-blur-md transition-all duration-1000 ${showSuccess ? 'scale-90 opacity-0' : 'scale-100 opacity-100'}`}>
          {ONBOARDING_STAGES.map((stage, idx) => {
            const isCompleted = idx < currentStage;
            const isActive = idx === currentStage;
            return (
              <div key={stage} className={`flex items-center gap-3 transition-all duration-300 ${isActive ? 'scale-[1.01]' : 'opacity-50 scale-100'}`}>
                <div className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-mono border transition-all ${
                  isCompleted ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400" :
                  isActive ? "bg-white/10 border-white/40 text-white animate-pulse" :
                  "bg-transparent border-white/5 text-zinc-600"
                }`}>
                  {isCompleted ? "✓" : idx + 1}
                </div>
                <span className={`text-[10.5px] font-sans tracking-wider uppercase transition-colors ${
                  isActive ? "text-white font-semibold" :
                  isCompleted ? "text-zinc-300" :
                  "text-zinc-600"
                }`}>
                  {stage}
                </span>
              </div>
            );
          })}
        </div>

        {/* Secondary textual readouts / Success Display */}
        <div className="w-full max-w-sm min-h-[50px] flex flex-col justify-center items-center text-center space-y-1 relative">
          <AnimatePresence mode="wait">
            {!showSuccess ? (
              <motion.div
                key="phases"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
                className="w-full"
              >
                <div className="text-zinc-450 font-sans text-[10px] tracking-wider uppercase mb-1">
                  {SCIENTIFIC_PHASES[phaseIndex]}
                </div>
                <div className="flex items-center justify-center gap-1.5 text-[9px] text-zinc-500 font-sans uppercase">
                  <Terminal className="w-3 h-3 text-zinc-500" />
                  <span>Calibrating elite bio-model parameters...</span>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 w-full"
              >
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 shadow-[0_0_20px_rgba(16,185,129,0.2)] mb-2">
                  <CheckCircle className="w-6 h-6 text-emerald-400" />
                </div>
                <h2 className="text-white font-sans text-base tracking-widest uppercase font-bold">
                  PROFILE CALIBRATED
                </h2>
                <p className="text-zinc-400 text-[11px] font-light max-w-[220px] leading-relaxed">
                  Biological intelligence model successfully generated
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </div>

      {/* Cybernetic details footer */}
      <div className="w-full max-w-xs z-10 border-t border-white/5 pt-6 transition-opacity duration-500" style={{ opacity: showSuccess ? 0 : 1 }}>
        <div className="flex justify-between items-center text-[10px] font-sans text-zinc-500">
          <div className="flex items-center gap-1">
            <Cpu className="w-3 h-3 text-zinc-400" />
            <span>ALGORITHM_v4.2</span>
          </div>
          <div className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
            <span>SECURE CHANNEL</span>
          </div>
        </div>
      </div>
    </div>
  );
}
