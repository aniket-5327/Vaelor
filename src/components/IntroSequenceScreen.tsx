import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Activity, Moon, Zap, Cpu, Network, ShieldCheck, Lock, ActivitySquare, Check, ChevronRight } from "lucide-react";

interface IntroSequenceScreenProps {
  onComplete: () => void;
  onSkip?: () => void;
}

// -------------------------------------------------------------
// Component Visuals
// -------------------------------------------------------------

// Slide 1: CNS Signal Visual (Cyan & Purple Accents)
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
    <div className="relative w-44 h-44 flex items-center justify-center bg-zinc-950/40 border border-white/5 backdrop-blur-md rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] p-6 overflow-hidden">
      {/* Decorative Gradient Glows for Layering/Depth */}
      <div className="absolute -top-12 -left-12 w-28 h-28 rounded-full bg-cyan-500/10 blur-xl pointer-events-none" />
      <div className="absolute -bottom-12 -right-12 w-28 h-28 rounded-full bg-purple-500/10 blur-xl pointer-events-none" />

      {/* Outer Pulse Rings */}
      <div className="absolute inset-4 rounded-full border border-white/5 bg-white/[0.01]" />
      <motion.div
        animate={{ scale: [1, 1.08, 1], opacity: [0.1, 0.25, 0.1] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className="absolute inset-6 rounded-full border border-cyan-500/20"
      />
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
        className="absolute inset-2 rounded-full border-t border-purple-500/40 border-r border-transparent"
      />
      
      {/* Target Crosshairs */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
        <div className="w-full h-[1px] bg-white/30 absolute" />
        <div className="h-full w-[1px] bg-white/30 absolute" />
      </div>

      <div className="flex flex-col items-center justify-center space-y-1.5 z-10">
        <div className="p-2.5 rounded-full bg-cyan-950/50 border border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
          <Network className="w-6 h-6 text-cyan-400 animate-pulse" />
        </div>
        <span className="text-[10px] font-mono tracking-[0.2em] text-cyan-400 uppercase font-semibold">CNS Target Lock</span>
        <span className="text-xl font-mono text-white tracking-tight font-extrabold shadow-sm">{percent}%</span>
      </div>
    </div>
  );
};

// Slide 2: Nutrition Intelligence Visual (Amber & Orange Accents)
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
    <div className="w-full max-w-[310px] flex flex-col space-y-4 border border-white/15 bg-zinc-950/65 backdrop-blur-md p-5 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] relative overflow-hidden">
      {/* Amber Radial Glow */}
      <div className="absolute -top-16 -right-16 w-32 h-32 rounded-full bg-amber-500/10 blur-xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-32 h-32 rounded-full bg-orange-500/5 blur-xl pointer-events-none" />
      
      {/* Header Info */}
      <div className="flex justify-between items-center pr-2 border-b border-white/5 pb-2">
        <div className="flex items-center space-x-2">
          <Zap className="w-3.5 h-3.5 text-amber-500" />
          <span className="text-[10px] font-mono tracking-widest text-zinc-400 uppercase font-semibold">Energy Sync</span>
        </div>
        <span className="text-[10px] font-mono text-orange-500 font-bold uppercase tracking-wider">Metabolic Active</span>
      </div>

      {/* Target Readout & Mini Food Log */}
      <div className="flex justify-between items-center bg-black/40 border border-white/5 p-2.5 rounded-xl">
        <div className="flex flex-col text-left">
          <span className="text-[8px] uppercase tracking-wider text-zinc-500 font-sans">Food item logged</span>
          <span className="text-[10px] font-bold text-white tracking-wide">Grilled Beef & Jasmine Rice</span>
        </div>
        <div className="text-right">
          <span className="text-sm font-bold text-amber-400 font-mono tracking-tight">+{calories} kcal</span>
        </div>
      </div>
      
      {/* Macros progress charts */}
      <div className="space-y-2.5">
        {[
          { label: "Protein Target", current: 185, target: 185, unit: "g", width: "w-full", color: "from-amber-400 to-amber-600", shadow: "shadow-[0_0_8px_rgba(245,158,11,0.4)]" },
          { label: "Carbs Target", current: 240, target: 240, unit: "g", width: "w-[85%]", color: "from-orange-400 to-orange-600", shadow: "shadow-[0_0_8px_rgba(234,88,12,0.3)]" },
          { label: "Fats Target", current: 75, target: 75, unit: "g", width: "w-[65%]", color: "from-yellow-500 to-amber-600", shadow: "shadow-[0_0_8px_rgba(234,179,8,0.2)]" }
        ].map((macro) => (
          <div key={macro.label} className="space-y-1">
            <div className="flex justify-between text-[9px] uppercase tracking-wider text-zinc-400 font-sans">
              <span>{macro.label}</span>
              <span className="font-mono text-white font-medium">{isActive ? macro.current : 0}{macro.unit}</span>
            </div>
            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: isActive ? "100%" : 0 }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                className={`h-full bg-gradient-to-r ${macro.color} ${macro.width} ${macro.shadow}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Slide 3: Recovery Engine Visual (Emerald & Cyan Accents)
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
    <div className="w-full max-w-[310px] flex flex-col space-y-4 border border-white/15 bg-zinc-950/65 backdrop-blur-md p-5 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] relative overflow-hidden">
      {/* Emerald Glow */}
      <div className="absolute -top-16 -right-16 w-32 h-32 rounded-full bg-emerald-500/10 blur-xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-32 h-32 rounded-full bg-cyan-500/5 blur-xl pointer-events-none" />
      
      {/* Header Info */}
      <div className="flex items-center justify-between pb-2 border-b border-white/5">
        <div className="flex items-center space-x-2">
          <Moon className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[10px] font-mono tracking-widest text-zinc-400 uppercase font-semibold">Physiological Stress</span>
        </div>
        <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider">Ready for Load</span>
      </div>
      
      {/* Gauges Metric Grid */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Readiness Index", val: readiness, suffix: "%", color: "from-emerald-400 to-emerald-600", shadow: "shadow-[0_0_8px_rgba(16,185,129,0.3)]" },
          { label: "Sleep Quality", val: sleep, suffix: "%", color: "from-cyan-400 to-cyan-600", shadow: "shadow-[0_0_8px_rgba(6,182,212,0.3)]" },
          { label: "Recovery Score", val: recovery, suffix: "%", color: "from-emerald-500 to-cyan-500", shadow: "shadow-[0_0_8px_rgba(16,185,129,0.2)]" },
          { label: "Neural Stress Load", val: 34, suffix: "%", color: "from-teal-400 to-teal-600", shadow: "shadow-[0_0_8px_rgba(20,184,166,0.1)]" }
        ].map((metric) => (
          <div key={metric.label} className="bg-black/45 border border-white/5 p-3 rounded-xl flex flex-col space-y-1.5 relative overflow-hidden">
            <span className="text-[8px] uppercase tracking-wider text-zinc-500 font-sans">{metric.label}</span>
            <span className="text-xl font-mono text-white tracking-tight font-extrabold">{metric.val}{metric.suffix}</span>
            
            <div className="h-1 bg-white/5 w-full rounded-full overflow-hidden mt-0.5">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: isActive ? `${metric.val}%` : 0 }}
                transition={{ duration: 1.3, ease: "easeOut" }}
                className={`h-full bg-gradient-to-r ${metric.color} ${metric.shadow}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Slide 4: Physique Intelligence Visual (Amber & Purple Accents)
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
    <div className="w-full max-w-[310px] flex flex-col space-y-4 border border-white/15 bg-zinc-950/65 backdrop-blur-md p-5 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] relative overflow-hidden">
      {/* Purple Glow */}
      <div className="absolute -top-16 -right-16 w-32 h-32 rounded-full bg-purple-500/10 blur-xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-32 h-32 rounded-full bg-amber-500/5 blur-xl pointer-events-none" />
      
      {/* Header Info */}
      <div className="flex items-center justify-between pb-2 border-b border-white/5">
        <div className="flex items-center space-x-2">
          <Activity className="w-3.5 h-3.5 text-purple-400" />
          <span className="text-[10px] font-mono tracking-widest text-zinc-400 uppercase font-semibold">Anatomical Baseline</span>
        </div>
        <span className="text-[10px] font-mono text-purple-400 font-bold uppercase tracking-wider">Calibration Sync</span>
      </div>
      
      {/* Metrics Row Layout */}
      <div className="space-y-3">
        {[
          { label: "Body Fat Percentage", val: bf, max: 40, suffix: "%", color: "from-amber-400 to-amber-600", shadow: "shadow-[0_0_8px_rgba(245,158,11,0.3)]" },
          { label: "Lean Muscle Mass", val: leanMass, max: 100, suffix: " kg", color: "from-purple-400 to-purple-600", shadow: "shadow-[0_0_8px_rgba(168,85,247,0.3)]" },
          { label: "Fat-Free Mass Index (FFMI)", val: ffmi, max: 30, suffix: "", color: "from-purple-500 to-amber-500", shadow: "shadow-[0_0_8px_rgba(168,85,247,0.2)]" },
          { label: "Body Mass Index (BMI)", val: 23.5, max: 35, suffix: "", color: "from-zinc-400 to-zinc-600", shadow: "shadow-[0_0_8px_rgba(160,160,160,0.1)]" }
        ].map((metric) => (
          <div key={metric.label} className="space-y-1.5">
            <div className="flex justify-between items-baseline text-[9px] uppercase tracking-wider text-zinc-400 font-sans">
              <span>{metric.label}</span>
              <span className="font-mono text-white font-extrabold">{metric.val}{metric.suffix}</span>
            </div>
            
            <div className="h-1.5 bg-white/5 w-full rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: isActive ? `${(metric.val / metric.max) * 100}%` : 0 }}
                transition={{ duration: 1.4, ease: "easeOut" }}
                className={`h-full bg-gradient-to-r ${metric.color} ${metric.shadow}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Slide 5: Adaptive Intelligence Checklist Visual (Telemetry Activation Sequence)
const AdaptiveVisual = ({ isActive }: { isActive: boolean }) => {
  const items = [
    { name: "Recovery Engine", desc: "Sleep, stress and HRV tracking", status: "ONLINE", color: "text-emerald-400 border-emerald-500/30" },
    { name: "Nutrition Intelligence", desc: "Dynamic energy matching & calorie sync", status: "ONLINE", color: "text-amber-400 border-amber-500/30" },
    { name: "Physique Intelligence", desc: "Anatomical mapping & skeletals complete", status: "ONLINE", color: "text-purple-400 border-purple-500/30" },
    { name: "Adaptive Planning", desc: "Dynamic training load adaptation active", status: "ACTIVE", color: "text-cyan-400 border-cyan-500/30" }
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
    <div className="w-full max-w-[310px] flex flex-col space-y-3.5 border border-white/15 bg-zinc-950/65 backdrop-blur-md p-5 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] text-left relative overflow-hidden">
      <div className="absolute -top-16 -right-16 w-32 h-32 rounded-full bg-cyan-500/10 blur-xl pointer-events-none" />
      
      <div className="pb-2 border-b border-white/5 text-center">
        <span className="text-[10px] font-mono tracking-widest text-zinc-500 uppercase font-semibold">Engine Activation Telemetry</span>
      </div>
      
      <div className="space-y-2.5">
        {items.map((item, i) => {
          const isItemActive = activeItems.includes(i);
          return (
            <div 
              key={item.name} 
              className={`flex items-center justify-between p-2.5 rounded-xl border transition-all duration-350 ${
                isItemActive 
                  ? "bg-black/40 border-white/10 text-white" 
                  : "bg-black/10 border-white/5 text-zinc-650 opacity-40"
              }`}
            >
              <div className="flex items-center space-x-3">
                <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all duration-300 ${
                  isItemActive ? "border-white bg-white/15 text-white" : "border-white/10 text-transparent"
                }`}>
                  <Check className="w-2.5 h-2.5 shrink-0" />
                </div>
                <div className="flex flex-col">
                  <span className={`text-[10px] font-bold tracking-wide transition-colors ${isItemActive ? "text-white" : "text-zinc-500"}`}>
                    {item.name}
                  </span>
                  <span className="text-[8px] text-zinc-500 font-sans tracking-tight">
                    {item.desc}
                  </span>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <span className={`text-[9px] font-mono font-extrabold uppercase tracking-widest ${isItemActive ? item.color : "text-zinc-700"}`}>
                  {item.status}
                </span>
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
    <div className="fixed inset-0 bg-[#030305] text-white flex flex-col justify-between px-6 py-8 font-sans overflow-hidden select-none">
      
      {/* Background Glows for Apple Fitness / Whoop Aesthetics */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.01)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.01)_1px,transparent_1px)] bg-[size:32px_32px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_80%)] opacity-20" />
        
        {/* Soft Colored ambient glow bubbles mapping active slide themes */}
        <AnimatePresence mode="wait">
          {activeSlide === 0 && (
            <motion.div
              key="glow-0"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.12 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="absolute top-1/4 left-1/4 w-[75vw] h-[75vw] bg-cyan-500 rounded-full blur-[140px]"
            />
          )}
          {activeSlide === 1 && (
            <motion.div
              key="glow-1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.12 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="absolute top-1/4 left-1/4 w-[75vw] h-[75vw] bg-amber-500 rounded-full blur-[140px]"
            />
          )}
          {activeSlide === 2 && (
            <motion.div
              key="glow-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.12 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="absolute top-1/4 left-1/4 w-[75vw] h-[75vw] bg-emerald-500 rounded-full blur-[140px]"
            />
          )}
          {activeSlide === 3 && (
            <motion.div
              key="glow-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.12 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="absolute top-1/4 left-1/4 w-[75vw] h-[75vw] bg-purple-500 rounded-full blur-[140px]"
            />
          )}
          {activeSlide === 4 && (
            <motion.div
              key="glow-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.12 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="absolute top-1/4 left-1/4 w-[75vw] h-[75vw] bg-cyan-500 rounded-full blur-[140px]"
            />
          )}
        </AnimatePresence>
      </div>

      {/* Top Header Section */}
      <div className="w-full flex flex-col items-center space-y-4 z-10 shrink-0">
        <div className="w-full flex justify-between items-center px-1">
          <span className="text-[10px] font-sans tracking-[0.3em] uppercase text-zinc-400 font-bold">
            Vaelor Engine
          </span>
          <span className="text-[9px] font-mono tracking-[0.2em] uppercase text-zinc-400">
            System Calibrating // Slide {activeSlide + 1} of 5
          </span>
        </div>
        
        {/* Top Progress bar with soft glow */}
        <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: "20%" }}
            animate={{ width: `${((activeSlide + 1) / 5) * 100}%` }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="h-full bg-gradient-to-r from-amber-500 to-orange-500 shadow-[0_0_12px_rgba(245,158,11,0.6)]"
          />
        </div>
      </div>

      {/* Slide Content with AnimatePresence */}
      <div className="flex-1 w-full flex items-center justify-center z-10 max-h-[64vh] sm:max-h-[58vh] py-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSlide}
            initial={{ opacity: 0, scale: 0.97, x: 15 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.97, x: -15 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="w-full flex flex-col items-center space-y-5 sm:space-y-7 text-center"
          >
            {/* Visual Hero Box - Proper height constraint to prevent mobile overflows */}
            <div className="h-[210px] sm:h-[235px] w-full flex items-center justify-center overflow-hidden">
              {slidesData[activeSlide].visual(true)}
            </div>

            {/* Typography Redesign (Bold Fitness-tech headings, clearer margins) */}
            <div className="space-y-2.5 max-w-sm px-4">
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tighter text-white leading-none">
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
        {/* Navigation Dot Indicators */}
        <div className="flex justify-center gap-2.5 pb-0.5">
          {slidesData.map((_, idx) => (
            <button
              key={idx}
              onClick={() => setActiveSlide(idx)}
              className={`w-2 h-2 rounded-full transition-all duration-350 ${
                activeSlide === idx ? "bg-amber-500 scale-125 shadow-[0_0_8px_rgba(245,158,11,0.6)]" : "bg-white/20"
              }`}
            />
          ))}
        </div>

        {/* Compact Next Button - Amber Gradient Pill Button */}
        <button
          onClick={handleNext}
          className="w-[50%] sm:w-[45%] bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-black font-extrabold py-3.5 px-6 rounded-full font-sans text-[11px] tracking-widest uppercase flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(245,158,11,0.4)] focus:outline-none focus:ring-4 focus:ring-amber-500/20"
        >
          <span>{activeSlide === slidesData.length - 1 ? "Initialize" : "Next"}</span>
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Small Safety disclaimer */}
        <div className="flex justify-center gap-1.5 items-center text-[9px] font-mono text-zinc-550 tracking-wider">
          <ShieldCheck className="w-3.5 h-3.5 text-zinc-500" />
          <span>Biomechanical Interface Active</span>
        </div>
      </div>
      
    </div>
  );
}
