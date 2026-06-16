import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, animate, AnimatePresence, useMotionValue, useTransform } from "motion/react";
import {
  Dumbbell, Activity, Flame, Scale, Target,
  Sliders, ChevronDown, CheckCircle, X, ArrowRight
} from "lucide-react";
import { OnboardingAnswers } from "../types";
import { generatePhysiqueReportFallback } from "../utils/bioCalculators";
import { describePhysiqueQuadrant } from "../utils/physiqueNarratives";
import { formatWeight, formatPercentage } from "../utils/formatters";
import { TYPE, FONT } from "../styles/typography";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { LAYOUT } from "../styles/spacing";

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
}

export default function ResultsDashboard({
  initialAnswers,
  onReset: _onReset,
  onScroll,
  onUpdateAnswers,
  biomechanics,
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

  // Quadrant-driven closing note for the "Why This Plan" section of the
  // Performance Plan modal. Describes which side of the plan the user is
  // most likely to notice — does not reference answers.goal,
  // recommendedStrategy, targetCalories, timeline, experience, or frustration.
  const getPlanFocusNote = (quadrant: string) => {
    switch (quadrant) {
      case "LowMuscleLowFat":
        return "Given your current composition, the muscle-building side of this plan is where you're likely to see the most change.";
      case "LowMuscleHighFat":
        return "Given your current composition, both the fat-loss and muscle-building sides of this plan are likely to be relevant as you progress.";
      case "HighMuscleLowFat":
        return "Given your current composition, this plan is likely to feel more like refinement than a major shift in either direction.";
      case "HighMuscleHighFat":
        return "Given your current composition, the fat-loss side of this plan is where you're likely to see the most change.";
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
  const [showBfRangeModal, setShowBfRangeModal] = useState(false);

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

  // Ambient gradient applied to all four bento metric tiles — mirrors the hero
  // "Current Protocol" card's bg-gradient-to-br from-zinc-900 via-zinc-950 to-black
  // treatment but replaces zinc-900 with indigo-950/30, giving a faint cool
  // blue-purple anchor at the top-left while keeping the tile predominantly black.
  // Held at /30 (authorized ceiling /35) so tiles gain depth without competing
  // with the hero card, whose opaque zinc-900 start stays the dominant anchor.
  const TILE_AMBIENT_GRADIENT = 'bg-gradient-to-br from-indigo-950/30 via-zinc-950 to-black';

  // Target BF Range — derived directly from existing calculatePhysiqueCore()
  // output (idealBodyFatRange) and onboarding answers. No new calculations.
  const idealBodyFatRange = metrics.idealBodyFatRange;
  const currentBodyFat = initialAnswers.bodyFatPercentage;
  const bfDifferenceText =
    currentBodyFat > idealBodyFatRange.max
      ? `${currentBodyFat - idealBodyFatRange.max}% above target range`
      : currentBodyFat < idealBodyFatRange.min
      ? `${idealBodyFatRange.min - currentBodyFat}% below target range`
      : "Within target range";

  const dynamicBriefing = React.useMemo(() => {
    const simulatedAnswers = { ...initialAnswers, weight: targetWeight };
    return generatePhysiqueReportFallback(simulatedAnswers, metrics);
  }, [initialAnswers, targetWeight, metrics]);

  const briefing = dynamicBriefing;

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
        ? `${initialAnswers.goal}\n\n${describePhysiqueQuadrant(classification)}\n\nWhy This Plan\n\nBecause you're working toward ${initialAnswers.goal}, your plan is set to ${colors.label} at ${metrics.targetCalories} kcal/day. ${getPlanFocusNote(classification.quadrant)}`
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

  // Target Body Fat Range modal — structured label/value sections, defined once
  // and reused across the portal / fallback render targets below.
  const bfRangeModalContent = (
    <AnimatePresence>
      {showBfRangeModal && (
        <motion.div
          key="bf-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          onClick={() => setShowBfRangeModal(false)}
          className="fixed inset-0 z-[100] bg-black/80 transition-opacity"
          style={{ pointerEvents: "auto" }}
        />
      )}
      {showBfRangeModal && (
        <motion.div
          key="bf-modal-content"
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
              <Target className="w-4 h-4" />
              <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                Target Body Fat Range
              </h3>
            </div>
            <button
              onClick={() => setShowBfRangeModal(false)}
              className={`p-1.5 ${RADIUS.full} bg-white/5 hover:bg-white/10 ${TEXT.tertiary} transition-colors`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 flex-1 overflow-y-auto no-scrollbar relative z-20">
            <div className="grid grid-cols-2 gap-3">
              <div className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                <span className={TYPE.label}>Current Body Fat</span>
                <span className={`block mt-1 text-2xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary}`}>{currentBodyFat}%</span>
              </div>
              <div className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                <span className={TYPE.label}>Target Range</span>
                <span className={`block mt-1 text-2xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary}`}>{idealBodyFatRange.min}-{idealBodyFatRange.max}%</span>
              </div>
              <div className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                <span className={TYPE.label}>Difference</span>
                <span className={`block mt-1 ${TYPE.body.emphasis}`}>{bfDifferenceText}</span>
              </div>
              <div className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                <span className={TYPE.label}>Physique Style</span>
                <span className={`block mt-1 ${TYPE.body.emphasis}`}>{initialAnswers.desiredPhysiqueStyle}</span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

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
              <span className={`${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.secondary}`}>Current Protocol</span>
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
            <div className={`absolute inset-0 ${CARD_RADIUS} ${TILE_AMBIENT_GRADIENT} pointer-events-none`} />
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
            <div className={`absolute inset-0 ${CARD_RADIUS} ${TILE_AMBIENT_GRADIENT} pointer-events-none`} />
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
            <div className={`absolute inset-0 ${CARD_RADIUS} ${TILE_AMBIENT_GRADIENT} pointer-events-none`} />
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

          {/* Target BF Range */}
          <motion.button
            type="button"
            onClick={() => setShowBfRangeModal(true)}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.subtle} border ${BORDER.hairline} flex flex-col justify-between aspect-square hover:bg-white/[0.04] hover:border-white/10 transition-all duration-500 relative group text-left w-full active:scale-[0.99]`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} ${TILE_AMBIENT_GRADIENT} pointer-events-none`} />
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tl from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className={`flex justify-between items-center ${TEXT.tertiary} relative z-10`}>
              <Target className="w-4 h-4 text-white" />
              <span className={TYPE.label}>Body Fat Range</span>
            </div>
            <div className="space-y-1 mt-2">
              <span className={`block ${TYPE.label}`}>Target</span>
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary}`}>
                {idealBodyFatRange.min}-{idealBodyFatRange.max}%
              </span>
              <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>
                Current: {currentBodyFat}%
              </span>
            </div>
          </motion.button>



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
                            if ((selectedAnalysisItem === "body-analysis" && idx === 0) ||
                                (selectedAnalysisItem === "blueprint" && (idx === 0 || paragraph === "Why This Plan"))) {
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
                        {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.content.split('\n').map((paragraph: string, idx: number) => {
                            if ((selectedAnalysisItem === "body-analysis" && idx === 0) ||
                                (selectedAnalysisItem === "blueprint" && (idx === 0 || paragraph === "Why This Plan"))) {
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
        </AnimatePresence>
      )}

      {/* Target Body Fat Range Modal */}
      {document.getElementById("vaelor-modal-root")
        ? createPortal(bfRangeModalContent, document.getElementById("vaelor-modal-root")!)
        : bfRangeModalContent}
    </div>
  );
}
