import React, { useEffect, useState, useRef } from "react";
import { motion } from "motion/react";
import { Network, Moon, Activity, Cpu, Check, ChevronRight } from "lucide-react";

interface IntroSequenceScreenProps {
  onComplete: () => void;
  onSkip?: () => void;
}

// -------------------------------------------------------------
// Component Visuals
// -------------------------------------------------------------

// Slide 1: CNS Signal Visual (Larger, minimal transparent circle)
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
    <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center bg-transparent">
      {/* Outer Rotating Sweep Circle */}
      <div className="absolute inset-0 rounded-full border border-white/5" />
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
        className="absolute inset-0 rounded-full border border-transparent border-t-white/20 border-r-white/5"
      />
      
      {/* Inner Rotating Sweep (Opposite Direction) */}
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
        className="absolute inset-4 rounded-full border border-transparent border-b-white/15 border-l-white/5"
      />
      
      {/* Target Dot Indicator */}
      <motion.div
        animate={{ scale: [1, 1.2, 1], opacity: [0.4, 0.8, 0.4] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-10 left-10 w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_12px_rgba(245,158,11,0.6)]"
      />

      <div className="flex flex-col items-center justify-center space-y-2.5 z-10">
        <Network className="w-8 h-8 text-zinc-400" />
        <span className="text-[10px] font-mono tracking-[0.25em] text-zinc-500 uppercase">CNS Link</span>
        <span className="text-4xl sm:text-5xl font-mono text-white font-extrabold tracking-tight">
          {percent}<span className="text-amber-500 text-xl sm:text-2xl ml-0.5">%</span>
        </span>
      </div>
    </div>
  );
};

// Slide 2: Calorie & Macro helper components
const Counter = ({ target, isActive, duration = 1000 }: { target: number; isActive: boolean; duration?: number }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setCount(0);
      return;
    }
    let startTime: number | null = null;
    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      setCount(Math.floor(progress * target));
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }, [isActive, target, duration]);

  return <span>{count}</span>;
};

const MacroBar = ({ label, targetVal, unit, targetPercent, colorClass, shadowClass, isActive }: {
  label: string;
  targetVal: number;
  unit: string;
  targetPercent: string;
  colorClass: string;
  shadowClass: string;
  isActive: boolean;
}) => {
  return (
    <div className="space-y-1.5 w-full">
      <div className="flex justify-between text-xs font-sans font-medium text-white">
        <span>{label}</span>
        <span>
          <Counter target={targetVal} isActive={isActive} />
          <span className="text-[10px] text-zinc-400 ml-0.5">{unit}</span>
        </span>
      </div>
      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={isActive ? { width: targetPercent } : { width: 0 }}
          transition={{ duration: 1.0, ease: "easeOut" }}
          className={`h-full ${colorClass} ${shadowClass}`}
        />
      </div>
    </div>
  );
};

const NutritionTitle = ({ isActive }: { isActive: boolean }) => {
  return (
    <div className="flex flex-col items-start text-left select-none">
      <motion.h2
        initial={{ opacity: 0, y: 15 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="text-4xl sm:text-5xl font-black tracking-tight text-white leading-none"
      >
        Nutritional
      </motion.h2>
      <motion.h2
        initial={{ opacity: 0, y: 15, color: "#ffffff" }}
        animate={isActive ? { 
          opacity: 1, 
          y: 0,
          color: ["#ffffff", "#ffffff", "#f59e0b"]
        } : { 
          opacity: 0, 
          y: 15,
          color: "#ffffff"
        }}
        transition={{ 
          opacity: { duration: 0.5, delay: 0.25, ease: "easeOut" },
          y: { duration: 0.5, delay: 0.25, ease: "easeOut" },
          color: { duration: 1.0, delay: 0.75, ease: "easeInOut" }
        }}
        className="text-4xl sm:text-5xl font-black tracking-tight leading-none mt-1"
      >
        Intelligence
      </motion.h2>
    </div>
  );
};

const NutritionDesc = ({ isActive }: { isActive: boolean }) => {
  const lines = [
    "Dynamic energy matching",
    "Live macronutrient targets",
    "Intelligent database calibration mapped in real time"
  ];

  return (
    <div className="space-y-2 text-left w-full">
      {lines.map((line, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, y: 10 }}
          animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
          transition={{ duration: 0.6, delay: 1.2 + i * 0.2, ease: "easeOut" }}
          className="text-xs sm:text-sm font-light text-zinc-400 tracking-wide flex items-center space-x-2"
        >
          <span className="w-1 h-1 bg-zinc-600 rounded-full shrink-0" />
          <span>{line}</span>
        </motion.div>
      ))}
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
    <div className="w-full max-w-[290px] flex flex-col space-y-4 border border-white/10 bg-black p-5 rounded-2xl text-left font-sans">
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
// Layout Helpers
// -------------------------------------------------------------

const ScrollDownIndicator = () => {
  return (
    <div className="flex flex-col items-center space-y-[-4px] opacity-70">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0.1, y: -4 }}
          animate={{ 
            opacity: [0.1, 1, 0.1], 
            y: [-4, 4, -4] 
          }}
          transition={{ 
            duration: 1.8, 
            repeat: Infinity, 
            delay: i * 0.2,
            ease: "easeInOut" 
          }}
          className="text-white text-base font-bold select-none leading-none"
        >
          ↓
        </motion.span>
      ))}
    </div>
  );
};

const StandardSlide = ({ 
  index, 
  title, 
  desc, 
  visual, 
  activeSlide, 
  onNext, 
  isLast 
}: {
  index: number;
  title: string;
  desc: string;
  visual: (isActive: boolean) => React.ReactNode;
  activeSlide: number;
  onNext: () => void;
  isLast: boolean;
}) => {
  const isActive = activeSlide === index;

  return (
    <section className="h-dvh w-full shrink-0 snap-start flex flex-col justify-between items-center px-6 pt-24 pb-12 relative overflow-hidden bg-black">
      {/* Top spacing */}
      <div className="h-4" />

      {/* Visual Component */}
      <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
        {visual(isActive)}
      </div>

      {/* Headline & Description */}
      <div className="space-y-4 max-w-sm px-2 text-center mt-6">
        <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-white leading-none">
          {title}
        </h2>
        <p className="text-xs sm:text-sm font-light text-zinc-400 leading-relaxed tracking-wide">
          {desc}
        </p>
      </div>

      {/* Action button */}
      <div className="w-full shrink-0 flex flex-col items-center mt-8">
        <button
          onClick={onNext}
          className="w-[50%] sm:w-[40%] bg-black hover:bg-zinc-900 border border-white/20 hover:border-white/50 text-white font-bold py-3.5 px-6 rounded-full font-sans text-xs tracking-widest uppercase flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all focus:outline-none"
        >
          <span>{isLast ? "Initialize" : "Next"}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};

// -------------------------------------------------------------
// Main Component
// -------------------------------------------------------------

export default function IntroSequenceScreen({ onComplete }: IntroSequenceScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const handleScroll = () => {
    if (containerRef.current) {
      const { scrollTop, clientHeight } = containerRef.current;
      if (clientHeight > 0) {
        const index = Math.round(scrollTop / clientHeight);
        if (index !== activeSlide && index >= 0 && index < 5) {
          setActiveSlide(index);
        }
      }
    }
  };

  const scrollToSlide = (index: number) => {
    if (containerRef.current) {
      const clientHeight = containerRef.current.clientHeight;
      containerRef.current.scrollTo({
        top: index * clientHeight,
        behavior: "smooth"
      });
    }
  };

  const handleNext = (index: number) => {
    if (index < 4) {
      scrollToSlide(index + 1);
    } else {
      onComplete();
    }
  };

  // Keep scroll aligned on resize
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        const clientHeight = containerRef.current.clientHeight;
        containerRef.current.scrollTop = activeSlide * clientHeight;
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [activeSlide]);

  return (
    <div className="fixed inset-0 bg-[#000000] text-white flex flex-col justify-between font-sans overflow-hidden select-none z-50">
      
      {/* Clean Minimal Layout Backdrop Grid */}
      <div className="absolute inset-0 pointer-events-none z-0 opacity-10">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.01)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.01)_1px,transparent_1px)] bg-[size:40px_40px]" />
      </div>

      {/* Top Header Section */}
      <div className="fixed top-0 left-0 right-0 h-16 w-full flex justify-between items-center z-40 px-8 shrink-0 bg-gradient-to-b from-black to-transparent">
        <span className="text-[10px] font-sans tracking-[0.25em] uppercase text-zinc-500 font-medium">
          Vaelor Platform
        </span>
        <span className="text-[9px] font-mono tracking-[0.15em] uppercase text-zinc-500">
          Calibration Index // {activeSlide + 1} of 5
        </span>
      </div>

      {/* Scrollable Snap Container */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 w-full overflow-y-scroll snap-y snap-mandatory scroll-smooth no-scrollbar z-10 h-dvh"
        style={{ scrollbarWidth: "none" }}
      >
        {/* Slide 1: YOUR BODY IS SPEAKING */}
        <section className="h-dvh w-full shrink-0 snap-start flex flex-col justify-between items-center px-6 pt-24 pb-12 relative overflow-hidden bg-black">
          <div className="h-4" />

          <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
            <CNSVisual isActive={activeSlide === 0} />
          </div>

          <div className="space-y-4 max-w-sm px-2 text-center mt-6">
            <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-white leading-none">
              Your body is speaking.
            </h2>
            <p className="text-xs sm:text-sm font-light text-zinc-400 leading-relaxed tracking-wide">
              Vaelor translates biological signals. Initialize adaptive physiological calibration now.
            </p>
          </div>

          <div className="w-full shrink-0 flex flex-col items-center mt-8 h-16 justify-center">
            <ScrollDownIndicator />
          </div>
        </section>

        {/* Slide 2: NUTRITION INTELLIGENCE */}
        <section className="h-dvh w-full shrink-0 snap-start flex flex-col justify-between items-start px-8 pt-24 pb-12 relative overflow-hidden bg-black">
          {/* Header */}
          <div className="w-full flex flex-col items-start mt-4">
            <motion.h3
              initial={{ opacity: 0, x: -30 }}
              animate={activeSlide === 1 ? { opacity: 1, x: 0 } : { opacity: 0, x: -30 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="text-base sm:text-lg font-mono tracking-[0.2em] uppercase text-zinc-500 font-bold"
            >
              Target Daily
            </motion.h3>
            <motion.h4
              initial={{ opacity: 0, x: -30 }}
              animate={activeSlide === 1 ? { opacity: 1, x: 0 } : { opacity: 0, x: -30 }}
              transition={{ duration: 0.5, delay: 0.15, ease: "easeOut" }}
              className="text-4xl sm:text-5xl font-black tracking-tight text-white mt-1.5"
            >
              2450 Calories
            </motion.h4>
          </div>

          {/* Macro Bars */}
          <div className="w-full max-w-sm space-y-4 my-auto">
            <MacroBar
              label="Protein"
              targetVal={185}
              unit="g"
              targetPercent="100%"
              colorClass="bg-white"
              shadowClass="shadow-[0_0_8px_rgba(255,255,255,0.4)]"
              isActive={activeSlide === 1}
            />
            <MacroBar
              label="Carbs"
              targetVal={240}
              unit="g"
              targetPercent="85%"
              colorClass="bg-purple-500"
              shadowClass="shadow-[0_0_8px_rgba(168,85,247,0.5)]"
              isActive={activeSlide === 1}
            />
            <MacroBar
              label="Fat"
              targetVal={75}
              unit="g"
              targetPercent="65%"
              colorClass="bg-pink-500"
              shadowClass="shadow-[0_0_8px_rgba(236,72,153,0.5)]"
              isActive={activeSlide === 1}
            />
          </div>

          {/* Title & Description */}
          <div className="w-full space-y-4 mb-4">
            <NutritionTitle isActive={activeSlide === 1} />
            <NutritionDesc isActive={activeSlide === 1} />
          </div>

          {/* Navigation Page Flow */}
          <div className="w-full flex items-center justify-center shrink-0 h-16">
            <ScrollDownIndicator />
          </div>
        </section>

        {/* Slide 3: RECOVERY ENGINE */}
        <StandardSlide
          index={2}
          title="Recovery Engine"
          desc="Auto-regulating daily load and exercise density based on sleep tracking, stress, and nervous system readiness."
          visual={(isActive) => <RecoveryVisual isActive={isActive} />}
          activeSlide={activeSlide}
          onNext={() => handleNext(2)}
          isLast={false}
        />

        {/* Slide 4: PHYSIQUE INTELLIGENCE */}
        <StandardSlide
          index={3}
          title="Physique Intelligence"
          desc="Precision skeletal proportion tracking, lean mass scaling, and fat-free indexes resolved to your skeletal frame."
          visual={(isActive) => <PhysiqueVisual isActive={isActive} />}
          activeSlide={activeSlide}
          onNext={() => handleNext(3)}
          isLast={false}
        />

        {/* Slide 5: CALIBRATED. READY. */}
        <StandardSlide
          index={4}
          title="Calibrated. Ready."
          desc="All core engines online. Proceed to initialize your diagnostic assessment protocol."
          visual={(isActive) => <AdaptiveVisual isActive={isActive} />}
          activeSlide={activeSlide}
          onNext={() => handleNext(4)}
          isLast={true}
        />
      </div>
    </div>
  );
}
