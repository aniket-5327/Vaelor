import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, animate, AnimatePresence, useMotionValue, useTransform } from "motion/react";
import {
  Dumbbell, Activity, Flame, Scale,
  Sliders, ChevronDown, CheckCircle, X, ArrowRight
} from "lucide-react";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog } from "../types";
import { generatePhysiqueReportFallback } from "../utils/bioCalculators";
import { describePhysiqueQuadrant } from "../utils/physiqueNarratives";
import { formatWeight, formatPercentage } from "../utils/formatters";
import { TYPE, FONT } from "../styles/typography";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { LAYOUT } from "../styles/spacing";
import { getAdherenceDateStr } from "../utils/timeTracker";
import { computeRecoveryData, computeAdaptiveTargetReview } from "../utils/recoveryEngine";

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
  const classification = metrics?.classification;

  const getQuadrantLabel = (quadrant: string) => {
    switch (quadrant) {
      case "LowMuscleLowFat":
        return "Lean & Developing";
      case "LowMuscleHighFat":
        return "High Fat / Low Muscle";
      case "HighMuscleLowFat":
        return "Athletic";
      case "HighMuscleHighFat":
        return "Muscular With Excess Fat";
      default:
        return quadrant;
    }
  };

  // Composition-only guidance for the Performance Plan modal. Describes the
  // current physique quadrant without referencing goal, strategy, timeline,
  // experience, or frustration.
  const getCompositionGuidance = (quadrant: string) => {
    switch (quadrant) {
      case "LowMuscleLowFat":
        return "Your current body composition is relatively lean, but muscular development remains below the athletic range. Building additional muscle mass will likely provide the greatest visual and performance improvements.";
      case "LowMuscleHighFat":
        return "Body fat levels currently exceed population averages while muscular development remains below the athletic range. Improving body composition through fat reduction and consistent resistance training should provide the largest overall improvement.";
      case "HighMuscleLowFat":
        return "You already possess an athletic body composition with above-average muscularity and relatively low body fat. Future progress will likely come from refining and extending your current foundation.";
      case "HighMuscleHighFat":
        return "You possess above-average muscularity alongside elevated body fat levels. Preserving muscle while gradually improving body composition is likely to produce the most noticeable physique changes.";
      default:
        return "";
    }
  };

  // Goal-independent composition priority for the Performance Plan modal.
  // Derived solely from classification.quadrant — does not reference
  // answers.goal, recommendedStrategy, timeline, experience, or frustration.
  const getCompositionPriority = (quadrant: string) => {
    switch (quadrant) {
      case "LowMuscleLowFat":
        return "Current Composition Priority\n\nMuscle Building Priority\n\nBased on your current composition, muscle-building currently offers the most room for improvement. Body fat is already favorable, so most available progress sits on the muscularity side.";
      case "LowMuscleHighFat":
        return "Current Composition Priority\n\nDual Composition Priority\n\nBased on your current composition, both muscle-building and fat reduction are currently relevant. Your measurements show room for improvement on both fronts.";
      case "HighMuscleLowFat":
        return "Current Composition Priority\n\nRefinement Priority\n\nBased on your current composition, neither muscularity nor body fat stands out as a major priority axis. Progress from here is likely to come from refinement rather than a large corrective shift.";
      case "HighMuscleHighFat":
        return "Current Composition Priority\n\nFat Reduction Priority\n\nBased on your current composition, fat reduction currently offers the most room for improvement. Muscularity is already favorable, so most available progress sits on the body-fat side.";
      default:
        return "";
    }
  };


  const [showSandbox, setShowSandbox] = useState(false);
  const sandboxRef = useRef<HTMLDivElement>(null);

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
      <div className={`flex h-full items-center justify-center ${BACKGROUND.canvas} ${FONT.body}`}>
        <span className={`${TYPE.label} animate-pulse`}>Assembling core diagnostics...</span>
      </div>
    );
  }

  // Map strategy values to DS v2 semantic color tokens (Cut=danger, Lean Bulk=success,
  // Recomp=intelligence, Maintain=neutral). Visual-only — strategy keys unchanged.
  const getStrategyColors = (strat: string) => {
    switch (strat) {
      case "Cut":
        return { bg: COLOR.danger.tint, border: COLOR.danger.border, glow: COLOR.danger.text, label: "Fat Loss Phase" };
      case "Lean Bulk":
        return { bg: COLOR.success.tint, border: COLOR.success.border, glow: COLOR.success.text, label: "Lean Muscle Building" };
      case "Recomp":
        return { bg: COLOR.intelligence.tint, border: COLOR.intelligence.border, glow: COLOR.intelligence.text, label: "Body Recomposition" };
      default:
        return { bg: "bg-white/5", border: BORDER.default, glow: TEXT.tertiary, label: "Maintain Weight" };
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
  // This is a signal layer only. Per-day nutrition aggregation, the
  // weekly weight-trend delta, and target-recalibration intelligence
  // are sourced from the shared recoveryEngine (computeRecoveryData /
  // computeAdaptiveTargetReview) — no physiology is recomputed here.
  // ============================================================
  const dashboardSignal = React.useMemo(() => {
    const now = Date.now();
    const msPerDay = 24 * 60 * 60 * 1000;
    const sevenDaysAgo = now - 7 * msPerDay;

    // Rolling 7-day window (sleep-day coverage for the data-confidence calc)
    const recentSleep = sleepLogs.filter(s => s.timestamp > sevenDaysAgo);

    const targetCals: number = metrics.targetCalories;
    const targetPro: number = metrics.macros.protein.grams;
    const strategy: string = metrics.recommendedStrategy;

    // Shared recovery/adherence engine — single source of truth for
    // per-day nutrition aggregation and the weekly weight-trend delta.
    const recoveryData = computeRecoveryData({
      foodLogs,
      sleepLogs,
      weightLogs,
      currentTime: now,
      targetCals,
      targetPro,
      targetCarbs: metrics.macros.carbs.grams,
      targetFats: metrics.macros.fats.grams,
      strategy,
      bodyweightFallback: initialAnswers.weight,
    });

    const { calsByDay, proByDay, weeklyWeightDelta } = recoveryData;

    const sleepDays = new Set(recentSleep.map(s => getAdherenceDateStr(s.timestamp)));
    const foodDays = new Set(calsByDay.keys());
    const allLoggedDays = new Set([...sleepDays, ...foodDays]);

    // Data confidence is a SEPARATE data-coverage indicator (proportion of the
    // last 7 days with BOTH sleep and nutrition logged) shown on the "Data
    // Signal" card. It is intentionally NOT used for calibration gating.
    const fullyLoggedDays = Array.from(sleepDays).filter(d => foodDays.has(d)).length;
    const dataConfidencePct = Math.min(100, Math.round((fullyLoggedDays / 7) * 100));

    type ColorKey = 'zinc' | 'amber' | 'red' | 'indigo' | 'emerald';
    type SignalKey = 'nodata' | 'protein' | 'calories' | 'weight' | 'consistency' | 'momentum';
    const makeSignal = (
      signal: SignalKey, headline: string, body: string,
      urgent: boolean, colorKey: ColorKey
    ) => ({ signal, headline, body, urgent, colorKey, dataConfidencePct });

    // ── P0: No data ──────────────────────────────────────────
    if (allLoggedDays.size === 0) {
      return makeSignal(
        'nodata',
        'Start logging to unlock live insights',
        'Log your first meal or sleep entry and the dashboard will start surfacing personalised signals.',
        false, 'zinc'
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

    // ── P4.5: Adaptive Target Review — calorie/weight-trend target
    // recalibration (recoveryEngine.computeAdaptiveTargetReview). Covers
    // cases P4 does not: fat loss stalled despite high adherence, or bulk
    // progress slower than expected. P4 always wins priority — if P4
    // returned above, this is never reached. GREEN/GRAY are no-ops so
    // P0/P5 retain ownership of "all clear" and low-data messaging.
    const review = computeAdaptiveTargetReview(recoveryData, strategy, targetCals);
    if (review.severity === 'RED' || review.severity === 'AMBER') {
      return makeSignal(
        'calories',
        review.verdict,
        review.reasonText,
        true,
        review.severity === 'RED' ? 'red' : 'amber'
      );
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
      title: "Physique Profile",
      summary: "Overview of your current physique.",
      icon: <Activity className="w-4 h-4" />,
      content: `${classification ? getQuadrantLabel(classification.quadrant) : "Physique Profile"}\n\n${classification ? describePhysiqueQuadrant(classification) : ""}`,
    },
    {
      id: "blueprint",
      title: "Performance Plan",
      summary: "Your current starting point and potential.",
      icon: <Scale className="w-4 h-4" />,
      content: classification
        ? `${briefing.biologicalContext}\n\n${getCompositionGuidance(classification.quadrant)}\n\n${getCompositionPriority(classification.quadrant)}`
        : briefing.biologicalContext,
    },
    {
      id: "strategy",
      title: "Training Strategy",
      summary: "Strategic recommendations and protocol.",
      icon: <CheckCircle className="w-4 h-4" />,
      content: briefing.scienceBasedRecommendations?.map((rec: string) => `• ${rec}`).join("\n\n") || "Creating your exact training and nutrition plan...",
    }
  ];

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return "Good morning";
    if (hour >= 12 && hour < 17) return "Good afternoon";
    return "Good evening";
  };

  return (
    <div id="results-dashboard-container" onScroll={onScroll} className={`flex flex-col h-full ${BACKGROUND.canvas} text-zinc-100 no-scrollbar ${FONT.body} relative overflow-y-auto`}>

      {/* Background Ambient Moving Gradients */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] ambient-blob-1 opacity-50" />
      </div>

      <div className={`${LAYOUT.screenGutter} space-y-6 relative z-10`} style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>

        {/* Personalized Greeting */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="pt-2 pb-2"
        >
          <h1 className={`${TYPE.heading.title} sm:text-3xl`}>
            {getGreeting()}{initialAnswers.firstName ? `, ${initialAnswers.firstName}` : ''}.
          </h1>
          <p className={`${FONT.body} text-sm ${TEXT.tertiary} mt-2`}>
            Your live training and recovery intelligence.
          </p>
        </motion.div>



        {/* HERO BLOCK: CORE PHY-STRATEGY */}
        <div className={`${CARD_RADIUS} bg-gradient-to-br from-zinc-900 via-zinc-950 to-black border ${BORDER.default} overflow-hidden relative edge-illumination`}>
          <div className={`${LAYOUT.screenGutter} relative z-10 space-y-4`}>

            <div className="flex justify-between items-start">
              <span className={`${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.secondary}`}>Vaelor Recommended Protocol</span>
              <span className={`${FONT.body} text-[9px] uppercase tracking-[0.08em] px-1.5 py-[1px] ${RADIUS.full} ${colors.bg} ${colors.glow} border ${colors.border}`}>
                {colors.label}
              </span>
            </div>

            <div>
              <span className={TYPE.label}>Daily Calorie Target</span>
              <h1 className={`${FONT.display} text-4xl font-bold tracking-tight ${TEXT.primary} mt-1`}>
                <AnimatedCounter value={metrics.targetCalories} /> <span className={`${TYPE.label}`}>kcal/day</span>
              </h1>
            </div>

            <div className={`grid grid-cols-2 gap-4 border-t ${BORDER.hairline} pt-3`}>
              <div className="min-w-0">
                <span className={`${TYPE.label} whitespace-nowrap`}>Weekly Scale</span>
                <span className={`${FONT.display} text-xl font-semibold tracking-tight ${TEXT.primary} block mt-1 truncate`}>
                  {metrics.recommendedStrategy === "Cut" ? "Lose 0.5–1%" :
                   metrics.recommendedStrategy === "Lean Bulk" ? "Gain ≤0.25%" :
                   "Maintain ±0.5 lbs"}
                </span>
              </div>
              <div className="min-w-0">
                <span className={`${TYPE.label} whitespace-nowrap`}>Estimated Timeline</span>
                <span className={`${FONT.display} text-xl font-semibold tracking-tight ${TEXT.primary} block mt-1 truncate`}>
                  {initialAnswers.targetTimeline || "12 Weeks"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* BENTO GRID: DIAGNOSTICS */}
        <div className="grid grid-cols-2 gap-3">

          {/* TDEE */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col justify-between aspect-square hover:bg-white/[0.04] hover:border-white/10 transition-all duration-500 relative group`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tr from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className={`flex justify-between items-center ${TEXT.tertiary} relative z-10`}>
              <Flame className="w-4 h-4 text-white" />
              <span className={TYPE.label}>TDEE Score</span>
            </div>
            <div className="space-y-1">
              <span className={`block ${TYPE.label}`}>Maintain Base</span>
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary}`}><AnimatedCounter value={metrics.tdee} /></span>
              <span className={`${TYPE.body.secondary} block`}>Kcal required daily</span>
            </div>
          </motion.div>

          {/* FFMI Level */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col justify-between aspect-square hover:bg-white/[0.04] hover:border-white/10 transition-all duration-500 relative group`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-br from-indigo-500/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className={`flex justify-between items-center ${TEXT.tertiary} relative z-10`}>
              <Dumbbell className="w-4 h-4 text-white" />
              <span className={TYPE.label}>Muscle Score</span>
            </div>
            <div className="space-y-1 mt-2">
              <span className={`block ${TYPE.label}`}>FFMI Level</span>
              <div className="flex items-baseline gap-1">
                <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary}`}><AnimatedCounter value={metrics.ffmi} isDecimal /></span>
                <span className={`${TYPE.body.secondary}`}>Adj: <AnimatedCounter value={metrics.adjustedFfmi} isDecimal /></span>
              </div>
              <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${COLOR.success.text} block truncate`}>
                {metrics.ffmiCategory}
              </span>
            </div>
          </motion.div>

          {/* BMI Diagnostic */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col justify-between aspect-square hover:bg-white/[0.04] hover:border-white/10 transition-all duration-500 relative group`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-bl from-indigo-500/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className={`flex justify-between items-center ${TEXT.tertiary} relative z-10`}>
              <Scale className="w-4 h-4 text-white" />
              <span className={TYPE.label}>Mass Index</span>
            </div>
            <div className="space-y-1 mt-2">
              <span className={`block ${TYPE.label}`}>BMI Reading</span>
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary}`}><AnimatedCounter value={metrics.bmi} isDecimal /></span>
              <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${COLOR.intelligence.text} block truncate`}>
                {metrics.bmiCategory}
              </span>
            </div>
          </motion.div>

          {/* Recovery Readiness Capacity */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col justify-between aspect-square hover:bg-white/[0.04] hover:border-white/10 transition-all duration-500 relative group`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tl from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className={`flex justify-between items-center ${TEXT.tertiary} relative z-10`}>
              <Activity className="w-4 h-4 text-white" />
              <span className={TYPE.label}>Data Signal</span>
            </div>
            <div className="space-y-1 mt-2">
              <span className={`block ${TYPE.label}`}>Confidence</span>
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary}`}><AnimatedCounter value={dashboardSignal.dataConfidencePct} />%</span>
              <div className={`w-full bg-white/5 h-1.5 ${RADIUS.full} overflow-hidden mt-1.5`}>
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${dashboardSignal.dataConfidencePct}%` }}
                  transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }}
                  className={`h-full bg-white ${RADIUS.full}`}
                />
              </div>
            </div>
          </motion.div>



        </div>

        {/* NUTRITION PLAN */}
        <div className="space-y-4">
          <div className="flex justify-between items-end">
            <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-white/[0.06] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_rgba(255,255,255,0.06)]`}>
              Nutrition Plan
            </span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className={`${LAYOUT.cardPadding} ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} space-y-4 edge-illumination relative group`}
          >
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-br from-indigo-500/[0.02] to-indigo-500/[0.04] opacity-0 group-hover:opacity-100 transition-opacity duration-1000 pointer-events-none`} />
            <div className="flex justify-between items-center relative z-10">
              <span className={TYPE.subheading}>Daily Macronutrients</span>
              <span className={TYPE.body.secondary}>Target Protein: {metrics.proteinRecommendation}g</span>
            </div>

            {/* Stacked Macronutrient Percentage Indicator Bar */}
            <div className={`h-3 w-full bg-white/5 ${RADIUS.full} overflow-hidden flex`}>
              <div
                className="bg-zinc-200 h-full transition-all duration-300"
                style={{ width: `${metrics.macros.protein.percentage}%` }}
                title={`Protein: ${metrics.macros.protein.percentage}%`}
              />
              <div
                className="bg-indigo-500/50 h-full transition-all duration-300"
                style={{ width: `${metrics.macros.carbs.percentage}%` }}
                title={`Carbohydrates: ${metrics.macros.carbs.percentage}%`}
              />
              <div
                className="bg-indigo-500/25 h-full transition-all duration-300"
                style={{ width: `${metrics.macros.fats.percentage}%` }}
                title={`Fats: ${metrics.macros.fats.percentage}%`}
              />
            </div>

            {/* Detailed Breakdown Legend */}
            <div className="grid grid-cols-3 gap-2 mt-2">

              {/* Protein */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 ${RADIUS.full} bg-zinc-200`} />
                  <span className={TYPE.label}>Protein</span>
                </div>
                <div className={`${FONT.body} text-base font-semibold ${TEXT.primary} tracking-tight`}><AnimatedCounter value={metrics.macros.protein.grams} />g</div>
                <div className={TYPE.body.secondary}><AnimatedCounter value={metrics.macros.protein.percentage} />% • <AnimatedCounter value={metrics.macros.protein.calories} /> kcal</div>
              </div>

              {/* Carbs */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 ${RADIUS.full} bg-indigo-500/50`} />
                  <span className={TYPE.label}>Carbs</span>
                </div>
                <div className={`${FONT.body} text-base font-semibold ${TEXT.primary} tracking-tight`}><AnimatedCounter value={metrics.macros.carbs.grams} />g</div>
                <div className={TYPE.body.secondary}><AnimatedCounter value={metrics.macros.carbs.percentage} />% • <AnimatedCounter value={metrics.macros.carbs.calories} /> kcal</div>
              </div>

              {/* Fats */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 ${RADIUS.full} bg-indigo-500/25`} />
                  <span className={TYPE.label}>Fats</span>
                </div>
                <div className={`${FONT.body} text-base font-semibold ${TEXT.primary} tracking-tight`}><AnimatedCounter value={metrics.macros.fats.grams} />g</div>
                <div className={TYPE.body.secondary}><AnimatedCounter value={metrics.macros.fats.percentage} />% • <AnimatedCounter value={metrics.macros.fats.calories} /> kcal</div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* SANDBOX SECTION: THE INTERACTIVE TUNING PANEL */}
        <div ref={sandboxRef} className={`border ${BORDER.hairline} ${CARD_RADIUS} overflow-hidden ${BACKGROUND.surface} shadow-[inset_0_1px_rgba(255,255,255,0.02)] relative group`}>
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/[0.08] to-indigo-500/[0.04] pointer-events-none" />
          <button
            onClick={() => setShowSandbox(!showSandbox)}
            className={`w-full flex justify-between items-center ${LAYOUT.cardPaddingCompact} text-left ${SURFACE.default} hover:bg-white/[0.08] transition-colors duration-200 relative z-10`}
          >
            <div className="flex items-center gap-2">
              <Sliders className={`w-4 h-4 ${COLOR.intelligence.text}`} />
              <div className="space-y-1">
                <span className={`${FONT.body} text-xs uppercase font-semibold tracking-[0.08em] ${TEXT.primary}`}>Biomechanical Sandbox</span>
                <p className={TYPE.body.secondary}>Tune variables to simulate target physiques</p>
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 ${TEXT.tertiary} transition-transform duration-200 ${showSandbox ? 'rotate-180' : ''}`} />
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
              <div className={`${LAYOUT.cardPaddingCompact} border-t ${BORDER.hairline} space-y-5 bg-black/40 relative z-10`}>

              {/* Sandbox Body Fat */}
              <div className="space-y-2">
                <div className={`flex justify-between ${FONT.body} text-xs`}>
                  <span className={`${TEXT.secondary} font-medium`}>Estimated Body Fat</span>
                  <span className={`${TEXT.primary} font-semibold`}>{formatPercentage(initialAnswers.bodyFatPercentage)}</span>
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
                <div className={`flex justify-between ${FONT.body} text-xs`}>
                  <span className={`${TEXT.secondary} font-medium`}>SYSTEMATIC MASS TARGET</span>
                  <span className={`${TEXT.primary} font-semibold`}>{formatWeight(targetWeight)}</span>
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
                <span className={`${TYPE.label} block mb-2`}>Mechanical Workload Volume</span>
                <div className={`grid grid-cols-2 gap-2 ${FONT.body} text-xs`}>
                  {["Sedentary", "Moderately Active", "Very Active", "Extra Active"].map((act) => (
                    <button
                      key={act}
                      onClick={() => {
                        onUpdateAnswers({ activityLevel: act as any });
                      }}
                      className={`p-2 ${RADIUS.md} border text-center transition-all ${
                        initialAnswers.activityLevel === act
                          ? "bg-zinc-100 border-white text-black font-bold"
                          : `bg-zinc-900/20 ${BORDER.strong} text-zinc-200 font-semibold hover:border-white/40 hover:text-white`
                      }`}
                    >
                      {act}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sandbox Goal */}
              <div className="space-y-1 pt-1">
                <span className={`${TYPE.label} block mb-2`}>Biological Vector Focus</span>
                <div className={`grid grid-cols-3 gap-2 ${FONT.body} text-xs`}>
                  {["Fat Loss", "Muscle Gain", "Recomp"].map((vl) => (
                    <button
                      key={vl}
                      onClick={() => {
                        onUpdateAnswers({ goal: vl as any });
                      }}
                      className={`p-2 ${RADIUS.md} border text-center transition-all ${
                        initialAnswers.goal === vl
                          ? "bg-zinc-100 border-white text-black font-bold"
                          : `bg-zinc-900/20 ${BORDER.strong} text-zinc-200 font-semibold hover:border-white/40 hover:text-white`
                      }`}
                    >
                      {vl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sandbox Training Experience */}
              <div className="space-y-1 pt-1">
                <span className={`${TYPE.label} block mb-2`}>Training Experience</span>
                <div className={`grid grid-cols-2 gap-2 ${FONT.body} text-xs`}>
                  {["0–1 Years", "1–2 Years", "2–4 Years", "4+ Years"].map((exp) => (
                    <button
                      key={exp}
                      onClick={() => {
                        onUpdateAnswers({ trainingExperience: exp as any });
                      }}
                      className={`p-2 ${RADIUS.md} border text-center transition-all ${
                        initialAnswers.trainingExperience === exp
                          ? "bg-zinc-100 border-white text-black font-bold"
                          : `bg-zinc-900/20 ${BORDER.strong} text-zinc-200 font-semibold hover:border-white/40 hover:text-white`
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
          <div className="flex justify-between items-end">
            <span className={`inline-flex items-center ${RADIUS.full} border border-white/20 bg-white/[0.06] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] text-white shadow-[0_0_20px_rgba(255,255,255,0.1)]`}>
              Physique Intelligence Briefing
            </span>
          </div>

          <div className="flex flex-col gap-2 relative z-20">
            {intelligenceCards.map((card, index) => (
              <motion.button
                key={card.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1], delay: 0.6 + index * 0.07 }}
                onClick={() => setSelectedAnalysisItem(card.id)}
                className={`flex items-center gap-4 w-full h-20 ${SURFACE.default} hover:bg-white/5 border ${BORDER.default} hover:border-white/20 ${CARD_RADIUS} p-4 text-left active:scale-[0.985] transition-all duration-150 relative group`}
              >
                <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-r from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`} />
                
                {/* Icon badge */}
                <div className={`w-10 h-10 ${RADIUS.md} bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0 text-white relative z-10`}>
                  {React.cloneElement(card.icon as React.ReactElement<any>, { className: "w-5 h-5 text-white" })}
                </div>

                {/* Text */}
                <div className="flex flex-col gap-0.5 flex-1 min-w-0 relative z-10">
                  <span className={`text-sm font-semibold ${TEXT.primary} leading-snug tracking-wide`}>
                    {card.title}
                  </span>
                  <span className={`text-xs ${TEXT.tertiary} leading-snug`}>
                    {card.summary}
                  </span>
                </div>

                {/* Arrow */}
                <ArrowRight className={`w-4 h-4 ${TEXT.tertiary} shrink-0 relative z-10 group-hover:translate-x-0.5 transition-transform duration-150`} />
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
              className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} shadow-2xl flex flex-col pt-2`}
              style={{ pointerEvents: "auto" }}
            >
                <div className={`absolute inset-0 bg-gradient-to-t from-zinc-800/[0.05] to-transparent pointer-events-none ${CARD_RADIUS}`} />
                <div className={`shrink-0 ${BACKGROUND.surface} pt-3 px-5 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10 rounded-t-2xl`}>
                  <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
                    {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.icon}
                    <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                      {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.title}
                    </h3>
                  </div>
                  <button
                    onClick={() => setSelectedAnalysisItem(null)}
                    className={`p-1.5 ${RADIUS.full} bg-white/5 hover:bg-white/10 ${TEXT.tertiary} transition-colors`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 flex-1 overflow-y-auto no-scrollbar relative z-20">
                  <div className={`${TYPE.body.base} space-y-4`}>
                     <div className="opacity-100 relative z-20">
                        {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.content.split('\n').map((paragraph: string, idx: number) => {
                            if (selectedAnalysisItem === "body-analysis" && idx === 0) {
                              return (
                                <h2 key={idx} className="text-xl md:text-2xl font-bold text-white mb-6 tracking-tight block">
                                  {paragraph}
                                </h2>
                              );
                            }
                            return (
                              <p key={idx} className={`${TYPE.body.base} mb-4`}>
                                {paragraph}
                              </p>
                            );
                        })}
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
              className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} shadow-2xl flex flex-col pt-2`}
            >
                <div className={`absolute inset-0 bg-gradient-to-t from-zinc-800/[0.05] to-transparent pointer-events-none ${CARD_RADIUS}`} />
                <div className={`shrink-0 ${BACKGROUND.surface} pt-3 px-5 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10 rounded-t-2xl`}>
                  <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
                    {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.icon}
                    <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                      {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.title}
                    </h3>
                  </div>
                  <button
                    onClick={() => setSelectedAnalysisItem(null)}
                    className={`p-1.5 ${RADIUS.full} bg-white/5 hover:bg-white/10 ${TEXT.tertiary} transition-colors`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 flex-1 overflow-y-auto no-scrollbar relative z-20">
                  <div className={`${TYPE.body.base} space-y-4`}>
                     <div className="opacity-100 relative z-20">
                        {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.content.split('\n').map((paragraph: string, idx: number) => (
                            <p key={idx} className={`${TYPE.body.base} mb-4`}>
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
