import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Activity, Moon, Zap, Cpu, Network, ShieldCheck, Lock, ActivitySquare, Check, ChevronRight } from "lucide-react";

interface IntroSequenceScreenProps {
  onComplete: () => void;
  onSkip?: () => void; // Keep prop signature to avoid breakages, but we don't render Skip.
}

// -------------------------------------------------------------
// Component Visuals
// -------------------------------------------------------------

// Slide 1: CNS Signal Visual
const CNSVisual = ({ isActive }: { isActive: boolean }) => {
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setPercent(0);
      return;
    }
    let start = 0;
    const end = 98;
    const duration = 1500;
    let startTime: number | null = null;

    const animate = (time: number) => {
      if (!startTime) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      setPercent(Math.floor(ease * end));
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    requestAnimationFrame(animate);
  }, [isActive]);

  return (
    <div className="relative w-40 h-40 flex items-center justify-center">
      {/* Outer Pulse Rings */}
      <div className="absolute inset-0 rounded-full border border-white/5 bg-white/[0.01]" />
      <motion.div
        animate={{ scale: [1, 1.1, 1], opacity: [0.1, 0.3, 0.1] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className="absolute inset-2 rounded-full border border-white/10"
      />
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
        className="absolute inset-0 rounded-full border-t-2 border-white/20"
      />
      <div className="flex flex-col items-center justify-center space-y-1 z-10">
        <Network className="w-8 h-8 text-white animate-pulse" />
        <span className="text-[10px] font-mono tracking-widest text-zinc-400 uppercase">CNS Lock</span>
        <span className="text-[11px] font-mono text-white font-semibold">{percent}%</span>
      </div>
    </div>
  );
};

// Slide 2: Nutrition Intelligence Visual
const NutritionVisual = ({ isActive }: { isActive: boolean }) => {
  const [calories, setCalories] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setCalories(0);
      return;
    }
    let start = 0;
    const end = 2450;
    const duration = 1500;
    let startTime: number | null = null;

    const animate = (time: number) => {
      if (!startTime) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setCalories(Math.floor(ease * end));
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    requestAnimationFrame(animate);
  }, [isActive]);

  return (
    <div className="w-full max-w-[280px] flex flex-col space-y-4 border border-white/10 bg-[#070709] p-4 rounded-xl shadow-2xl relative overflow-hidden">
      <div className="absolute top-0 right-0 w-12 h-12 bg-white/[0.02] rounded-bl-full flex items-start justify-end p-2">
        <Zap className="w-3.5 h-3.5 text-white/30" />
      </div>
      
      <div className="flex justify-between items-baseline pr-4">
        <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase">Calorie Target</span>
        <span className="text-xl font-light text-white tracking-tight">{calories} <span className="text-[10px] uppercase text-zinc-500 font-sans">kcal</span></span>
      </div>
      
      <div className="space-y-2.5">
        {[
          { label: "Protein", current: 185, target: 185, unit: "g", width: "w-full" },
          { label: "Carbs", current: 240, target: 240, unit: "g", width: "w-[85%]" },
          { label: "Fats", current: 75, target: 75, unit: "g", width: "w-[65%]" }
        ].map((macro) => (
          <div key={macro.label} className="space-y-1">
            <div className="flex justify-between text-[9px] uppercase tracking-wider text-zinc-400 font-sans">
              <span>{macro.label}</span>
              <span className="font-mono text-white">{isActive ? macro.current : 0}{macro.unit}</span>
            </div>
            <div className="h-1 bg-white/5 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: isActive ? "100%" : 0 }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                className={`h-full bg-white/50 ${macro.width} shadow-[0_0_6px_rgba(255,255,255,0.2)]`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Slide 3: Recovery Intelligence Visual
const RecoveryVisual = ({ isActive }: { isActive: boolean }) => {
  const [readiness, setReadiness] = useState(0);
  const [sleep, setSleep] = useState(0);
  const [recovery, setRecovery] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setReadiness(0);
      setSleep(0);
      setRecovery(0);
      return;
    }
    const duration = 1500;
    let startTime: number | null = null;

    const animate = (time: number) => {
      if (!startTime) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setReadiness(Math.floor(ease * 88));
      setSleep(Math.floor(ease * 92));
      setRecovery(Math.floor(ease * 85));
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    requestAnimationFrame(animate);
  }, [isActive]);

  return (
    <div className="w-full max-w-[280px] flex flex-col space-y-3.5 border border-white/10 bg-[#070709] p-4 rounded-xl shadow-2xl relative overflow-hidden">
      <div className="absolute top-0 right-0 w-12 h-12 bg-white/[0.02] rounded-bl-full flex items-start justify-end p-2">
        <Moon className="w-3.5 h-3.5 text-white/30" />
      </div>
      
      <div className="flex items-center justify-between pb-1 border-b border-white/5 pr-4">
        <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase">Recovery Engine</span>
        <span className="text-[9px] font-mono text-white font-bold tracking-widest">OPTIMAL</span>
      </div>
      
      <div className="grid grid-cols-2 gap-2.5">
        {[
          { label: "Readiness", val: readiness, suffix: "%" },
          { label: "Sleep Score", val: sleep, suffix: "%" },
          { label: "Recovery", val: recovery, suffix: "%" },
          { label: "Stress Load", val: 34, suffix: "%" }
        ].map((metric) => (
          <div key={metric.label} className="bg-black/35 border border-white/5 p-2.5 rounded-lg flex flex-col space-y-1">
            <span className="text-[8px] uppercase tracking-wider text-zinc-500 font-sans">{metric.label}</span>
            <span className="text-base font-light text-white tracking-tight">{metric.val}{metric.suffix}</span>
            <div className="h-0.5 bg-white/5 w-full rounded-full overflow-hidden mt-0.5">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: isActive ? `${metric.val}%` : 0 }}
                transition={{ duration: 1.2, ease: "easeOut" }}
                className="h-full bg-white/40"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Slide 4: Physique Intelligence Visual
const PhysiqueVisual = ({ isActive }: { isActive: boolean }) => {
  const [bf, setBf] = useState(0);
  const [ffmi, setFfmi] = useState(0);
  const [leanMass, setLeanMass] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setBf(0);
      setFfmi(0);
      setLeanMass(0);
      return;
    }
    const duration = 1500;
    let startTime: number | null = null;

    const animate = (time: number) => {
      if (!startTime) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setBf(Math.floor(ease * 14));
      setFfmi(parseFloat((ease * 22.4).toFixed(1)));
      setLeanMass(parseFloat((ease * 65.4).toFixed(1)));
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    requestAnimationFrame(animate);
  }, [isActive]);

  return (
    <div className="w-full max-w-[280px] flex flex-col space-y-3.5 border border-white/10 bg-[#070709] p-4 rounded-xl shadow-2xl relative overflow-hidden">
      <div className="absolute top-0 right-0 w-12 h-12 bg-white/[0.02] rounded-bl-full flex items-start justify-end p-2">
        <Activity className="w-3.5 h-3.5 text-white/30" />
      </div>
      
      <div className="flex items-center justify-between pb-1 border-b border-white/5 pr-4">
        <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase">Physique Intel</span>
        <span className="text-[9px] font-mono text-zinc-400 font-bold tracking-widest">MAP COMPLETED</span>
      </div>
      
      <div className="space-y-2.5">
        {[
          { label: "Body Fat Percentage", val: bf, suffix: "%" },
          { label: "Lean Muscle Mass", val: leanMass, suffix: " kg" },
          { label: "Fat-Free Mass Index (FFMI)", val: ffmi, suffix: "" },
          { label: "Body Mass Index (BMI)", val: 23.5, suffix: "" }
        ].map((metric) => (
          <div key={metric.label} className="flex justify-between items-center pr-2">
            <span className="text-[9px] uppercase tracking-wider text-zinc-400 font-sans">{metric.label}</span>
            <span className="text-xs text-white font-mono font-medium">{metric.val}{metric.suffix}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Slide 5: Adaptive Intelligence Checklist Visual
const AdaptiveVisual = ({ isActive }: { isActive: boolean }) => {
  const items = [
    "Recovery Engine",
    "Nutrition Intelligence",
    "Physique Intelligence",
    "Progress Tracking",
    "Adaptive Planning"
  ];
  
  const [activeItems, setActiveItems] = useState<number[]>([]);

  useEffect(() => {
    if (!isActive) {
      setActiveItems([]);
      return;
    }
    setActiveItems([]);
    const timers = items.map((_, i) => {
      return setTimeout(() => {
        setActiveItems(prev => [...prev, i]);
      }, 200 + i * 350);
    });
    return () => timers.forEach(clearTimeout);
  }, [isActive]);

  return (
    <div className="w-full max-w-[280px] flex flex-col space-y-3 border border-white/10 bg-[#070709] p-5 rounded-xl shadow-2xl text-left relative overflow-hidden">
      <div className="absolute top-0 right-0 w-12 h-12 bg-white/[0.02] rounded-bl-full flex items-start justify-end p-2">
        <Cpu className="w-3.5 h-3.5 text-white/30" />
      </div>
      
      <div className="pb-1 border-b border-white/5 text-center">
        <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase">System Readiness Checklist</span>
      </div>
      
      <div className="space-y-2 mt-1">
        {items.map((item, i) => {
          const isItemActive = activeItems.includes(i);
          return (
            <div key={item} className="flex items-center space-x-3">
              <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-all duration-300 ${
                isItemActive ? "border-white bg-white/10 text-white" : "border-white/10 text-transparent"
              }`}>
                <Check className="w-2.5 h-2.5 shrink-0" />
              </div>
              <span className={`text-[10px] font-sans tracking-wide transition-colors duration-350 ${
                isItemActive ? "text-white" : "text-zinc-650"
              }`}>
                {item}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// -------------------------------------------------------------
// Main Component
// -------------------------------------------------------------

export default function IntroSequenceScreen({ onComplete }: IntroSequenceScreenProps) {
  const [activeSlide, setActiveSlide] = useState(0);

  const slidesData = [
    {
      title: "Your body is speaking.",
      desc: "Vaelor translates the signal. Initialize your adaptive biological calibration.",
      visual: (isActive: boolean) => <CNSVisual isActive={isActive} />
    },
    {
      title: "Nutrition Intelligence",
      desc: "Dynamic energy matching, live macronutrient targets, and intelligent nutrition diagnostics.",
      visual: (isActive: boolean) => <NutritionVisual isActive={isActive} />
    },
    {
      title: "Recovery Intelligence",
      desc: "Auto-regulating training intensity based on sleep quality, neural readiness, and fatigue parameters.",
      visual: (isActive: boolean) => <RecoveryVisual isActive={isActive} />
    },
    {
      title: "Physique Intelligence",
      desc: "Precise skeletal proportion maps, calculating lean mass indices, and physiological boundary tracking.",
      visual: (isActive: boolean) => <PhysiqueVisual isActive={isActive} />
    },
    {
      title: "Initialize System",
      desc: "All core engines calibrated. Ready to synthesize your customized biological profile.",
      visual: (isActive: boolean) => <AdaptiveVisual isActive={isActive} />
    }
  ];

  const handleNext = () => {
    if (activeSlide < slidesData.length - 1) {
      setActiveSlide(prev => prev + 1);
    } else {
      onComplete();
    }
  };

  return (
    <div className="fixed inset-0 bg-[#030305] text-white flex flex-col justify-between px-6 py-8 font-sans overflow-hidden select-none select-none">
      
      {/* Background Ambience */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.01)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.01)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)]" />
        <div className="absolute top-[10%] left-1/4 w-[50vw] h-[50vw] bg-zinc-500/[0.01] rounded-full blur-[100px]" />
      </div>

      {/* Top Header Section */}
      <div className="w-full flex flex-col items-center space-y-4 z-10 shrink-0">
        {/* Branding header */}
        <div className="w-full flex justify-between items-center">
          <span className="text-[8px] font-mono tracking-[0.3em] uppercase text-zinc-500">
            Vaelor // Bio-Engine
          </span>
          <span className="text-[8px] font-mono tracking-[0.2em] uppercase text-zinc-400">
            Slide {activeSlide + 1} of 5
          </span>
        </div>
        
        {/* Top Progress bar */}
        <div className="w-full h-[1px] bg-white/10 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: "20%" }}
            animate={{ width: `${((activeSlide + 1) / 5) * 100}%` }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="h-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.5)]"
          />
        </div>
      </div>

      {/* Slide Content with AnimatePresence */}
      <div className="flex-1 w-full flex items-center justify-center z-10 max-h-[60vh] sm:max-h-[55vh] py-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSlide}
            initial={{ opacity: 0, scale: 0.98, x: 15 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.98, x: -15 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="w-full flex flex-col items-center space-y-6 sm:space-y-8 text-center"
          >
            {/* Visual Hero Box with fixed size to prevent layout shifts */}
            <div className="h-44 sm:h-52 w-full flex items-center justify-center overflow-hidden">
              {slidesData[activeSlide].visual(true)}
            </div>

            {/* Texts */}
            <div className="space-y-2 max-w-sm px-4">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tighter text-white leading-tight">
                {slidesData[activeSlide].title}
              </h2>
              <p className="text-[11px] sm:text-xs font-light text-zinc-400 leading-relaxed tracking-wide">
                {slidesData[activeSlide].desc}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Action Footer */}
      <div className="w-full z-10 shrink-0 flex flex-col items-center space-y-4">
        {/* Navigation Dot Indicators */}
        <div className="flex justify-center gap-2 pb-1">
          {slidesData.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setActiveSlide(idx)}
              className={`w-1.5 h-1.5 rounded-full transition-all duration-350 ${
                activeSlide === idx ? "bg-white scale-125" : "bg-white/20"
              }`}
            />
          ))}
        </div>

        {/* Next Button */}
        <button
          onClick={handleNext}
          className="w-full bg-white hover:bg-zinc-200 text-black border border-white py-4 px-6 rounded-2xl font-sans font-bold text-xs tracking-widest uppercase flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-[0_0_24px_rgba(255,255,255,0.15)] focus:outline-none focus:ring-4 focus:ring-white/10"
        >
          <span>{activeSlide === slidesData.length - 1 ? "Initialize Assessment" : "Next"}</span>
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Small Safety disclaimer */}
        <div className="flex justify-center gap-1.5 items-center text-[9px] font-mono text-zinc-650 tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Neural Engine Calibration Online</span>
        </div>
      </div>
      
    </div>
  );
}
