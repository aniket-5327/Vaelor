import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Network, Zap, Moon, Activity, Cpu, Check, ChevronRight } from "lucide-react";

interface IntroSequenceScreenProps {
  onComplete: () => void;
  onSkip?: () => void;
}

// -------------------------------------------------------------
// Component Visuals
// -------------------------------------------------------------

// Slide 1: CNS Signal Visual (Minimal White & Gray with Amber Accent)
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
      const ease = 1 - Math.pow(1 - progress, 3);
      setPercent(Math.floor(ease * end));
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    requestAnimationFrame(animate);
  }, [isActive]);

  return (
    <div className="relative w-48 h-48 flex items-center justify-center bg-black border border-white/10 rounded-2xl p-6">
      {/* Outer Rotating Sweep Circle */}
      <div className="absolute inset-6 rounded-full border border-white/5" />
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
        className="absolute inset-4 rounded-full border-t border-white/20 border-r border-transparent"
      />
      
      {/* Target Dot Indicator */}
      <motion.div
        animate={{ scale: [1, 1.1, 1], opacity: [0.3, 0.7, 0.3] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-8 left-8 w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]"
      />

      <div className="flex flex-col items-center justify-center space-y-1.5 z-10">
        <Network className="w-6 h-6 text-zinc-400" />
        <span className="text-[9px] font-mono tracking-[0.25em] text-zinc-500 uppercase">CNS Link</span>
        <span className="text-3xl font-mono text-white font-extrabold tracking-tight">
          {percent}<span className="text-amber-500 text-lg">%</span>
        </span>
      </div>
    </div>
  );
};

// Slide 2: Nutrition Intelligence Visual (Minimal Table-Style Hero Card)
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
    <div className="w-full max-w-[290px] flex flex-col space-y-4 border border-white/10 bg-black p-5 rounded-2xl">
      <div className="flex justify-between items-baseline border-b border-white/5 pb-2.5">
        <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase">Target Daily</span>
        <span className="text-2xl font-light text-white tracking-tight font-sans">
          {calories} <span className="text-xs uppercase text-amber-500 font-mono">kcal</span>
        </span>
      </div>
      
      <div className="space-y-3 pt-0.5">
        {[
          { label: "Protein", current: 185, target: 185, unit: "g", width: "w-full" },
          { label: "Carbs", current: 240, target: 240, unit: "g", width: "w-[85%]" },
          { label: "Fats", current: 75, target: 75, unit: "g", width: "w-[65%]" }
        ].map((macro) => (
          <div key={macro.label} className="space-y-1">
            <div className="flex justify-between text-[9px] uppercase tracking-wider text-zinc-500 font-sans">
              <span>{macro.label}</span>
              <span className="font-mono text-zinc-300">{isActive ? macro.current : 0}{macro.unit}</span>
            </div>
            <div className="h-1 bg-white/5 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: isActive ? "100%" : 0 }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                className={`h-full bg-zinc-400 ${macro.width}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Slide 3: Recovery Engine Visual (Clean Minimal Gauges)
const RecoveryVisual = ({ isActive }: { isActive: boolean }) => {
  const [readiness, setReadiness] = useState(0);
  const [sleep, setSleep] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setReadiness(0);
      setSleep(0);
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
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    requestAnimationFrame(animate);
  }, [isActive]);

  return (
    <div className="w-full max-w-[290px] flex flex-col space-y-4 border border-white/10 bg-black p-5 rounded-2xl">
      <div className="flex items-center justify-between pb-2 border-b border-white/5">
        <div className="flex items-center space-x-2">
          <Moon className="w-3.5 h-3.5 text-zinc-400" />
          <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase">Sleep & Recovery</span>
        </div>
        <span className="text-[9px] font-mono text-amber-500 font-bold uppercase tracking-wider">Sync Completed</span>
      </div>
      
      <div className="grid grid-cols-2 gap-4 pt-1">
        {[
          { label: "Readiness Index", val: readiness, suffix: "%" },
          { label: "Sleep Score", val: sleep, suffix: "%" }
        ].map((metric) => (
          <div key={metric.label} className="bg-white/[0.02] border border-white/5 p-3.5 rounded-xl flex flex-col space-y-1">
            <span className="text-[8px] uppercase tracking-wider text-zinc-500 font-sans">{metric.label}</span>
            <span className="text-2xl font-mono text-white tracking-tight font-extrabold">{metric.val}{metric.suffix}</span>
            <div className="h-0.5 bg-white/5 w-full rounded-full overflow-hidden mt-1">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: isActive ? `${metric.val}%` : 0 }}
                transition={{ duration: 1.3, ease: "easeOut" }}
                className="h-full bg-zinc-300"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Slide 4: Physique Intelligence Visual (Sleek Clean Table)
const PhysiqueVisual = ({ isActive }: { isActive: boolean }) => {
  const [bf, setBf] = useState(0);
  const [ffmi, setFfmi] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setBf(0);
      setFfmi(0);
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
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };
    requestAnimationFrame(animate);
  }, [isActive]);

  return (
    <div className="w-full max-w-[290px] flex flex-col space-y-4 border border-white/10 bg-black p-5 rounded-2xl">
      <div className="flex items-center justify-between pb-2 border-b border-white/5">
        <div className="flex items-center space-x-2">
          <Activity className="w-3.5 h-3.5 text-zinc-400" />
          <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase">Anatomical Constants</span>
        </div>
        <span className="text-[9px] font-mono text-zinc-400 font-bold uppercase tracking-wider">Sync Active</span>
      </div>
      
      <div className="space-y-3.5 pt-1">
        {[
          { label: "Body Fat Percentage", val: bf, suffix: "%" },
          { label: "Fat-Free Mass Index (FFMI)", val: ffmi, suffix: "" },
          { label: "Lean Muscle Mass", val: 65.4, suffix: " kg" },
          { label: "Body Mass Index (BMI)", val: 23.5, suffix: "" }
        ].map((metric) => (
          <div key={metric.label} className="flex justify-between items-center pr-1">
            <span className="text-[9px] uppercase tracking-wider text-zinc-400 font-sans">{metric.label}</span>
            <span className="text-xs text-white font-mono font-bold">
              {metric.label.includes("Body Fat") || metric.label.includes("FFMI") ? (
                <>
                  {metric.val}
                  <span className="text-[9.5px] text-amber-500 ml-0.5">{metric.suffix}</span>
                </>
              ) : (
                `${metric.val}${metric.suffix}`
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Slide 5: System Activation Checklist Visual (Sequential Checklist)
const AdaptiveVisual = ({ isActive }: { isActive: boolean }) => {
  const items = [
    { name: "Recovery Engine", desc: "Sleep variability online" },
    { name: "Nutrition Intelligence", desc: "Metabolic mapping online" },
    { name: "Physique Intelligence", desc: "Skeletal baseline online" },
    { name: "Adaptive Planning", desc: "Training load matching active" }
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
    <div className="w-full max-w-[290px] flex flex-col space-y-4 border border-white/10 bg-black p-5 rounded-2xl text-left">
      <div className="pb-2.5 border-b border-white/5 text-center">
        <span className="text-[9px] font-mono tracking-widest text-zinc-500 uppercase font-semibold">Engine Activation Matrix</span>
      </div>
      
      <div className="space-y-2.5 pt-1">
        {items.map((item, i) => {
          const isItemActive = activeItems.includes(i);
          return (
            <div 
              key={item.name} 
              className={`flex items-center justify-between p-2 rounded-xl border transition-all duration-300 ${
                isItemActive 
                  ? "border-white/10 bg-white/[0.02] text-white" 
                  : "border-white/5 bg-transparent text-zinc-700"
              }`}
            >
              <div className="flex items-center space-x-3">
                <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center transition-all duration-300 ${
                  isItemActive ? "border-amber-500/80 bg-amber-500/10 text-amber-500" : "border-white/5 text-transparent"
                }`}>
                  <Check className="w-2.5 h-2.5 shrink-0" />
                </div>
                <div className="flex flex-col">
                  <span className={`text-[9.5px] font-bold tracking-wide transition-colors ${isItemActive ? "text-white" : "text-zinc-500"}`}>
                    {item.name}
                  </span>
                  <span className="text-[8px] text-zinc-500 font-sans tracking-tight">
                    {item.desc}
                  </span>
                </div>
              </div>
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
      desc: "Vaelor translates the biological signal. Initialize your adaptive physiological calibration now.",
      visual: (isActive: boolean) => <CNSVisual isActive={isActive} />
    },
    {
      title: "Nutrition Intelligence",
      desc: "Dynamic energy matching, live macronutrient targets, and intelligent database calibration mapped in real time.",
      visual: (isActive: boolean) => <NutritionVisual isActive={isActive} />
    },
    {
      title: "Recovery Engine",
      desc: "Auto-regulating daily load and exercise density based on sleep tracking, stress, and nervous system readiness.",
      visual: (isActive: boolean) => <RecoveryVisual isActive={isActive} />
    },
    {
      title: "Physique Intelligence",
      desc: "Precision skeletal proportion tracking, lean mass scaling, and fat-free indexes resolved to your skeletal frame.",
      visual: (isActive: boolean) => <PhysiqueVisual isActive={isActive} />
    },
    {
      title: "Calibrated. Ready.",
      desc: "All core engines online. Proceed to initialize your diagnostic assessment protocol.",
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
    <div className="fixed inset-0 bg-[#000000] text-white flex flex-col justify-between px-6 py-10 font-sans overflow-hidden select-none">
      
      {/* Clean Minimal Layout Backdrop Grid */}
      <div className="absolute inset-0 pointer-events-none z-0 opacity-10">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.01)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.01)_1px,transparent_1px)] bg-[size:40px_40px]" />
      </div>

      {/* Top Header Section */}
      <div className="w-full flex justify-between items-center z-10 shrink-0 px-2">
        <span className="text-[10px] font-sans tracking-[0.25em] uppercase text-zinc-500 font-medium">
          Vaelor Platform
        </span>
        <span className="text-[9px] font-mono tracking-[0.15em] uppercase text-zinc-500">
          Calibration Index // {activeSlide + 1} of 5
        </span>
      </div>

      {/* Slide Content with AnimatePresence */}
      <div className="flex-1 w-full flex items-center justify-center z-10 max-h-[70vh] py-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSlide}
            initial={{ opacity: 0, scale: 0.98, y: 5 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -5 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="w-full flex flex-col items-center space-y-8 text-center"
          >
            {/* Larger Visual Hero Box to confidently fill the layout */}
            <div className="h-[230px] sm:h-[250px] w-full flex items-center justify-center overflow-hidden">
              {slidesData[activeSlide].visual(true)}
            </div>

            {/* Large Bold Fitness-tech headlines & spacing */}
            <div className="space-y-4 max-w-sm px-2">
              <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-white leading-none">
                {slidesData[activeSlide].title}
              </h2>
              <p className="text-xs sm:text-sm font-light text-zinc-400 leading-relaxed tracking-wide">
                {slidesData[activeSlide].desc}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Action Footer */}
      <div className="w-full z-10 shrink-0 flex flex-col items-center space-y-4">
        {/* Next Button - Compact Black/White pill button */}
        <button
          onClick={handleNext}
          className="w-[50%] sm:w-[40%] bg-black hover:bg-zinc-900 border border-white/20 hover:border-white/50 text-white font-bold py-3.5 px-6 rounded-full font-sans text-xs tracking-widest uppercase flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all focus:outline-none"
        >
          <span>{activeSlide === slidesData.length - 1 ? "Initialize" : "Next"}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      
    </div>
  );
}
