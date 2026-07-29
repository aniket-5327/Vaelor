import React, { useEffect, useState, useRef } from "react";
import { motion } from "motion/react";
import { LayoutDashboard, Dumbbell, TrendingUp, Moon, ChevronRight } from "lucide-react";
import { FONT } from "../styles/typography";
import { COLOR, TEXT, BORDER, BACKGROUND, SURFACE, PALETTE } from "../styles/colors";
import { RADIUS } from "../styles/radii";
import { useTheme } from "../context/ThemeContext";

// Resolved --text-primary hex per theme (src/index.css), needed because Framer
// Motion's `color` keyframe animation interpolates through actual color values,
// not CSS var() strings. Keeps the "rest" state theme-aware instead of a
// hardcoded "#ffffff" that goes invisible (white-on-light) in light theme.
const TEXT_PRIMARY_HEX = { dark: "#FFFFFF", light: "#0E0E12" } as const;

interface IntroSequenceScreenProps {
  onComplete: () => void;
  onSkip?: () => void;
}

const PAGE_NAMES = ["Dashboard", "Nutrition", "Training", "Progress", "Recovery"] as const;

const hexToRgba = (hex: string, alpha: number) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

// Ambient background fill: soft accent-colored glow orbs + drifting particles,
// so each slide uses the full screen instead of just the centered card.
const SlideAmbience = ({ accent, isActive }: { accent: string; isActive: boolean }) => (
  <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none">
    <motion.div
      className="absolute -top-20 -right-24 w-80 h-80 rounded-full blur-3xl"
      style={{ background: hexToRgba(accent, 0.22) }}
      animate={isActive ? { scale: [1, 1.2, 1], opacity: [0.5, 0.85, 0.5] } : { scale: 1, opacity: 0.25 }}
      transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
    />
    <motion.div
      className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full blur-3xl"
      style={{ background: hexToRgba(accent, 0.16) }}
      animate={isActive ? { scale: [1, 1.25, 1], opacity: [0.4, 0.7, 0.4] } : { scale: 1, opacity: 0.18 }}
      transition={{ duration: 9, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
    />
    {[0, 1, 2, 3, 4].map((i) => (
      <motion.div
        key={i}
        className="absolute w-1 h-1 rounded-full"
        style={{ background: accent, top: `${18 + i * 15}%`, left: `${12 + (i * 21) % 76}%` }}
        animate={isActive ? { y: [0, -18, 0], opacity: [0.15, 0.6, 0.15] } : { opacity: 0.1 }}
        transition={{ duration: 4.5 + i * 0.6, repeat: Infinity, ease: "easeInOut", delay: i * 0.35 }}
      />
    ))}
  </div>
);

// -------------------------------------------------------------
// Shared animation helpers
// -------------------------------------------------------------

const Counter = ({ target, isActive, duration = 3000 }: { target: number; isActive: boolean; duration?: number }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setCount(0);
      return;
    }
    let startTime: number | null = null;
    let animationFrameId: number;

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(ease * target));
      if (progress < 1) {
        animationFrameId = requestAnimationFrame(step);
      }
    };
    animationFrameId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isActive, target, duration]);

  return <span>{count}</span>;
};

const MacroBar = ({ label, targetVal, unit, targetPercent, colorClass, shadowClass, isActive, duration = 3000 }: {
  label: string;
  targetVal: number;
  unit: string;
  targetPercent: string;
  colorClass: string;
  shadowClass: string;
  isActive: boolean;
  duration?: number;
}) => {
  return (
    <div className="space-y-1.5 w-full">
      <div className={`flex justify-between text-xs ${FONT.body} font-medium ${TEXT.primary}`}>
        <span>{label}</span>
        <span>
          <Counter target={targetVal} isActive={isActive} duration={duration} />
          <span className={`text-xs ${TEXT.tertiary} ml-0.5`}>{unit}</span>
        </span>
      </div>
      <div className={`h-1.5 bg-white/5 overflow-hidden ${RADIUS.full}`}>
        <motion.div
          initial={{ width: 0 }}
          animate={isActive ? { width: targetPercent } : { width: 0 }}
          transition={{ duration: duration / 1000, ease: "easeOut" }}
          className={`h-full ${colorClass} ${shadowClass}`}
        />
      </div>
    </div>
  );
};

// Reusable Left-Aligned Staggered Title System with White -> Accent transitions
const IntelligenceTitle = ({
  firstWord,
  secondWord,
  accentColor,
  isActive
}: {
  firstWord: string;
  secondWord: string;
  accentColor: string;
  isActive: boolean;
}) => {
  const { resolvedTheme } = useTheme();
  const restColor = TEXT_PRIMARY_HEX[resolvedTheme];

  return (
    <div className="flex flex-col items-start text-left select-none w-full">
      <motion.h2
        initial={{ opacity: 0, y: 15 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 15 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className={`text-5xl sm:text-6xl font-black tracking-tight ${TEXT.primary} leading-none font-heading uppercase`}
      >
        {firstWord}
      </motion.h2>
      <motion.h2
        initial={{ opacity: 0, y: 15, color: restColor }}
        animate={isActive ? {
          opacity: 1,
          y: 0,
          color: [restColor, restColor, accentColor]
        } : {
          opacity: 0,
          y: 15,
          color: restColor
        }}
        transition={{
          opacity: { duration: 0.5, delay: 0.25, ease: "easeOut" },
          y: { duration: 0.5, delay: 0.25, ease: "easeOut" },
          color: { duration: 1.0, delay: 0.75, ease: "easeInOut" }
        }}
        className="text-5xl sm:text-6xl font-black tracking-tight leading-none mt-1 font-heading uppercase"
      >
        {secondWord}
      </motion.h2>
    </div>
  );
};

const SlideDesc = ({ isActive, children }: { isActive: boolean; children: React.ReactNode }) => (
  <motion.p
    initial={{ opacity: 0, y: 10 }}
    animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
    transition={{ duration: 1.0, delay: 0.5, ease: "easeOut" }}
    className={`text-sm sm:text-base font-light ${TEXT.secondary} leading-relaxed tracking-wide text-left`}
  >
    {children}
  </motion.p>
);

const SlideBullets = ({ isActive, lines }: { isActive: boolean; lines: string[] }) => (
  <div className="space-y-2 text-left w-full">
    {lines.map((line, i) => (
      <motion.div
        key={i}
        initial={{ opacity: 0, y: 10 }}
        animate={isActive ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
        transition={{ duration: 0.6, delay: 1.2 + i * 0.2, ease: "easeOut" }}
        className={`text-sm sm:text-base font-light ${TEXT.secondary} tracking-wide flex items-center space-x-2`}
      >
        <span className="w-1.5 h-1.5 bg-zinc-700 rounded-full shrink-0" />
        <span>{line}</span>
      </motion.div>
    ))}
  </div>
);

// -------------------------------------------------------------
// Slide 1: Dashboard — body composition card
// -------------------------------------------------------------
const DashboardVisual = ({ isActive }: { isActive: boolean }) => {
  const [bf, setBf] = useState(0);
  const [ffmi, setFfmi] = useState(0);
  const [leanMass, setLeanMass] = useState(0);
  const [bmi, setBmi] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setBf(0);
      setFfmi(0);
      setLeanMass(0);
      setBmi(0);
      return;
    }
    const duration = 3000;
    let startTime: number | null = null;
    let animationFrameId: number;

    const animate = (time: number) => {
      if (!startTime) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setBf(Math.floor(ease * 15));
      setFfmi(Math.floor(ease * 22));
      setLeanMass(parseFloat((ease * 55.4).toFixed(1)));
      setBmi(parseFloat((ease * 23.5).toFixed(1)));
      if (progress < 1) {
        animationFrameId = requestAnimationFrame(animate);
      }
    };
    animationFrameId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrameId);
  }, [isActive]);

  return (
    <div className={`w-full max-w-[340px] sm:max-w-[380px] flex flex-col space-y-4 border ${BORDER.hairline} ${BACKGROUND.canvas} p-6 ${RADIUS.lg}`}>
      <div className={`flex items-center justify-between pb-2.5 border-b ${BORDER.hairline} w-full`}>
        <div className="flex items-center space-x-2">
          <LayoutDashboard className={`w-3.5 h-3.5 ${TEXT.disabled}`} />
          <span className={`text-xs ${FONT.body} font-medium tracking-[0.15em] uppercase ${TEXT.disabled}`}>
            Body Composition
          </span>
        </div>
        <span className={`text-xs ${FONT.body} font-extrabold tracking-[0.2em] uppercase ${COLOR.success.text}`}>
          Live
        </span>
      </div>

      <div className="space-y-3.5 pt-1">
        {[
          { label: "Body Fat %", val: bf, suffix: "%" },
          { label: "Fat-Free Mass Index", val: ffmi, suffix: "" },
          { label: "Lean Mass Index", val: leanMass, suffix: "" },
          { label: "Body Mass Index", val: bmi, suffix: "" }
        ].map((metric) => (
          <div key={metric.label} className="flex justify-between items-center pr-1 w-full text-left">
            <span className={`text-xs uppercase tracking-wider ${TEXT.tertiary} font-sans`}>{metric.label}</span>
            <span className={`text-xs ${TEXT.primary} ${FONT.body} font-bold`}>
              {metric.val}
              {metric.suffix && <span className={`text-xs ${COLOR.success.text} ml-0.5`}>{metric.suffix}</span>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// -------------------------------------------------------------
// Slide 3: Training — recommended session card
// -------------------------------------------------------------
const TrainingVisual = ({ isActive }: { isActive: boolean }) => {
  const exercises = [
    { name: "Bench Press", load: 82 },
    { name: "Back Squat", load: 110 },
    { name: "Barbell Row", load: 65 }
  ];

  return (
    <div className={`w-full max-w-[340px] sm:max-w-[380px] flex flex-col space-y-4 border ${BORDER.hairline} ${BACKGROUND.canvas} p-6 ${RADIUS.lg}`}>
      <div className={`flex items-center justify-between pb-2.5 border-b ${BORDER.hairline} w-full`}>
        <div className="flex items-center space-x-2">
          <Dumbbell className={`w-3.5 h-3.5 ${TEXT.disabled}`} />
          <span className={`text-xs ${FONT.body} font-medium tracking-[0.15em] uppercase ${TEXT.disabled}`}>
            Today&apos;s Session
          </span>
        </div>
        <span className={`text-xs ${FONT.body} font-extrabold tracking-[0.2em] uppercase ${COLOR.info.text}`}>
          Auto-Adjusted
        </span>
      </div>

      <div className="space-y-3 pt-1">
        {exercises.map((ex, i) => (
          <motion.div
            key={ex.name}
            initial={{ opacity: 0, x: -10 }}
            animate={isActive ? { opacity: 1, x: 0 } : { opacity: 0, x: -10 }}
            transition={{ duration: 0.5, delay: 0.3 + i * 0.2, ease: "easeOut" }}
            className="flex justify-between items-center pr-1 w-full text-left"
          >
            <span className={`text-xs ${TEXT.secondary} font-sans`}>{ex.name}</span>
            <span className={`text-xs ${TEXT.primary} ${FONT.body} font-bold`}>
              <Counter target={ex.load} isActive={isActive} duration={2000} />
              <span className={`text-xs ${COLOR.info.text} ml-0.5`}>kg</span>
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

// -------------------------------------------------------------
// Slide 4: Progress — weekly trend card
// -------------------------------------------------------------
const ProgressVisual = ({ isActive }: { isActive: boolean }) => {
  const days = [
    { label: "M", pct: 45 },
    { label: "T", pct: 60 },
    { label: "W", pct: 35 },
    { label: "T", pct: 80 },
    { label: "F", pct: 55 },
    { label: "S", pct: 90 },
    { label: "S", pct: 70 }
  ];

  return (
    <div className={`w-full max-w-[340px] sm:max-w-[380px] flex flex-col space-y-4 border ${BORDER.hairline} ${BACKGROUND.canvas} p-6 ${RADIUS.lg}`}>
      <div className={`flex items-center justify-between pb-2.5 border-b ${BORDER.hairline} w-full`}>
        <div className="flex items-center space-x-2">
          <TrendingUp className={`w-3.5 h-3.5 ${TEXT.disabled}`} />
          <span className={`text-xs ${FONT.body} font-medium tracking-[0.15em] uppercase ${TEXT.disabled}`}>
            Weekly Trend
          </span>
        </div>
        <span className={`text-xs ${FONT.body} font-extrabold tracking-[0.2em] uppercase ${COLOR.intelligence.text}`}>
          Logged
        </span>
      </div>

      <div className="flex items-end justify-between gap-1.5 h-20 pt-1">
        {days.map((day, i) => (
          <div key={i} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
            <div className="w-full h-full flex items-end bg-white/5 rounded-full overflow-hidden">
              <motion.div
                initial={{ height: 0 }}
                animate={isActive ? { height: `${day.pct}%` } : { height: 0 }}
                transition={{ duration: 1.6, delay: i * 0.08, ease: "easeOut" }}
                className={`w-full ${COLOR.intelligence.solid} rounded-full shadow-[0_0_8px_rgba(99,102,241,0.5)]`}
              />
            </div>
            <span className={`text-xs ${TEXT.disabled} font-sans`}>{day.label}</span>
          </div>
        ))}
      </div>

      <div className={`flex justify-between items-center pt-2 border-t ${BORDER.hairline} w-full`}>
        <span className={`text-xs uppercase tracking-wider ${TEXT.tertiary} font-sans`}>Logging Streak</span>
        <span className={`text-xs ${TEXT.primary} ${FONT.body} font-bold`}>
          <Counter target={14} isActive={isActive} duration={2000} />
          <span className={`text-xs ${COLOR.intelligence.text} ml-0.5`}>days</span>
        </span>
      </div>
    </div>
  );
};

// -------------------------------------------------------------
// Slide 5: Recovery — readiness gauges (Vaelor Plus)
// -------------------------------------------------------------
const RecoveryVisual = ({ isActive }: { isActive: boolean }) => {
  const [readiness, setReadiness] = useState(0);
  const [sleep, setSleep] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setReadiness(0);
      setSleep(0);
      return;
    }
    const duration = 3000;
    let startTime: number | null = null;
    let animationFrameId: number;

    const animate = (time: number) => {
      if (!startTime) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setReadiness(Math.floor(ease * 88));
      setSleep(Math.floor(ease * 92));
      if (progress < 1) {
        animationFrameId = requestAnimationFrame(animate);
      }
    };
    animationFrameId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrameId);
  }, [isActive]);

  return (
    <div className={`w-full max-w-[340px] sm:max-w-[380px] flex flex-col space-y-4 border ${BORDER.hairline} ${BACKGROUND.canvas} p-6 ${RADIUS.lg}`}>
      <div className={`flex items-center justify-between pb-2 border-b ${BORDER.hairline}`}>
        <div className="flex items-center space-x-2">
          <Moon className={`w-3.5 h-3.5 ${TEXT.disabled}`} />
          <span className={`text-xs ${FONT.body} tracking-widest ${TEXT.disabled} uppercase`}>Sleep & Recovery</span>
        </div>
        <span className={`text-xs ${FONT.body} ${COLOR.premium.tint} ${COLOR.premium.text} border ${COLOR.premium.border} px-2 py-0.5 font-bold uppercase tracking-wider ${RADIUS.full}`}>
          Vaelor Plus
        </span>
      </div>

      <div className="grid grid-cols-2 gap-4 pt-1">
        {[
          { label: "Readiness Index", val: readiness, suffix: "%" },
          { label: "Sleep Score", val: sleep, suffix: "%" }
        ].map((metric) => (
          <div key={metric.label} className={`${SURFACE.subtle} border ${BORDER.hairline} p-3.5 ${RADIUS.md} flex flex-col space-y-1 text-left`}>
            <span className={`text-xs uppercase tracking-wider ${TEXT.disabled} font-sans`}>{metric.label}</span>
            <span className={`text-2xl ${FONT.display} ${TEXT.primary} tracking-tight font-extrabold`}>{metric.val}{metric.suffix}</span>
            <div className="h-0.5 bg-white/5 w-full rounded-full overflow-hidden mt-1">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: isActive ? `${metric.val}%` : 0 }}
                transition={{ duration: 3.0, ease: "easeOut" }}
                className={`h-full ${COLOR.premium.solid}`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// -------------------------------------------------------------
// Layout helpers
// -------------------------------------------------------------

const SingleArrowIcon = () => (
  <svg
    width="20"
    height="64"
    viewBox="0 0 20 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`${TEXT.primary} drop-shadow-[0_0_10px_rgba(255,255,255,0.6)]`}
  >
    <path
      d="M10 2V62M10 62L4 56M10 62L16 56"
      stroke="currentColor"
      strokeWidth="1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const SingleArrowIndicator = ({ isVisible }: { isVisible: boolean }) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: isVisible ? 1 : 0 }}
      transition={{ duration: isVisible ? 0.4 : 0, ease: "easeInOut" }}
      className="flex items-center justify-center h-24 w-full select-none pointer-events-none"
    >
      <motion.div
        animate={isVisible ? { y: [-8, 8, -8] } : { y: 0 }}
        transition={{ duration: 2.0, repeat: Infinity, ease: "easeInOut" }}
      >
        <SingleArrowIcon />
      </motion.div>
    </motion.div>
  );
};

const StandardSlide = ({
  index,
  accent,
  title,
  desc,
  visual,
  activeSlide,
  onNext,
  isLast
}: {
  index: number;
  accent: string;
  title: React.ReactNode;
  desc: React.ReactNode;
  visual: (isActive: boolean) => React.ReactNode;
  activeSlide: number;
  onNext: () => void;
  isLast: boolean;
}) => {
  const isActive = activeSlide === index;

  return (
    <section className={`h-full w-full shrink-0 flex flex-col justify-between items-start text-left px-6 pt-20 pb-10 relative overflow-hidden ${BACKGROUND.canvas}`}>
      <SlideAmbience accent={accent} isActive={isActive} />

      <div className="flex-1 w-full flex items-center justify-center overflow-hidden">
        {visual(isActive)}
      </div>

      <div className="space-y-4 w-full mt-6 max-w-md px-2 text-left">
        {title}
        {desc}
      </div>

      <div className="w-full shrink-0 flex flex-col items-center mt-8 h-14 justify-center">
        {isLast && (
          <button
            onClick={onNext}
            className={`w-[50%] sm:w-[40%] ${BACKGROUND.canvas} hover:${SURFACE.hover} border ${BORDER.default} hover:${BORDER.strong} ${TEXT.primary} font-bold py-3.5 px-6 ${RADIUS.full} font-sans text-xs tracking-widest uppercase flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all focus:outline-none`}
          >
            <span>Get Started</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </section>
  );
};

// -------------------------------------------------------------
// Main Component
// -------------------------------------------------------------

export default function IntroSequenceScreen({ onComplete, onSkip }: IntroSequenceScreenProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isLocked, setIsLocked] = useState(true);
  const [showArrows, setShowArrows] = useState(false);

  const touchStartY = useRef(0);
  const touchStartX = useRef(0);
  const lastScrollTime = useRef(0);

  const touchMinDistance = 50;

  useEffect(() => {
    setIsLocked(true);
    setShowArrows(false);

    const lockTimer = setTimeout(() => {
      setIsLocked(false);
      setShowArrows(true);
    }, 2500);

    return () => clearTimeout(lockTimer);
  }, [activeSlide]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (isLocked) return;
    const touchEndY = e.changedTouches[0].clientY;
    const touchEndX = e.changedTouches[0].clientX;

    const diffY = touchStartY.current - touchEndY;
    const diffX = touchStartX.current - touchEndX;

    if (Math.abs(diffY) > Math.abs(diffX) && Math.abs(diffY) > touchMinDistance) {
      if (diffY > 0) {
        if (activeSlide < 4) {
          setIsLocked(true);
          setShowArrows(false);
          setActiveSlide(prev => prev + 1);
        } else {
          onComplete();
        }
      } else {
        if (activeSlide > 0) {
          setIsLocked(true);
          setShowArrows(false);
          setActiveSlide(prev => prev - 1);
        }
      }
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (isLocked) return;
    const now = Date.now();
    if (now - lastScrollTime.current < 1000) return;

    if (e.deltaY > 15) {
      if (activeSlide < 4) {
        lastScrollTime.current = now;
        setIsLocked(true);
        setShowArrows(false);
        setActiveSlide(prev => prev + 1);
      } else {
        onComplete();
      }
    } else if (e.deltaY < -15) {
      if (activeSlide > 0) {
        lastScrollTime.current = now;
        setIsLocked(true);
        setShowArrows(false);
        setActiveSlide(prev => prev - 1);
      }
    }
  };

  const handleNext = () => {
    onComplete();
  };

  const handleSkip = () => {
    (onSkip ?? onComplete)();
  };

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onWheel={handleWheel}
      className={`fixed inset-0 ${BACKGROUND.canvas} ${TEXT.primary} font-sans overflow-hidden select-none z-50 w-full h-full`}
    >

      {/* Clean Minimal Layout Backdrop Grid */}
      <div className="absolute inset-0 pointer-events-none z-0 opacity-10">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.01)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.01)_1px,transparent_1px)] bg-[size:40px_40px]" />
      </div>

      {/* Top Header Section */}
      <div className="fixed top-0 left-0 right-0 h-16 w-full flex justify-between items-center z-40 px-8 shrink-0 bg-gradient-to-b from-black to-transparent">
        <button
          onClick={handleSkip}
          className={`text-xs font-sans tracking-[0.2em] uppercase ${TEXT.disabled} hover:${TEXT.secondary} font-medium transition-colors focus:outline-none`}
        >
          Skip
        </button>
        <span className={`text-xs ${FONT.body} tracking-[0.15em] uppercase ${TEXT.disabled}`}>
          {PAGE_NAMES[activeSlide]} · {activeSlide + 1} of 5
        </span>
      </div>

      {/* Fixed Bottom Single Arrow Overlay */}
      <div className="fixed bottom-6 left-0 right-0 z-40 pointer-events-none w-full flex justify-center">
        <SingleArrowIndicator isVisible={showArrows && activeSlide < 4} />
      </div>

      {/* Translating Wrapper */}
      <div className="relative w-full h-full overflow-hidden">
        <motion.div
          animate={{ y: `-${activeSlide * 100}%` }}
          transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
          className="w-full h-full flex flex-col"
        >
          {/* Slide 1: DASHBOARD */}
          <StandardSlide
            index={0}
            accent={PALETTE.emerald.base}
            title={<IntelligenceTitle firstWord="Your" secondWord="Dashboard" accentColor={PALETTE.emerald.base} isActive={activeSlide === 0} />}
            desc={<SlideDesc isActive={activeSlide === 0}>See your full physique breakdown the moment you finish setup: body fat, lean mass, and BMI, all in one place.</SlideDesc>}
            visual={(isActive) => <DashboardVisual isActive={isActive} />}
            activeSlide={activeSlide}
            onNext={handleNext}
            isLast={false}
          />

          {/* Slide 2: NUTRITION */}
          <section className={`h-full w-full shrink-0 flex flex-col justify-between items-start px-8 pt-20 pb-10 relative overflow-hidden ${BACKGROUND.canvas}`}>
            <SlideAmbience accent={PALETTE.amber.base} isActive={activeSlide === 1} />

            <div className="w-full flex items-baseline gap-2.5 mt-4">
              <motion.span
                initial={{ opacity: 0, x: -30 }}
                animate={activeSlide === 1 ? { opacity: 1, x: 0 } : { opacity: 0, x: -30 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className={`text-xs sm:text-sm ${FONT.body} tracking-[0.2em] uppercase ${TEXT.disabled} font-bold`}
              >
                Target Daily
              </motion.span>
              <motion.span
                initial={{ opacity: 0, x: -30 }}
                animate={activeSlide === 1 ? { opacity: 1, x: 0 } : { opacity: 0, x: -30 }}
                transition={{ duration: 0.5, delay: 0.15, ease: "easeOut" }}
                className={`text-xl sm:text-2xl font-black tracking-tight ${TEXT.primary}`}
              >
                2450 Calories
              </motion.span>
            </div>

            <div className="w-full max-w-md space-y-4 my-auto">
              <MacroBar
                label="Protein"
                targetVal={185}
                unit="g"
                targetPercent="100%"
                colorClass="bg-white"
                shadowClass="shadow-[0_0_8px_rgba(255,255,255,0.4)]"
                isActive={activeSlide === 1}
                duration={3000}
              />
              <MacroBar
                label="Carbs"
                targetVal={240}
                unit="g"
                targetPercent="85%"
                colorClass={COLOR.intelligence.solid}
                shadowClass="shadow-[0_0_8px_rgba(99,102,241,0.5)]"
                isActive={activeSlide === 1}
                duration={3000}
              />
              <MacroBar
                label="Fat"
                targetVal={75}
                unit="g"
                targetPercent="65%"
                colorClass={COLOR.warning.solid}
                shadowClass="shadow-[0_0_8px_rgba(245,158,11,0.5)]"
                isActive={activeSlide === 1}
                duration={3000}
              />
            </div>

            <div className="w-full space-y-4 mb-4">
              <IntelligenceTitle
                firstWord="Hit Your"
                secondWord="Numbers"
                accentColor={PALETTE.amber.base}
                isActive={activeSlide === 1}
              />
              <SlideBullets
                isActive={activeSlide === 1}
                lines={[
                  "Calorie and macro targets built for your goal",
                  "Log meals in seconds",
                  "Bars update live as you log"
                ]}
              />
            </div>

            <div className="w-full shrink-0 h-14" />
          </section>

          {/* Slide 3: TRAINING */}
          <StandardSlide
            index={2}
            accent={PALETTE.sky.base}
            title={<IntelligenceTitle firstWord="Workouts That" secondWord="Adapt" accentColor={PALETTE.sky.base} isActive={activeSlide === 2} />}
            desc={<SlideDesc isActive={activeSlide === 2}>Load and volume recommendations that adjust to your recovery and recent progress, so you never have to guess your next set.</SlideDesc>}
            visual={(isActive) => <TrainingVisual isActive={isActive} />}
            activeSlide={activeSlide}
            onNext={handleNext}
            isLast={false}
          />

          {/* Slide 4: PROGRESS */}
          <StandardSlide
            index={3}
            accent={PALETTE.indigo.base}
            title={<IntelligenceTitle firstWord="Watch The" secondWord="Trend" accentColor={PALETTE.indigo.base} isActive={activeSlide === 3} />}
            desc={<SlideDesc isActive={activeSlide === 3}>Weight, meals, and training logged together, so you see what&apos;s actually working over time, not just today.</SlideDesc>}
            visual={(isActive) => <ProgressVisual isActive={isActive} />}
            activeSlide={activeSlide}
            onNext={handleNext}
            isLast={false}
          />

          {/* Slide 5: RECOVERY */}
          <StandardSlide
            index={4}
            accent={PALETTE.gold.base}
            title={<IntelligenceTitle firstWord="Know When To" secondWord="Rest" accentColor={PALETTE.gold.base} isActive={activeSlide === 4} />}
            desc={<SlideDesc isActive={activeSlide === 4}>Sleep and readiness scoring, so you always know when to push and when to hold back.</SlideDesc>}
            visual={(isActive) => <RecoveryVisual isActive={isActive} />}
            activeSlide={activeSlide}
            onNext={handleNext}
            isLast={true}
          />
        </motion.div>
      </div>
    </div>
  );
}
