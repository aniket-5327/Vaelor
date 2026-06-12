import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, animate, AnimatePresence, useMotionValue, useTransform } from "motion/react";
import {
  Dumbbell, Activity, Flame, Scale, Sparkles,
  Sliders, ChevronDown, CheckCircle, Clock, X, ArrowRight
} from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../types";
import { generatePhysiqueReportFallback } from "../utils/bioCalculators";
import { formatMacro, formatWeight, formatPercentage } from "../utils/formatters";
import { TYPOGRAPHY } from "../styles/typography";
import { getAdherenceDateStr } from "../utils/timeTracker";
import { computeCalibration } from "../utils/recoveryEngine";

const AnimatedCounter = ({ value, isDecimal = false }: { value: number, isDecimal?: boolean }) => {
  const motionValue = useMotionValue(0);
  const rounded = useTransform(motionValue, (latest) => 
    isDecimal ? latest.toFixed(1) : Math.round(latest).toString()
  );

  useEffect(() => {
    const controls = animate(motionValue, value, {
      duration: 1.2,
      ease: [0.16, 1, 0.3, 1],
    });
    return controls.stop;
  }, [value, motionValue]);

  return <motion.span>{rounded}</motion.span>;
};

interface ResultsDashboardProps {
  initialAnswers: OnboardingAnswers;
  onReset: () => void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  onUpdateAnswers: (updates: Partial<OnboardingAnswers>) => void;
  biomechanics: any;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
}

export default function ResultsDashboard({
  initialAnswers,
  onReset: _onReset,
  onScroll,
  onUpdateAnswers,
  biomechanics,
  foodLogs,
  sleepLogs,
  weightLogs,
}: ResultsDashboardProps) {
  const targetWeight = initialAnswers.targetWeight || initialAnswers.weight;

  // Single Source of Truth from global app state
  const metrics = biomechanics;

  const [showSandbox, setShowSandbox] = useState(false);
  const sandboxRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'macros' | 'readiness'>('macros');

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (sandboxRef.current && !sandboxRef.current.contains(event.target as Node)) {
        setShowSandbox(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [selectedAnalysisItem, setSelectedAnalysisItem] = useState<string | null>(null);

  if (!metrics) {
    return (
      <div className="flex h-full items-center justify-center bg-[#050505] font-sans">
        <span className={`${TYPOGRAPHY.label.base} animate-pulse`}>Assembling core diagnostics...</span>
      </div>
    );
  }

  // Map strategy values to luxury color palettes
  const getStrategyColors = (strat: string) => {
    switch (strat) {
      case "Cut":
        return { bg: "bg-red-500/10", border: "border-red-500/20", glow: "text-red-400", label: "Fat Loss Phase" };
      case "Lean Bulk":
        return { bg: "bg-teal-500/10", border: "border-teal-500/20", glow: "text-teal-400", label: "Lean Muscle Building" };
      case "Recomp":
        return { bg: "bg-indigo-500/10", border: "border-indigo-500/20", glow: "text-indigo-400", label: "Body Recomposition" };
      default:
        return { bg: "bg-white/5", border: "border-white/15", glow: "text-zinc-350", label: "Maintain Weight" };
    }
  };

  const colors = getStrategyColors(metrics.recommendedStrategy);

  const dynamicBriefing = React.useMemo(() => {
    const simulatedAnswers = { ...initialAnswers, weight: targetWeight };
    return generatePhysiqueReportFallback(simulatedAnswers, metrics);
  }, [initialAnswers, targetWeight, metrics]);

  const briefing = dynamicBriefing;

  // ============================================================
  // DASHBOARD SIGNAL ENGINE — single-primary-signal, priority cascade
  // This is a signal layer only. No physiology calculations are
  // duplicated here. Weight-trend thresholds are verbatim from
  // RecoveryScreen's warning engine (lines 377–385).
  // ============================================================
  const dashboardSignal = React.useMemo(() => {
    const now = Date.now();
    const msPerDay = 24 * 60 * 60 * 1000;
    const sevenDaysAgo = now - 7 * msPerDay;

    // Rolling 7-day window
    const recentFood = foodLogs.filter(f => f.timestamp > sevenDaysAgo);
    const recentSleep = sleepLogs.filter(s => s.timestamp > sevenDaysAgo);
    const recentWeight = weightLogs.filter(w => w.timestamp > sevenDaysAgo);

    // Per-day nutrition aggregation
    const calsByDay = new Map<string, number>();
    const proByDay = new Map<string, number>();
    recentFood.forEach(f => {
      const d = getAdherenceDateStr(f.timestamp);
      calsByDay.set(d, (calsByDay.get(d) || 0) + f.calories);
      proByDay.set(d, (proByDay.get(d) || 0) + f.protein);
    });

    const sleepDays = new Set(recentSleep.map(s => getAdherenceDateStr(s.timestamp)));
    const foodDays = new Set(calsByDay.keys());
    const allLoggedDays = new Set([...sleepDays, ...foodDays]);

    // Calibration comes EXCLUSIVELY from the recovery engine (single source of
    // truth) — the dashboard never derives its own calibration state.
    const calibration = computeCalibration(foodLogs, sleepLogs, now);

    // Data confidence is a SEPARATE data-coverage indicator (proportion of the
    // last 7 days with BOTH sleep and nutrition logged) shown on the "Data
    // Signal" card. It is intentionally NOT used for calibration gating.
    const fullyLoggedDays = Array.from(sleepDays).filter(d => foodDays.has(d)).length;
    const dataConfidencePct = Math.min(100, Math.round((fullyLoggedDays / 7) * 100));

    const targetCals: number = metrics.targetCalories;
    const targetPro: number = metrics.macros.protein.grams;
    const strategy: string = metrics.recommendedStrategy;

    // Weekly weight delta — per-day averaging + 7-day rate normalization
    // (arithmetic replication of RecoveryScreen lines 270–294; no physiology)
    let weeklyWeightDelta: number | null = null;
    if (recentWeight.length > 0) {
      const weightByDay = new Map<string, { total: number; count: number; timestamp: number }>();
      recentWeight.forEach(w => {
        const d = getAdherenceDateStr(w.timestamp);
        const existing = weightByDay.get(d);
        if (existing) {
          existing.total += w.weight;
          existing.count += 1;
          existing.timestamp = Math.max(existing.timestamp, w.timestamp);
        } else {
          weightByDay.set(d, { total: w.weight, count: 1, timestamp: w.timestamp });
        }
      });
      const uniqueDayWeights = Array.from(weightByDay.values())
        .map(e => ({ weight: e.total / e.count, timestamp: e.timestamp }));
      if (uniqueDayWeights.length >= 2) {
        const sorted = [...uniqueDayWeights].sort((a, b) => a.timestamp - b.timestamp);
        const earliest = sorted[0];
        const latest = sorted[sorted.length - 1];
        const daysBetween = Math.max(1, (latest.timestamp - earliest.timestamp) / msPerDay);
        weeklyWeightDelta = ((latest.weight - earliest.weight) / daysBetween) * 7;
      } else if (uniqueDayWeights.length === 1 && initialAnswers.weight) {
        weeklyWeightDelta = uniqueDayWeights[0].weight - initialAnswers.weight;
      }
    }

    type ColorKey = 'zinc' | 'amber' | 'red' | 'indigo' | 'emerald';
    type SignalKey = 'nodata' | 'calibrating' | 'protein' | 'calories' | 'weight' | 'consistency' | 'momentum';
    const makeSignal = (
      signal: SignalKey, headline: string, body: string,
      urgent: boolean, colorKey: ColorKey
    ) => ({
      signal, headline, body, urgent, colorKey, dataConfidencePct,
      calibrationComplete: calibration.calibrationComplete,
      calibrationProgressDays: calibration.calibrationProgressDays,
      calibrationRequiredDays: calibration.calibrationRequiredDays,
    });

    // ── P0: No data ──────────────────────────────────────────
    if (allLoggedDays.size === 0) {
      return makeSignal(
        'nodata',
        'Start logging to unlock live insights',
        'Log your first meal or sleep entry and the dashboard will start surfacing personalised signals.',
        false, 'zinc'
      );
    }

    // ── P1: Recovery calibrating — gated by the recovery engine (single source of truth) ─
    if (!calibration.calibrationComplete) {
      const remaining = calibration.calibrationRequiredDays - calibration.calibrationProgressDays;
      return makeSignal(
        'calibrating',
        `Recovery engine calibrating — Day ${calibration.calibrationProgressDays} of ${calibration.calibrationRequiredDays}`,
        `${remaining} more consecutive fully-logged day${remaining !== 1 ? 's' : ''} needed. Log both sleep and nutrition daily to progress.`,
        false, 'amber'
      );
    }

    // ── P2: Protein — threshold from RecoveryScreen warning engine ───
    // Fires when protein < targetPro − 30 g on ≥ 3 days (same threshold as RecoveryScreen)
    const proKeys = Array.from(proByDay.keys());
    const lowProteinDays = proKeys.filter(d => (proByDay.get(d) || 0) < targetPro - 30).length;
    if (lowProteinDays >= 3) {
      const avgPro = proKeys.length > 0
        ? proKeys.reduce((s, d) => s + (proByDay.get(d) || 0), 0) / proKeys.length : 0;
      return makeSignal(
        'protein',
        `Protein ~${Math.round(targetPro - avgPro)}g below target on ${lowProteinDays} of 7 days`,
        `Protein deficit exceeds 30 g on ${lowProteinDays} days this week. Closing this gap is the highest-return body composition action available.`,
        true, 'indigo'
      );
    }

    // ── P3: Calories — threshold from RecoveryScreen warning engine ──
    // Fires when |cals − target| > 150 kcal on ≥ 3 days, directional
    const calKeys = Array.from(calsByDay.keys());
    if (calKeys.length >= 3) {
      const overDays  = calKeys.filter(d => (calsByDay.get(d) || 0) - targetCals > 150);
      const underDays = calKeys.filter(d => targetCals - (calsByDay.get(d) || 0) > 150);
      if (strategy === 'Cut' && overDays.length >= 3) {
        const avgOver = Math.round(overDays.reduce((s, d) => s + (calsByDay.get(d) || 0) - targetCals, 0) / overDays.length);
        return makeSignal(
          'calories',
          `Averaging ~${avgOver} kcal over cut target`,
          `Calorie intake exceeded your Cut target by 150+ kcal on ${overDays.length} days this week. Audit the highest-calorie meal in your recent logs.`,
          true, 'amber'
        );
      }
      if (strategy === 'Lean Bulk' && underDays.length >= 3) {
        const avgUnder = Math.round(underDays.reduce((s, d) => s + targetCals - (calsByDay.get(d) || 0), 0) / underDays.length);
        return makeSignal(
          'calories',
          `Averaging ~${avgUnder} kcal under bulk target`,
          `Calorie intake fell 150+ kcal below your Lean Bulk target on ${underDays.length} days this week. An energy gap at this phase directly limits hypertrophy.`,
          true, 'amber'
        );
      }
    }

    // ── P4: Weight Trend — verbatim thresholds from RecoveryScreen ───
    // Warning engine lines 377–385: Cut >0.1, Cut <-0.8, LeanBulk <-0.1, LeanBulk >0.5
    if (weeklyWeightDelta !== null) {
      if (strategy === 'Cut' && weeklyWeightDelta > 0.1) {
        return makeSignal('weight',
          `Weight up +${weeklyWeightDelta.toFixed(1)} kg/wk on a Cut`,
          'A positive weekly trend indicates calorie balance is in surplus. Audit your largest logged meal and reduce by 200–300 kcal.',
          true, 'red');
      }
      if (strategy === 'Cut' && weeklyWeightDelta < -0.8) {
        return makeSignal('weight',
          `Losing ${Math.abs(weeklyWeightDelta).toFixed(1)} kg/wk — above safe ceiling`,
          'Aggressive loss rate exceeds the −0.7 kg/wk safe ceiling on a Cut. Add 200–250 kcal to today\'s intake to protect lean tissue.',
          true, 'red');
      }
      if (strategy === 'Lean Bulk' && weeklyWeightDelta < -0.1) {
        return makeSignal('weight',
          `Weight down −${Math.abs(weeklyWeightDelta).toFixed(1)} kg/wk on a Bulk`,
          'Negative weight trend while targeting lean gains. Add 200–300 kcal to the meal closest to training today.',
          true, 'amber');
      }
      if (strategy === 'Lean Bulk' && weeklyWeightDelta > 0.5) {
        return makeSignal('weight',
          `Gaining +${weeklyWeightDelta.toFixed(1)} kg/wk — above bulk ceiling`,
          'Rate exceeds the +0.4 kg/wk Lean Bulk ceiling. Reduce your highest-calorie meal by 150–200 kcal for the next 3–4 days.',
          true, 'amber');
      }
    }

    // ── P5: Consistency ──────────────────────────────────────
    if (allLoggedDays.size < 5) {
      const missing = 7 - allLoggedDays.size;
      return makeSignal(
        'consistency',
        `${missing} unlogged day${missing !== 1 ? 's' : ''} in the past 7 days`,
        'Consistent data is the foundation of accurate analysis. Even approximate entries on missed days are better than gaps.',
        false, 'zinc'
      );
    }

    // ── P6: Positive momentum ────────────────────────────────
    const momentumByStrategy: Record<string, string> = {
      Cut: 'All fat loss signals are aligned. Maintain your current deficit and sleep consistency.',
      'Lean Bulk': 'Lean bulk is on track — weight, protein, and calorie balance are all within target range.',
      Recomp: 'Recomposition is progressing. Protein and calorie targets are being hit consistently.',
      Maintain: 'Maintenance phase is dialled in. All tracked metrics are within range.',
    };
    return makeSignal(
      'momentum',
      'All signals clear',
      momentumByStrategy[strategy] ?? 'All tracked signals are within target range. Keep going.',
      false, 'emerald'
    );
  }, [foodLogs, sleepLogs, weightLogs, metrics, initialAnswers.weight]);

  const intelligenceCards = [
    {
      id: "body-analysis",
      title: "Body Analysis",
      summary: "Overview of your current physique.",
      icon: <Activity className="w-4 h-4" />,
      content: briefing.executiveSummary,
    },
    {
      id: "blueprint",
      title: "Performance Plan",
      summary: "Your current starting point and potential.",
      icon: <Scale className="w-4 h-4" />,
      content: briefing.biologicalContext,
    },
    {
      id: "recovery",
      title: "Recovery & Stress",
      summary: "Muscle repair pacing and fatigue management.",
      icon: <Clock className="w-4 h-4" />,
      content: (initialAnswers.trainingExperience === "2–4 Years" || initialAnswers.trainingExperience === "4+ Years")
        ? "Advanced lifting creates high central nervous system fatigue. Allow 72 hours of targeted recovery between intense sessions. Prioritize sleep quality and deep rest."
        : "Standard training requires 48 hours of recovery per muscle group. Focus on consistent nightly sleep and active rest to allow tissue repair.",
    },
    {
      id: "strategy",
      title: "Training Strategy",
      summary: "Strategic recommendations and protocol.",
      icon: <CheckCircle className="w-4 h-4" />,
      content: briefing.scienceBasedRecommendations?.map(rec => `• ${rec}`).join("\n\n") || "Creating your exact training and nutrition plan...",
    }
  ];

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return "Good morning";
    if (hour >= 12 && hour < 17) return "Good afternoon";
    return "Good evening";
  };

  return (
    <div id="results-dashboard-container" onScroll={onScroll} className="flex flex-col h-full bg-[#050505] text-zinc-100 no-scrollbar font-sans relative overflow-y-auto">
      
      {/* Background Ambient Moving Gradients */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] ambient-blob-1 opacity-50" />
      </div>

      <div className="p-6 space-y-6 relative z-10" style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
        
        {/* Personalized Greeting */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="pt-2 pb-2"
        >
          <h1 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-white">
            {getGreeting()}{initialAnswers.firstName ? `, ${initialAnswers.firstName}` : ''}.
          </h1>
          <p className="text-sm text-zinc-400 mt-1.5 font-light">
            {dashboardSignal.calibrationComplete
              ? 'Your intelligence profile is fully calibrated.'
              : `Calibrating your intelligence profile — Day ${dashboardSignal.calibrationProgressDays} of ${dashboardSignal.calibrationRequiredDays}.`}
          </p>
        </motion.div>

        {/* LIVE SIGNAL CARD */}
        <motion.div
          key={dashboardSignal.signal}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          className={`p-4 rounded-xl border flex items-start gap-3 relative overflow-hidden ${
            dashboardSignal.colorKey === 'red'     ? 'border-red-500/25 bg-red-500/[0.03]' :
            dashboardSignal.colorKey === 'amber'   ? 'border-amber-500/25 bg-amber-500/[0.03]' :
            dashboardSignal.colorKey === 'indigo'  ? 'border-indigo-500/25 bg-indigo-500/[0.04]' :
            dashboardSignal.colorKey === 'emerald' ? 'border-emerald-500/25 bg-emerald-500/[0.03]' :
                                                     'border-white/8 bg-white/[0.02]'
          }`}
        >
          <div className={`w-1.5 h-1.5 rounded-full shrink-0 mt-[5px] ${dashboardSignal.urgent ? 'animate-pulse' : ''} ${
            dashboardSignal.colorKey === 'red'     ? 'bg-red-500' :
            dashboardSignal.colorKey === 'amber'   ? 'bg-amber-400' :
            dashboardSignal.colorKey === 'indigo'  ? 'bg-indigo-400' :
            dashboardSignal.colorKey === 'emerald' ? 'bg-emerald-400' :
                                                     'bg-zinc-500'
          }`} />
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs font-medium text-white leading-snug">{dashboardSignal.headline}</span>
            <span className="text-[11px] font-light text-zinc-500 leading-relaxed">{dashboardSignal.body}</span>
          </div>
        </motion.div>

        {/* HERO BLOCK: CORE PHY-STRATEGY */}
        <div className="rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-950 to-black border border-white/10 overflow-hidden relative edge-illumination">
          <div className="p-6 relative z-10 space-y-4">
            
            <div className="flex justify-between items-start">
              <span className={`${TYPOGRAPHY.label.emphasized} text-xs`}>Vaelor Recommended Protocol</span>
              <span className={`text-[9px] font-sans px-2.5 py-0.5 rounded-full ${colors.bg} ${colors.glow} border ${colors.border}`}>
                {colors.label}
              </span>
            </div>

            <div>
              <span className={TYPOGRAPHY.label.base}>Daily Calorie Target</span>
              <h1 className="text-4xl font-light tracking-tight text-white mt-1">
                <AnimatedCounter value={metrics.targetCalories} /> <span className={`${TYPOGRAPHY.label.base} text-xs`}>kcal/day</span>
              </h1>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-white/5 pt-4 text-xs font-sans">
              <div>
                <span className="text-[9px] text-zinc-500 uppercase block">Weekly Scale Target</span>
                <span className="text-zinc-300 text-[11px] block mt-0.5">
                  {metrics.recommendedStrategy === "Cut" ? "Lose 0.5% – 1% bodyweight" : 
                   metrics.recommendedStrategy === "Lean Bulk" ? "Gain 0.25% bodyweight max" : 
                   "Maintain ± 0.5 lbs"}
                </span>
              </div>
              <div>
                <span className="text-[9px] text-zinc-500 uppercase block">Estimated Timeline</span>
                <span className="text-zinc-300 text-[11px] block mt-0.5">
                  {initialAnswers.targetTimeline || "12 Weeks"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* BENTO GRID: DIAGNOSTICS */}
        <div className="grid grid-cols-2 gap-3.5">
          
          {/* TDEE */}
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="p-4 rounded-xl bg-zinc-900/15 border border-white/5 flex flex-col justify-between aspect-square hover:bg-zinc-940/20 hover:border-white/10 transition-all duration-500 relative group">
            <div className="absolute inset-0 rounded-xl bg-gradient-to-tr from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
            <div className="flex justify-between items-center text-zinc-400 relative z-10">
              <Flame className="w-4 h-4 text-white" />
              <span className={`${TYPOGRAPHY.label.emphasized} text-[11px]`}>TDEE Score</span>
            </div>
            <div className="space-y-1">
              <span className={`block ${TYPOGRAPHY.label.base}`}>Maintain Base</span>
              <span className="text-3xl md:text-4xl font-medium font-sans tracking-tight text-white"><AnimatedCounter value={metrics.tdee} /></span>
              <span className="text-[9px] font-sans text-zinc-500 block">Kcal required daily</span>
            </div>
          </motion.div>

          {/* FFMI Level */}
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="p-4 rounded-xl bg-zinc-900/15 border border-white/5 flex flex-col justify-between aspect-square hover:bg-zinc-940/20 hover:border-white/10 transition-all duration-500 relative group">
            <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-indigo-500/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
            <div className="flex justify-between items-center text-zinc-400 relative z-10">
              <Dumbbell className="w-4 h-4 text-white" />
              <span className={`${TYPOGRAPHY.label.emphasized} text-[11px]`}>Muscle Score</span>
            </div>
            <div className="space-y-0.5 mt-2">
              <span className={`block ${TYPOGRAPHY.label.base}`}>FFMI Level</span>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl md:text-4xl font-medium font-sans tracking-tight text-white"><AnimatedCounter value={metrics.ffmi} isDecimal /></span>
                <span className="text-[10px] text-zinc-500 font-sans">Adj: <AnimatedCounter value={metrics.adjustedFfmi} isDecimal /></span>
              </div>
              <span className="text-[9px] uppercase font-sans text-emerald-400/80 block tracking-wide truncate">
                {metrics.ffmiCategory}
              </span>
            </div>
          </motion.div>

          {/* BMI Diagnostic */}
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="p-4 rounded-xl bg-zinc-900/15 border border-white/5 flex flex-col justify-between aspect-square hover:bg-zinc-940/20 hover:border-white/10 transition-all duration-500 relative group">
            <div className="absolute inset-0 rounded-xl bg-gradient-to-bl from-sky-500/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
            <div className="flex justify-between items-center text-zinc-400 relative z-10">
              <Scale className="w-4 h-4 text-white" />
              <span className={`${TYPOGRAPHY.label.emphasized} text-[11px]`}>Mass Index</span>
            </div>
            <div className="space-y-1 mt-2">
              <span className={`block ${TYPOGRAPHY.label.base}`}>BMI Reading</span>
              <span className="text-3xl md:text-4xl font-medium font-sans tracking-tight text-white"><AnimatedCounter value={metrics.bmi} isDecimal /></span>
              <span className="text-[9px] uppercase font-sans text-sky-400/80 block tracking-wide truncate">
                {metrics.bmiCategory}
              </span>
            </div>
          </motion.div>

          {/* Recovery Readiness Capacity */}
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="p-4 rounded-xl bg-zinc-900/15 border border-white/5 flex flex-col justify-between aspect-square hover:bg-zinc-940/20 hover:border-white/10 transition-all duration-500 relative group">
            <div className="absolute inset-0 rounded-xl bg-gradient-to-tl from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none" />
            <div className="flex justify-between items-center text-zinc-400 relative z-10">
              <Activity className="w-4 h-4 text-white" />
              <span className={`${TYPOGRAPHY.label.emphasized} text-[11px]`}>Data Signal</span>
            </div>
            <div className="space-y-1 mt-2">
              <span className={`block ${TYPOGRAPHY.label.base}`}>Confidence</span>
              <span className="text-3xl md:text-4xl font-medium font-sans tracking-tight text-white"><AnimatedCounter value={dashboardSignal.dataConfidencePct} />%</span>
              <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden mt-1.5">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${dashboardSignal.dataConfidencePct}%` }}
                  transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full bg-white rounded-full"
                />
              </div>
            </div>
          </motion.div>

        </div>

        {/* TAB CONTROLS: MACROS VS READINESS DETAILS */}
        <div className="space-y-3.5">
          <div className="flex border-b border-white/10">
            <button 
              onClick={() => setActiveTab('macros')}
              className={`pb-3 text-xs uppercase tracking-wider font-sans mr-6 transition-colors relative ${
                activeTab === 'macros' ? 'text-white font-medium' : 'text-zinc-500'
              }`}
            >
              Nutrition Plan
              {activeTab === 'macros' && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white rounded-full" />
              )}
            </button>
            <button 
              onClick={() => setActiveTab('readiness')}
              className={`pb-3 text-xs uppercase tracking-wider font-sans transition-colors relative ${
                activeTab === 'readiness' ? 'text-white font-medium' : 'text-zinc-500'
              }`}
            >
              Recovery Focus
              {activeTab === 'readiness' && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white rounded-full" />
              )}
            </button>
          </div>

          {activeTab === 'macros' ? (
            <motion.div 
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-5 rounded-xl bg-zinc-900/10 border border-white/5 space-y-4 edge-illumination relative group"
            >
              <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-indigo-500/[0.02] to-sky-500/[0.02] opacity-0 group-hover:opacity-100 transition-opacity duration-1000 pointer-events-none" />
              <div className="flex justify-between items-center relative z-10">
                <span className="text-sm font-bold text-white tracking-wide">Daily Macronutrients</span>
                <span className="text-[10pt] text-zinc-400 font-sans">Target Protein: {metrics.proteinRecommendation}g</span>
              </div>

              {/* Stacked Macronutrient Percentage Indicator Bar (luxury high fidelity custom visual) */}
              <div className="h-3 w-full bg-white/5 rounded-full overflow-hidden flex">
                <div 
                  className="bg-zinc-200 h-full transition-all duration-300"
                  style={{ width: `${metrics.macros.protein.percentage}%` }}
                  title={`Protein: ${metrics.macros.protein.percentage}%`}
                />
                <div 
                  className="bg-sky-500/40 h-full transition-all duration-300"
                  style={{ width: `${metrics.macros.carbs.percentage}%` }}
                  title={`Carbohydrates: ${metrics.macros.carbs.percentage}%`}
                />
                <div 
                  className="bg-indigo-500/40 h-full transition-all duration-300"
                  style={{ width: `${metrics.macros.fats.percentage}%` }}
                  title={`Fats: ${metrics.macros.fats.percentage}%`}
                />
              </div>

              {/* Detailed Breakdown Legend */}
              <div className="grid grid-cols-3 gap-2 text-xs mt-2">
                
                {/* Protein */}
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-zinc-200" />
                    <span className={TYPOGRAPHY.label.base}>Protein</span>
                  </div>
                  <div className="font-sans text-lg font-semibold text-white tracking-tight"><AnimatedCounter value={metrics.macros.protein.grams} />g</div>
                  <div className="text-[10px] text-zinc-400 font-sans"><AnimatedCounter value={metrics.macros.protein.percentage} />% • <AnimatedCounter value={metrics.macros.protein.calories} /> kcal</div>
                </div>

                {/* Carbs */}
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-sky-500/40" />
                    <span className={`${TYPOGRAPHY.label.base} text-sky-300/80`}>Carbs</span>
                  </div>
                  <div className="font-sans text-lg font-semibold text-white tracking-tight"><AnimatedCounter value={metrics.macros.carbs.grams} />g</div>
                  <div className="text-[10px] text-zinc-400 font-sans"><AnimatedCounter value={metrics.macros.carbs.percentage} />% • <AnimatedCounter value={metrics.macros.carbs.calories} /> kcal</div>
                </div>

                {/* Fats */}
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-indigo-500/40" />
                    <span className={`${TYPOGRAPHY.label.base} text-indigo-300/80`}>Fats</span>
                  </div>
                  <div className="font-sans text-lg font-semibold text-white tracking-tight"><AnimatedCounter value={metrics.macros.fats.grams} />g</div>
                  <div className="text-[10px] text-zinc-400 font-sans"><AnimatedCounter value={metrics.macros.fats.percentage} />% • <AnimatedCounter value={metrics.macros.fats.calories} /> kcal</div>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-5 rounded-xl bg-zinc-900/10 border border-white/10 space-y-4 text-sm leading-relaxed edge-illumination relative group"
            >
              <div className="absolute inset-0 rounded-xl bg-gradient-to-tr from-indigo-500/[0.03] to-white/[0.02] opacity-0 group-hover:opacity-100 transition-opacity duration-1000 pointer-events-none" />
              <div className="flex items-center gap-1.5 justify-between relative z-10 border-b border-white/5 pb-2">
                <span className="font-semibold text-white text-base">Recovery Focus</span>
                <span className="text-[10px] font-sans uppercase bg-white/10 text-zinc-300 px-2 py-0.5 rounded border border-white/10 font-medium">
                  {initialAnswers.trainingExperience} CALIBER
                </span>
              </div>
              <p className="text-zinc-300 text-xs font-medium relative z-10">
                Analyzing your body's recovery signals and exercise load to optimize your progression:
              </p>
              <ul className="space-y-3 pt-1 text-xs font-sans text-zinc-300 relative z-10">
                <li className="flex justify-between items-center bg-white/[0.02] p-2.5 rounded-lg border border-white/5">
                  <span className="text-zinc-400 font-medium">Recovery Signal:</span>
                  <span className={`font-semibold ${
                    dashboardSignal.signal === 'momentum'    ? 'text-emerald-400' :
                    dashboardSignal.signal === 'calibrating' ? 'text-amber-400'   :
                    dashboardSignal.signal === 'nodata'      ? 'text-zinc-500'    :
                    dashboardSignal.urgent                   ? 'text-red-400'     : 'text-white'
                  }`}>
                    {dashboardSignal.signal === 'momentum'    ? 'All Clear'                    :
                     dashboardSignal.signal === 'calibrating' ? `Day ${dashboardSignal.calibrationProgressDays} of ${dashboardSignal.calibrationRequiredDays}` :
                     dashboardSignal.signal === 'nodata'      ? 'No Data Yet'                  :
                     dashboardSignal.urgent                   ? 'Action Needed'                : 'Monitoring'}
                  </span>
                </li>
                <li className="flex justify-between items-center bg-white/[0.02] p-2.5 rounded-lg border border-white/5">
                  <span className="text-zinc-400 font-medium">Recommended Protein Intake:</span>
                  <span className="font-semibold text-white">{formatMacro(metrics.macros.protein.grams)} / day</span>
                </li>
                <li className="flex justify-between items-center bg-white/[0.02] p-2.5 rounded-lg border border-white/5">
                  <span className="text-zinc-400 font-medium">Recommended Training Days:</span>
                  <span className="font-semibold text-white">{(initialAnswers.trainingExperience === "2–4 Years" || initialAnswers.trainingExperience === "4+ Years") ? "4-5 Days" : "3 Days"}</span>
                </li>
              </ul>
            </motion.div>
          )}
        </div>

        {/* SANDBOX SECTION: THE INTERACTIVE TUNING PANEL */}
        <div ref={sandboxRef} className="border border-white/5 rounded-2xl overflow-hidden bg-[#0A0A0A]/80 shadow-[inset_0_1px_rgba(255,255,255,0.02)] relative group">
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/[0.08] to-sky-500/[0.08] pointer-events-none" />
          <button 
            onClick={() => setShowSandbox(!showSandbox)}
            className="w-full flex justify-between items-center p-4 text-left bg-white/[0.04] hover:bg-white/[0.08] transition-colors duration-200 relative z-10"
          >
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-sky-400" />
              <div className="space-y-0.5">
                <span className="text-xs uppercase font-semibold tracking-wider text-white">Biomechanical Sandbox</span>
                <p className="text-[10px] text-zinc-500 font-sans">Tune variables to simulate target physiques</p>
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${showSandbox ? 'rotate-180' : ''}`} />
          </button>

          <AnimatePresence>
          {showSandbox && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              <div className="p-4 border-t border-white/5 space-y-5 bg-black/40 relative z-10">
              
              {/* Sandbox Body Fat */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-sans">
                  <span className="text-zinc-300 font-medium">Estimated Body Fat</span>
                  <span className="text-white font-semibold">{formatPercentage(initialAnswers.bodyFatPercentage)}</span>
                </div>
                <input 
                  type="range"
                  min="5"
                  max="45"
                  value={initialAnswers.bodyFatPercentage}
                  onChange={(e) => {
                    const newBF = parseInt(e.target.value);
                    onUpdateAnswers({ bodyFatPercentage: newBF });
                  }}
                  className="w-full accent-white bg-white/5 border border-white/5 h-1 rounded-lg outline-none appearance-none"
                />
              </div>

              {/* Sandbox target weight */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-sans">
                  <span className="text-zinc-300 font-medium">SYSTEMATIC MASS TARGET</span>
                  <span className="text-white font-semibold">{formatWeight(targetWeight)}</span>
                </div>
                <input 
                  type="range"
                  min="40"
                  max="150"
                  value={targetWeight}
                  onChange={(e) => {
                    const newTargetWeight = parseInt(e.target.value);
                    onUpdateAnswers({ targetWeight: newTargetWeight });
                  }}
                  className="w-full accent-white bg-emerald-500/20 border border-white/5 h-1 rounded-lg outline-none appearance-none"
                />
              </div>

              {/* Sandbox Activity */}
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-sans text-zinc-400 font-semibold block mb-1.5">Mechanical Workload Volume</span>
                <div className="grid grid-cols-2 gap-2 text-[10px] font-sans">
                  {["Sedentary", "Moderately Active", "Very Active", "Extra Active"].map((act) => (
                    <button
                      key={act}
                      onClick={() => {
                        onUpdateAnswers({ activityLevel: act as any });
                      }}
                      className={`p-2 rounded-xl border text-center transition-all ${
                        initialAnswers.activityLevel === act 
                          ? "bg-zinc-100 border-white text-black font-bold"
                          : "bg-zinc-900/20 border-white/20 text-zinc-200 font-semibold hover:border-white/40 hover:text-white"
                      }`}
                    >
                      {act}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sandbox Goal */}
              <div className="space-y-1 pt-1">
                <span className="text-[10px] uppercase font-sans text-zinc-400 font-semibold block mb-1.5">Biological Vector Focus</span>
                <div className="grid grid-cols-3 gap-1.5 text-[9px] font-sans">
                  {["Fat Loss", "Muscle Gain", "Recomp"].map((vl) => (
                    <button
                      key={vl}
                      onClick={() => {
                        onUpdateAnswers({ goal: vl as any });
                      }}
                      className={`p-2 rounded-xl border text-center transition-all ${
                        initialAnswers.goal === vl 
                          ? "bg-zinc-100 border-white text-black font-bold"
                          : "bg-zinc-900/20 border-white/20 text-zinc-200 font-semibold hover:border-white/40 hover:text-white"
                      }`}
                    >
                      {vl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sandbox Training Experience */}
              <div className="space-y-1 pt-1">
                <span className="text-[10px] uppercase font-sans text-zinc-400 font-semibold block mb-1.5">Training Experience</span>
                <div className="grid grid-cols-2 gap-2 text-[10px] font-sans">
                  {["0–1 Years", "1–2 Years", "2–4 Years", "4+ Years"].map((exp) => (
                    <button
                      key={exp}
                      onClick={() => {
                        onUpdateAnswers({ trainingExperience: exp as any });
                      }}
                      className={`p-2 rounded-xl border text-center transition-all ${
                        initialAnswers.trainingExperience === exp 
                          ? "bg-zinc-100 border-white text-black font-bold"
                          : "bg-zinc-900/20 border-white/20 text-zinc-200 font-semibold hover:border-white/40 hover:text-white"
                      }`}
                    >
                      {exp}
                    </button>
                  ))}
                </div>
              </div>

              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        {/* PHYSIQUE INTELLIGENCE BRIEFING (CARDS) */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-sans uppercase tracking-wider text-zinc-400">
              <Sparkles className="w-4 h-4 text-zinc-400" />
              <span>Physique Intelligence Briefing</span>
            </div>
            <span className="text-[9px] uppercase tracking-wider text-zinc-500 font-medium bg-white/5 px-2 py-0.5 rounded border border-white/10">Calibrated</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative z-20">
            {intelligenceCards.map((card, index) => (
              <motion.button
                key={card.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.6 + index * 0.1, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => setSelectedAnalysisItem(card.id)}
                className="p-4 rounded-xl bg-zinc-900/40 border border-white/5 hover:bg-zinc-800/60 hover:border-white/20 transition-all text-left flex items-start gap-4 active:scale-[0.98] cursor-pointer"
              >
                <div className="p-2.5 rounded-lg bg-white/5 text-zinc-400 shrink-0">
                  {card.icon}
                </div>
                <div>
                  <h4 className="text-xs font-sans uppercase tracking-wider text-zinc-200 mb-1">{card.title}</h4>
                  <p className="text-[10px] text-zinc-500 font-sans leading-relaxed">{card.summary}</p>
                  <span className="text-[9px] uppercase font-sans tracking-wider text-zinc-400 mt-2 flex gap-1 items-center">
                    Tap to Analyze <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </motion.button>
            ))}
          </div>
        </div>

      </div>

      {/* Floating Modal / Bottom Sheet Popup */}
      {document.getElementById("vaelor-modal-root") ? createPortal(
        <AnimatePresence>
          {selectedAnalysisItem && (
            <motion.div
              key="modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={() => setSelectedAnalysisItem(null)}
              className="fixed inset-0 z-[100] bg-black/80 transition-opacity"
              style={{ pointerEvents: "auto" }}
            />
          )}
          {selectedAnalysisItem && (
            <motion.div
              key="modal-content"
              initial={{ opacity: 0, y: 30, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-2 bg-[#0a0a0a] border border-white/10 rounded-2xl shadow-2xl flex flex-col pt-2"
              style={{ pointerEvents: "auto" }}
            >
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-800/[0.05] to-transparent pointer-events-none rounded-2xl" />
                <div className="shrink-0 bg-[#0a0a0a] pt-3 px-5 pb-3 border-b border-white/5 flex justify-between items-center z-10 rounded-t-2xl">
                  <div className="flex items-center gap-2 text-zinc-300">
                    {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.icon}
                    <h3 className="text-sm font-sans uppercase tracking-wider font-semibold">
                      {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.title}
                    </h3>
                  </div>
                  <button 
                    onClick={() => setSelectedAnalysisItem(null)}
                    className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 flex-1 overflow-y-auto no-scrollbar relative z-20">
                  <div className="text-zinc-200 text-sm font-sans leading-relaxed space-y-4">
                     <div className="opacity-100 relative z-20">
                        {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.content.split('\n').map((paragraph, idx) => (
                            <p key={idx} className="text-zinc-200 mb-4 leading-relaxed font-light">
                              {paragraph}
                            </p>
                        ))}
                     </div>
                  </div>
                </div>
              </motion.div>
          )}
        </AnimatePresence>,
        document.getElementById("vaelor-modal-root")!
      ) : (
        <AnimatePresence>
          {selectedAnalysisItem && (
            <motion.div
              key="modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={() => setSelectedAnalysisItem(null)}
              className="fixed inset-0 z-[100] bg-black/80 transition-opacity"
            />
          )}
          {selectedAnalysisItem && (
            <motion.div
              key="modal-content"
              initial={{ opacity: 0, y: 30, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-2 bg-[#0a0a0a] border border-white/10 rounded-2xl shadow-2xl flex flex-col pt-2"
            >
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-800/[0.05] to-transparent pointer-events-none rounded-2xl" />
                <div className="shrink-0 bg-[#0a0a0a] pt-3 px-5 pb-3 border-b border-white/5 flex justify-between items-center z-10 rounded-t-2xl">
                  <div className="flex items-center gap-2 text-zinc-300">
                    {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.icon}
                    <h3 className="text-sm font-sans uppercase tracking-wider font-semibold">
                      {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.title}
                    </h3>
                  </div>
                  <button 
                    onClick={() => setSelectedAnalysisItem(null)}
                    className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 flex-1 overflow-y-auto no-scrollbar relative z-20">
                  <div className="text-zinc-200 text-sm font-sans leading-relaxed space-y-4">
                     <div className="opacity-100 relative z-20">
                        {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.content.split('\n').map((paragraph, idx) => (
                            <p key={idx} className="text-zinc-200 mb-4 leading-relaxed font-light">
                              {paragraph}
                            </p>
                        ))}
                     </div>
                  </div>
                </div>
              </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
