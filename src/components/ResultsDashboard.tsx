import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, animate, AnimatePresence, useMotionValue, useTransform } from "motion/react";
import {
  Dumbbell, Activity, Flame, Scale, Target,
  Sliders, ChevronDown, CheckCircle, X, ArrowRight, Info,
  Calendar, ChevronRight
} from "lucide-react";
import { OnboardingAnswers, FoodLog } from "../types";
import { generatePhysiqueReportFallback, runPhysiqueCore, calculateSuggestedTargetWeight } from "../utils/bioCalculators";
import { describePhysiqueQuadrant } from "../utils/physiqueNarratives";
import { formatWeight, formatPercentage } from "../utils/formatters";
import { isLogOnAdherenceDay } from "../utils/timeTracker";
import { TYPE, FONT } from "../styles/typography";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { badge } from "../styles/badges";
import { LAYOUT } from "../styles/spacing";
import { ELEVATION, BACKDROP } from "../styles/elevation";

/**
 * Goals the Biomechanical Sandbox currently offers — the four values in
 * PhysiqueGoal. Accounts onboarded before "Aesthetic Physique" was retired still
 * carry that value on their saved profile (it's valid data; bioCalculators.ts has
 * an explicit fallback branch for it), so it matches none of these and the
 * selector used to render with NOTHING selected. See LEGACY handling below.
 */
const SANDBOX_GOALS = ["Fat Loss", "Muscle Gain", "Recomp", "Athletic Performance"] as const;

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
  foodLogs?: FoodLog[];
}

export default function ResultsDashboard({
  initialAnswers,
  onReset: _onReset,
  onScroll,
  onUpdateAnswers,
  biomechanics,
  foodLogs = [],
}: ResultsDashboardProps) {
  // Single Source of Truth from global app state
  const metrics = biomechanics;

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
  // Biomechanical Sandbox = a live simulation that auto-saves. Edits accumulate in a
  // local draft for instant visual feedback, then commit to the real profile via a
  // debounced effect (below) a short pause after the last change — so a slider drag
  // collapses into a single write instead of committing on every tick.
  const [sandboxDraft, setSandboxDraft] = useState<Partial<OnboardingAnswers> | null>(null);
  const [sandboxSaved, setSandboxSaved] = useState(false);
  const draftAnswers: OnboardingAnswers = { ...initialAnswers, ...(sandboxDraft ?? {}) };
  const draftMetrics = React.useMemo(
    () => runPhysiqueCore({ ...initialAnswers, ...(sandboxDraft ?? {}) }),
    [initialAnswers, sandboxDraft]
  );
  // True for a profile still carrying a retired goal (e.g. "Aesthetic Physique").
  // Cast to string[] so this keeps working if PhysiqueGoal changes again.
  const hasLegacyGoal = !(SANDBOX_GOALS as readonly string[]).includes(draftAnswers.goal);
  const hasSandboxChanges = sandboxDraft !== null && Object.keys(sandboxDraft).length > 0;
  const setDraft = (patch: Partial<OnboardingAnswers>) =>
    setSandboxDraft(prev => ({ ...(prev ?? {}), ...patch }));

  useEffect(() => {
    if (!sandboxDraft || Object.keys(sandboxDraft).length === 0) return;
    const commitTimer = setTimeout(() => {
      onUpdateAnswers(sandboxDraft);
      setSandboxDraft(null);
      setSandboxSaved(true);
    }, 600);
    return () => clearTimeout(commitTimer);
  }, [sandboxDraft, onUpdateAnswers]);

  useEffect(() => {
    if (!sandboxSaved) return;
    const clearTimer = setTimeout(() => setSandboxSaved(false), 1500);
    return () => clearTimeout(clearTimer);
  }, [sandboxSaved]);
  // While actively previewing, the metric cards / hero / macro plan / detail modals
  // read from the SIMULATED values so the sandbox visibly "connects" to the rest of
  // the dashboard — without writing anything until Apply. Falls back to the real,
  // committed values the instant there's no active draft (hasSandboxChanges false).
  // Scope note: the separate "Physique Intelligence Briefing" narrative cards further
  // below run their own pre-existing target-weight projection and intentionally stay
  // on the real profile — they're a distinct feature, not part of this simulation.
  const displayMetrics = hasSandboxChanges ? draftMetrics : metrics;
  const displayAnswers = hasSandboxChanges ? draftAnswers : initialAnswers;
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
  const [showTimelineModal, setShowTimelineModal] = useState(false);
  const [massTargetMode, setMassTargetMode] = useState<"suggested" | "custom">("suggested");

  const TIMELINE_OPTIONS = [
    { label: "4 Weeks", subtitle: "Rapid sprint · Higher metabolic deficit/surplus" },
    { label: "8 Weeks", subtitle: "Focused phase · Balanced rate of change" },
    { label: "12 Weeks", subtitle: "Standard macrocycle · Recommended baseline" },
    { label: "16 Weeks", subtitle: "Sustainable recomp · Steady metabolic adaptation" },
  ];

  const handleSelectTimeline = (t: string) => {
    if (showSandbox) {
      setDraft({ targetTimeline: t });
    } else {
      onUpdateAnswers({ targetTimeline: t });
    }
    setShowTimelineModal(false);
  };

  // Shared expand/info system for the four diagnostic cards (TDEE, Muscle, Mass
  // Index, Body Fat Range). Extends the Body Fat Range modal that already existed
  // instead of forking a new pattern per card.
  type MetricKey = "tdee" | "muscle" | "massIndex" | "bodyFat";
  const [expandedMetric, setExpandedMetric] = useState<MetricKey | null>(null);
  const [infoMetric, setInfoMetric] = useState<MetricKey | null>(null);
  const openInfo = (key: MetricKey, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    setInfoMetric(key);
  };

  // Adherence-day clock tick — catches 4:30 AM rollover while dashboard is left open
  const [currentTime, setCurrentTime] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 300000);
    return () => clearInterval(interval);
  }, []);

  const dynamicBriefing = React.useMemo(() => {
    const simulatedAnswers = { ...displayAnswers };
    return generatePhysiqueReportFallback(simulatedAnswers, displayMetrics);
  }, [displayAnswers, displayMetrics]);

  // Today's Calorie Progress derived from canonical foodLogs and adherence day
  const todayConsumedCals = React.useMemo(() => {
    if (!foodLogs || foodLogs.length === 0) return 0;
    return foodLogs
      .filter((log) => isLogOnAdherenceDay(log, currentTime))
      .reduce((sum, log) => sum + log.calories, 0);
  }, [foodLogs, currentTime]);

  if (!metrics) {
    return (
      <div className={`flex h-full items-center justify-center ${BACKGROUND.canvas} ${FONT.body}`}>
        <span className={`${TYPE.label} animate-pulse`}>Preparing your dashboard</span>
      </div>
    );
  }

  // Map strategy values to DS v2 semantic color tokens (Cut=danger, Lean Bulk=success,
  // Recomp=intelligence, Maintain=neutral). Visual-only — strategy keys unchanged.
  const getStrategyColors = (strat: string) => {
    switch (strat) {
      case "Cut":
        return { bg: COLOR.danger.tint, border: COLOR.danger.border, glow: COLOR.danger.text, label: "Cut", variant: "danger" as const };
      case "Lean Bulk":
        return { bg: COLOR.success.tint, border: COLOR.success.border, glow: COLOR.success.text, label: "Lean Bulk", variant: "success" as const };
      case "Recomp":
        return { bg: COLOR.intelligence.tint, border: COLOR.intelligence.border, glow: COLOR.intelligence.text, label: "Recomp", variant: "intelligence" as const };
      default:
        return { bg: SURFACE.default, border: BORDER.default, glow: TEXT.tertiary, label: "Maintain", variant: "neutral" as const };
    }
  };

  // Sandbox-connected variants — used by the metric cards, hero card, detail modals,
  // and narrative cards, so tuning a variable visibly updates what the user is looking at.
  const displayClassification = displayMetrics?.classification;
  const displayColors = getStrategyColors(displayMetrics.recommendedStrategy);

  // Target BF Range — derived directly from existing calculatePhysiqueCore()
  // output (idealBodyFatRange) and onboarding answers. No new calculations.
  const idealBodyFatRange = displayMetrics.idealBodyFatRange;
  const currentBodyFat = displayAnswers.bodyFatPercentage;
  const bfDifferenceText =
    currentBodyFat > idealBodyFatRange.max
      ? `${currentBodyFat - idealBodyFatRange.max}% above target range`
      : currentBodyFat < idealBodyFatRange.min
      ? `${idealBodyFatRange.min - currentBodyFat}% below target range`
      : "Within target range";

  // Daily Adjustment — derived from existing tdee/targetCalories outputs, same
  // "difference" pattern as bfDifferenceText above. No new calculations.
  const tdeeDelta = Math.round(displayMetrics.targetCalories - displayMetrics.tdee);
  const tdeeAdjustmentText =
    tdeeDelta === 0 ? "None (Maintenance)" : tdeeDelta > 0 ? `+${tdeeDelta} kcal (Surplus)` : `${tdeeDelta} kcal (Deficit)`;

  const dailyTargetCals = Math.round(displayMetrics.targetCalories);
  const remainingCals = dailyTargetCals - todayConsumedCals;
  const caloriesRemainingText =
    remainingCals > 0
      ? `${remainingCals.toLocaleString()} left`
      : remainingCals === 0
      ? "on target"
      : `${Math.abs(remainingCals).toLocaleString()} over target`;

  // Systematic Mass Target calculations (Sandbox & Planning Readouts)
  const currWeight = draftAnswers.weight && draftAnswers.weight > 0 ? draftAnswers.weight : 70;
  const currHeight = draftAnswers.height && draftAnswers.height > 0 ? draftAnswers.height : 175;
  const suggestedWeight = calculateSuggestedTargetWeight(draftAnswers);
  const targetWeightVal = draftAnswers.targetWeight !== undefined && draftAnswers.targetWeight > 0
    ? draftAnswers.targetWeight
    : suggestedWeight;
  const deltaWeight = Number((targetWeightVal - currWeight).toFixed(1));

  let timelineWeeks = 12;
  const tlStr = (draftAnswers.targetTimeline || "12 Weeks").toLowerCase().trim();
  if (/\b(4\s*weeks?|1\s*months?)\b/.test(tlStr)) timelineWeeks = 4;
  else if (/\b(8\s*weeks?|2\s*months?)\b/.test(tlStr)) timelineWeeks = 8;
  else if (/\b(12\s*weeks?|3\s*months?)\b/.test(tlStr)) timelineWeeks = 12;
  else if (/\b(16\s*weeks?|4\s*months?)\b/.test(tlStr)) timelineWeeks = 16;
  else if (/\b(24\s*weeks?|6\s*months?)\b/.test(tlStr)) timelineWeeks = 24;
  else if (/\b(1\s*year|12\s*months?)\b/.test(tlStr)) timelineWeeks = 52;

  const weeklyPaceNum = timelineWeeks > 0 ? deltaWeight / timelineWeeks : 0;
  const weeklyPaceStr = deltaWeight === 0
    ? "0.0 kg/wk (Maintain)"
    : `${weeklyPaceNum > 0 ? "+" : ""}${weeklyPaceNum.toFixed(2)} kg/wk`;

  // Safe bounds: BMI 18.5 - 32.0 and +-30% of current weight
  const hM = currHeight / 100;
  const customMinWeight = Math.max(35, Math.round(Math.max(0.70 * currWeight, 18.5 * hM * hM)));
  const customMaxWeight = Math.min(250, Math.round(Math.min(1.30 * currWeight, 32.0 * hM * hM)));

  // Plain-English explanations for the info buttons. First-time-user copy —
  // no jargon, short bullet points.
  const METRIC_INFO: Record<MetricKey, { title: string; points: string[] }> = {
    tdee: {
      title: "What is TDEE Score?",
      points: [
        "This is the number of calories your body needs each day.",
        "It includes calories burned while resting, moving, and exercising.",
        "Vaelor uses this number to build your calorie target.",
        "Understanding this number helps you manage weight gain, fat loss, or maintenance.",
      ],
    },
    muscle: {
      title: "What is FFMI Level?",
      points: [
        "This score estimates how much muscle you carry relative to your body size.",
        "Higher values generally indicate more lean muscle mass.",
        "Muscle levels influence strength, performance, and physique development.",
        "Tracking this score helps you understand long-term progress.",
      ],
    },
    massIndex: {
      title: "What is BMI Reading?",
      points: [
        "This compares your body weight with your height.",
        "It helps identify whether your weight is within a healthy range.",
        "This number does not directly measure muscle or body fat.",
        "It should be viewed together with your other body metrics.",
      ],
    },
    bodyFat: {
      title: "What is Body Fat Range?",
      points: [
        "This shows your estimated body fat percentage.",
        "Vaelor compares your current level with your goal range.",
        "Different goals require different body fat ranges.",
        "Tracking this metric helps measure physique progress over time.",
      ],
    },
  };

  const metricDetails: Record<MetricKey, { title: string; icon: React.ReactNode; rows: { label: string; value: string; size?: "lg" }[] }> = {
    tdee: {
      title: "TDEE Breakdown",
      icon: <Flame className="w-4 h-4" />,
      rows: [
        { label: "Maintenance (TDEE)", value: `${Math.round(displayMetrics.tdee)} kcal` },
        { label: "Daily Target", value: `${Math.round(displayMetrics.targetCalories)} kcal` },
        { label: "Daily Adjustment", value: tdeeAdjustmentText },
        { label: "Activity Level", value: displayAnswers.activityLevel || "—" },
      ],
    },
    muscle: {
      title: "FFMI Level Detail",
      icon: <Dumbbell className="w-4 h-4" />,
      rows: [
        { label: "FFMI", value: displayMetrics.ffmi.toFixed(1) },
        { label: "Adjusted FFMI", value: displayMetrics.adjustedFfmi.toFixed(1) },
        { label: "Category", value: displayMetrics.ffmiCategory },
        { label: "Physique Type", value: displayClassification ? getQuadrantLabel(displayClassification.quadrant) : "—" },
      ],
    },
    massIndex: {
      title: "BMI Reading Detail",
      icon: <Scale className="w-4 h-4" />,
      rows: [
        { label: "BMI", value: displayMetrics.bmi.toFixed(1) },
        { label: "Category", value: displayMetrics.bmiCategory },
        { label: "Healthy Range", value: "18.5 – 24.9" },
        { label: "Current Weight", value: formatWeight(displayAnswers.weight) },
      ],
    },
    bodyFat: {
      title: "Target Body Fat Range",
      icon: <Target className="w-4 h-4" />,
      rows: [
        { label: "Current Body Fat", value: `${currentBodyFat}%`, size: "lg" },
        { label: "Target Range", value: `${idealBodyFatRange.min}-${idealBodyFatRange.max}%`, size: "lg" },
        { label: "Difference", value: bfDifferenceText },
        { label: "Physique Style", value: displayAnswers.desiredPhysiqueStyle },
      ],
    },
  };

  const briefing = dynamicBriefing;

  const intelligenceCards = [
    {
      id: "body-analysis",
      title: "Physique Profile",
      summary: "Overview of your current physique.",
      icon: <Activity className="w-4 h-4" />,
      content: `${displayClassification ? getQuadrantLabel(displayClassification.quadrant) : "Physique Profile"}\n\n${displayClassification ? describePhysiqueQuadrant(displayClassification) : ""}`,
    },
    {
      id: "blueprint",
      title: "Performance Plan",
      summary: "Your current starting point and potential.",
      icon: <Scale className="w-4 h-4" />,
      content: displayClassification
        ? `${displayAnswers.goal}\n\n${describePhysiqueQuadrant(displayClassification)}\n\nWhy This Plan\n\nBecause you're working toward ${displayAnswers.goal}, your plan is set to ${displayColors.label} at ${displayMetrics.targetCalories} kcal/day. ${getPlanFocusNote(displayClassification.quadrant)}`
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

  // Metric detail modal — structured label/value sections, generalized from the
  // Body Fat Range modal so TDEE, Muscle, and Mass Index reuse the same system.
  const metricDetailModalContent = (
    <AnimatePresence>
      {expandedMetric && (
        <motion.div
          key="metric-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          onClick={() => setExpandedMetric(null)}
          className={`fixed inset-0 z-[100] ${BACKDROP.scrim} transition-opacity`}
          style={{ pointerEvents: "auto" }}
        />
      )}
      {expandedMetric && (
        <motion.div
          key="metric-modal-content"
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col pt-2`}
          style={{ pointerEvents: "auto" }}
        >
          <div className={`absolute inset-0 bg-gradient-to-t from-[var(--modal-sheen)] to-transparent pointer-events-none ${CARD_RADIUS}`} />
          <div className={`shrink-0 ${BACKGROUND.surface} px-5 pt-4 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10 rounded-t-2xl`}>
            <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
              {metricDetails[expandedMetric].icon}
              <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                {metricDetails[expandedMetric].title}
              </h3>
            </div>
            <button
              onClick={() => setExpandedMetric(null)}
              className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 flex-1 overflow-y-auto no-scrollbar relative z-20">
            <div className="grid grid-cols-2 gap-3">
              {metricDetails[expandedMetric].rows.map((row) => (
                <div key={row.label} className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline}`}>
                  <span className={TYPE.label}>{row.label}</span>
                  <span className={`block mt-1 ${row.size === "lg" ? `text-2xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary}` : TYPE.body.emphasis}`}>
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            {expandedMetric === "bodyFat" && (
              <div className={`mt-4 pt-4 border-t ${BORDER.hairline} space-y-3`}>
                <div className={`flex justify-between items-center ${FONT.body} text-xs`}>
                  <span className={`${TEXT.secondary} font-medium tracking-wide uppercase`}>Adjust Current Body Fat</span>
                  <span className={`${TEXT.primary} font-semibold font-mono text-sm`}>{formatPercentage(currentBodyFat)}</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="45"
                  step="1"
                  value={currentBodyFat}
                  onChange={(e) => setDraft({ bodyFatPercentage: parseInt(e.target.value, 10) })}
                  className={`w-full h-1.5 ${RADIUS.sm} outline-none appearance-none ${SURFACE.default} border ${BORDER.hairline}`}
                  style={{ accentColor: "var(--slider-accent)" }}
                  aria-label="Adjust Current Body Fat"
                />
                <div className={`flex justify-between text-[11px] font-sans ${TEXT.disabled}`}>
                  <span>5% (Lean)</span>
                  <span>25%</span>
                  <span>45% (High)</span>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Info modal — plain-English explanation sheet shared by all four diagnostic
  // cards. Same bottom-sheet shell as the detail modal above, single paragraph.
  const metricInfoModalContent = (
    <AnimatePresence>
      {infoMetric && (
        <motion.div
          key="info-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          onClick={() => setInfoMetric(null)}
          className={`fixed inset-0 z-[100] ${BACKDROP.scrim} transition-opacity`}
          style={{ pointerEvents: "auto" }}
        />
      )}
      {infoMetric && (
        <motion.div
          key="info-modal-content"
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className={`fixed z-[110] bottom-0 left-0 right-0 m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col pt-2`}
          style={{ pointerEvents: "auto" }}
        >
          <div className={`absolute inset-0 bg-gradient-to-t from-[var(--modal-sheen)] to-transparent pointer-events-none ${CARD_RADIUS}`} />
          <div className={`shrink-0 ${BACKGROUND.surface} px-5 pt-4 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10 rounded-t-2xl`}>
            <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
              {metricDetails[infoMetric].icon}
              <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                {METRIC_INFO[infoMetric].title}
              </h3>
            </div>
            <button
              onClick={() => setInfoMetric(null)}
              className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 relative z-20">
            <ul className="space-y-2.5">
              {METRIC_INFO[infoMetric].points.map((point, idx) => (
                <li key={idx} className={`flex gap-2.5 ${TYPE.body.base}`}>
                  <span className={`shrink-0 ${TEXT.tertiary}`}>•</span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Target Timeline selector modal — interactive bottom sheet offering 4 active options.
  const timelineModalContent = (
    <AnimatePresence>
      {showTimelineModal && (
        <motion.div
          key="timeline-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          onClick={() => setShowTimelineModal(false)}
          className={`fixed inset-0 z-[100] ${BACKDROP.scrim} transition-opacity`}
          style={{ pointerEvents: "auto" }}
        />
      )}
      {showTimelineModal && (
        <motion.div
          key="timeline-modal-content"
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col pt-2`}
          style={{ pointerEvents: "auto" }}
        >
          <div className={`absolute inset-0 bg-gradient-to-t from-[var(--modal-sheen)] to-transparent pointer-events-none ${CARD_RADIUS}`} />
          <div className={`shrink-0 ${BACKGROUND.surface} px-5 pt-4 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10 rounded-t-2xl`}>
            <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
              <Calendar className="w-4 h-4" />
              <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                Select Target Timeline
              </h3>
            </div>
            <button
              onClick={() => setShowTimelineModal(false)}
              className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
              aria-label="Close timeline selector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 flex-1 overflow-y-auto no-scrollbar relative z-20 space-y-2.5">
            {TIMELINE_OPTIONS.map((opt) => {
              const isSelected = displayAnswers.targetTimeline === opt.label;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => handleSelectTimeline(opt.label)}
                  className={`w-full p-4 ${RADIUS.md} border text-left flex items-center justify-between transition-all ${
                    isSelected
                      ? `${SURFACE.hover} border-[var(--border-strong)] ${TEXT.primary}`
                      : `${SURFACE.subtle} border ${BORDER.hairline} hover:bg-[var(--surface-hover)] hover:${BORDER.strong}`
                  }`}
                >
                  <div className="space-y-0.5">
                    <span className={`${FONT.display} text-base font-semibold ${TEXT.primary} block`}>
                      {opt.label}
                    </span>
                    <span className={`${FONT.body} text-xs ${TEXT.secondary} block`}>
                      {opt.subtitle}
                    </span>
                  </div>
                  {isSelected && (
                    <span className={badge("intelligence")}>Active</span>
                  )}
                </button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  // Selected-analysis-item modal — bottom sheet for the three Physique
  // Breakdown cards (Physique Profile, Performance Plan, Training Strategy).
  // Defined once here (same pattern as metricDetailModalContent /
  // metricInfoModalContent above) and rendered through whichever of the
  // createPortal/fallback branches applies, instead of being duplicated
  // verbatim in both.
  const selectedAnalysisModalContent = (
    <AnimatePresence>
      {selectedAnalysisItem && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          onClick={() => setSelectedAnalysisItem(null)}
          className={`fixed inset-0 z-[100] ${BACKDROP.scrim} transition-opacity`}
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
          className={`fixed z-[110] bottom-0 left-0 right-0 max-h-[85vh] m-2 ${BACKGROUND.surface} border ${BORDER.default} ${CARD_RADIUS} ${ELEVATION.raised} flex flex-col pt-2`}
          style={{ pointerEvents: "auto" }}
        >
          <div className={`absolute inset-0 bg-gradient-to-t from-[var(--modal-sheen)] to-transparent pointer-events-none ${CARD_RADIUS}`} />
          <div className={`shrink-0 ${BACKGROUND.surface} px-5 pt-4 pb-3 border-b ${BORDER.hairline} flex justify-between items-center z-10 rounded-t-2xl`}>
            <div className={`flex items-center gap-2 ${TEXT.secondary}`}>
              {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.icon}
              <h3 className={`${FONT.body} text-sm uppercase tracking-[0.08em] font-semibold ${TEXT.primary}`}>
                {intelligenceCards.find(c => c.id === selectedAnalysisItem)?.title}
              </h3>
            </div>
            <button
              onClick={() => setSelectedAnalysisItem(null)}
              className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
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
                          <h2 key={idx} className={`text-xl md:text-2xl font-bold ${TEXT.primary} mb-6 tracking-tight block`}>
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
  );

  return (
    <div id="results-dashboard-container" onScroll={onScroll} className={`flex flex-col h-full ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative overflow-y-auto`}>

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
            Your live training and recovery data.
          </p>
        </motion.div>



        {/* Protocol + Diagnostics: stacked on mobile, side-by-side from tablet up */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 @[1280px]:grid-cols-5 gap-6">

        {/* HERO BLOCK: CORE PHY-STRATEGY */}
        <div className={`@[1280px]:col-span-2 ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} overflow-hidden relative`}>
          <div className={`${LAYOUT.screenGutter} relative z-10 space-y-4`}>

            <div className="flex justify-between items-start gap-2">
              <span className={`${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.secondary} shrink-0`}>Current Protocol</span>
              <span className={`${badge(displayColors.variant)} whitespace-nowrap shrink-0`}>
                {displayColors.label}
              </span>
            </div>

            <div>
              <span className={TYPE.label}>Daily Calorie Target</span>
              <h1 className={`${FONT.display} text-4xl font-bold tracking-tight ${TEXT.primary} mt-1`}>
                <AnimatedCounter value={displayMetrics.targetCalories} /> <span className={`${TYPE.label}`}>kcal/day</span>
              </h1>
              <div className="flex items-center gap-2 mt-2">
                <span className={`w-1.5 h-1.5 ${RADIUS.full} ${COLOR.success.solid} shrink-0`} />
                <span className={`text-xs ${COLOR.success.text} font-medium tracking-wide`}>
                  {todayConsumedCals.toLocaleString()} / {dailyTargetCals.toLocaleString()} kcal · {caloriesRemainingText}
                </span>
              </div>
            </div>

            <div className={`grid grid-cols-2 gap-4 border-t ${BORDER.hairline} pt-3`}>
              <div className="min-w-0">
                <span className={`${TYPE.label} whitespace-nowrap`}>Weekly Scale</span>
                <span className={`${TYPE.body.emphasis} block mt-1`}>
                  {displayMetrics.recommendedStrategy === "Cut" ? "Lose 0.5–1%" :
                   displayMetrics.recommendedStrategy === "Lean Bulk" ? "Gain ≤0.25%" :
                   "Maintain ±0.25 kg"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowTimelineModal(true)}
                className="min-w-0 text-left group transition-all"
                aria-label="Change target timeline"
              >
                <div className="flex items-center gap-1">
                  <span className={`${TYPE.label} whitespace-nowrap group-hover:${TEXT.primary} transition-colors`}>Target Timeline</span>
                  <ChevronRight className={`w-3 h-3 ${TEXT.tertiary} group-hover:${TEXT.primary} transition-transform group-hover:translate-x-0.5`} />
                </div>
                <span className={`${TYPE.body.emphasis} block mt-1 text-left`}>
                  {displayAnswers.targetTimeline || "12 Weeks"}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* BENTO GRID: DIAGNOSTICS */}
        <div className="@[1280px]:col-span-3 space-y-2">
          {hasSandboxChanges && (
            <div className={badge("warning")}>
              <span className={`w-1.5 h-1.5 ${RADIUS.full} ${COLOR.warning.solid} animate-pulse`} />
              Previewing simulated plan
            </div>
          )}
          <div className="grid grid-cols-2 @[1280px]:grid-cols-4 gap-3">

          {/* TDEE */}
          <motion.button
            type="button"
            onClick={() => setExpandedMetric("tdee")}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-all duration-500 relative group text-left w-full active:scale-[0.99] p-3.5`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tr from-[var(--card-sheen)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className="relative z-10 flex items-center gap-1.5">
              <Flame className={`w-4 h-4 ${TEXT.primary} shrink-0`} />
              <span className={`${TYPE.label} whitespace-nowrap block`}>TDEE Score</span>
            </div>
            <div className="relative z-10 space-y-1 mt-2">
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary} block`}><AnimatedCounter value={displayMetrics.tdee} /></span>
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>Maintenance</span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="What is TDEE Score?"
                  onClick={(e) => openInfo("tdee", e)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openInfo("tdee", e); }}
                  className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} hover:drop-shadow-[0_0_6px_var(--glow-white)] transition-all`}
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                </span>
              </div>
            </div>
          </motion.button>

          {/* FFMI Level */}
          <motion.button
            type="button"
            onClick={() => setExpandedMetric("muscle")}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-all duration-500 relative group text-left w-full active:scale-[0.99] p-3.5`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-br from-[var(--card-sheen-accent)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className="relative z-10 flex items-center gap-1.5">
              <Dumbbell className={`w-4 h-4 ${TEXT.primary} shrink-0`} />
              <span className={`${TYPE.label} whitespace-nowrap block`}>FFMI Level</span>
            </div>
            <div className="relative z-10 space-y-1 mt-2">
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary} block`}><AnimatedCounter value={displayMetrics.ffmi} isDecimal /></span>
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>
                  {displayMetrics.ffmiCategory}
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="What is FFMI Level?"
                  onClick={(e) => openInfo("muscle", e)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openInfo("muscle", e); }}
                  className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} hover:drop-shadow-[0_0_6px_var(--glow-white)] transition-all`}
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                </span>
              </div>
            </div>
          </motion.button>

          {/* BMI Diagnostic */}
          <motion.button
            type="button"
            onClick={() => setExpandedMetric("massIndex")}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-all duration-500 relative group text-left w-full active:scale-[0.99] p-3.5`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-bl from-[var(--card-sheen-accent)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className="relative z-10 flex items-center gap-1.5">
              <Scale className={`w-4 h-4 ${TEXT.primary} shrink-0`} />
              <span className={`${TYPE.label} whitespace-nowrap block`}>BMI Reading</span>
            </div>
            <div className="relative z-10 space-y-1 mt-2">
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary} block`}><AnimatedCounter value={displayMetrics.bmi} isDecimal /></span>
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>
                  {displayMetrics.bmiCategory}
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="What is BMI Reading?"
                  onClick={(e) => openInfo("massIndex", e)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openInfo("massIndex", e); }}
                  className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} hover:drop-shadow-[0_0_6px_var(--glow-white)] transition-all`}
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                </span>
              </div>
            </div>
          </motion.button>

          {/* Target BF Range */}
          <motion.button
            type="button"
            onClick={() => setExpandedMetric("bodyFat")}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className={`${LAYOUT.cardPaddingCompact} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} flex flex-col justify-between hover:bg-[var(--surface-hover)] hover:${BORDER.strong} transition-all duration-500 relative group text-left w-full active:scale-[0.99] p-3.5`}>
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-tl from-[var(--card-sheen)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none`} />
            <div className="relative z-10 flex items-center gap-1.5">
              <Target className={`w-4 h-4 ${TEXT.primary} shrink-0`} />
              <span className={`${TYPE.label} whitespace-nowrap block`}>Body Fat Range</span>
            </div>
            <div className="relative z-10 space-y-1 mt-2">
              <span className={`text-3xl md:text-4xl font-semibold ${FONT.display} tracking-tight ${TEXT.primary} block`}>
                {currentBodyFat}%
              </span>
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className={`${FONT.body} text-xs uppercase tracking-[0.08em] ${TEXT.primary} block truncate`}>
                  Target {idealBodyFatRange.min}-{idealBodyFatRange.max}%
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="What is Body Fat Range?"
                  onClick={(e) => openInfo("bodyFat", e)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") openInfo("bodyFat", e); }}
                  className={`inline-flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} hover:drop-shadow-[0_0_6px_var(--glow-white)] transition-all`}
                >
                  <Info className="w-3.5 h-3.5 shrink-0" />
                </span>
              </div>
            </div>
          </motion.button>

          </div>
        </div>

        </div>

        {/* SANDBOX SECTION: THE INTERACTIVE TUNING PANEL */}
        <div ref={sandboxRef} className={`border ${BORDER.hairline} ${CARD_RADIUS} overflow-hidden ${SURFACE.default} shadow-[inset_0_1px_var(--card-sheen)] relative group`}>
          <button
            onClick={() => setShowSandbox(!showSandbox)}
            className={`w-full flex justify-between items-center p-4 text-left ${SURFACE.default} hover:${SURFACE.hover} transition-colors duration-200 relative z-10`}
          >
            <div className="flex items-center gap-2">
              <Sliders className={`w-4 h-4 ${TEXT.primary}`} />
              <div className="space-y-1">
                <span className={`${FONT.body} text-xs uppercase font-semibold tracking-[0.08em] ${TEXT.primary}`}>Biomechanical Sandbox</span>
                <p className={`${FONT.body} text-xs ${TEXT.tertiary}`}>Tune variables to simulate target physiques</p>
              </div>
            </div>
            <ChevronDown className={`w-4 h-4 ${TEXT.primary} transition-transform duration-200 ${showSandbox ? 'rotate-180' : ''}`} />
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
              <div className={`${LAYOUT.cardPaddingCompact} border-t ${BORDER.hairline} space-y-5 ${SURFACE.default} relative z-10`}>

              {/* Sandbox Workout Frequency */}
              <div className="space-y-1">
                <span className={`${TYPE.label} block mb-2`}>WORKOUT FREQUENCY</span>
                <div className={`grid grid-cols-2 gap-2 ${FONT.body} text-xs`}>
                  {["1–2 DAYS/WEEK", "3–4 DAYS/WEEK", "5 DAYS/WEEK", "6–7 DAYS/WEEK"].map((act) => (
                    <button
                      key={act}
                      onClick={() => setDraft({ activityLevel: act as any })}
                      className={`p-2 ${RADIUS.md} border text-center transition-all ${
                        draftAnswers.activityLevel === act
                          ? `${SURFACE.hover} border-[var(--border-strong)] ${TEXT.primary} font-bold`
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-strong)] text-[var(--sandbox-chip-text)] font-semibold hover:border-[var(--sandbox-chip-hover-border)] hover:text-[var(--sandbox-chip-hover-text)]"
                      }`}
                    >
                      {act}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sandbox Goal — the four currently-offered goals, plus a read-only chip
                  for a retired goal still saved on the profile, so the user's actual
                  selection is always visible instead of nothing appearing selected. */}
              <div className="space-y-1 pt-1">
                <span className={`${TYPE.label} block mb-2`}>GOAL</span>
                <div className={`grid grid-cols-2 gap-2 ${FONT.body} text-xs`}>
                  {SANDBOX_GOALS.map((vl) => (
                    <button
                      key={vl}
                      onClick={() => setDraft({ goal: vl })}
                      className={`p-2 ${RADIUS.md} border text-center transition-all ${
                        draftAnswers.goal === vl
                          ? `${SURFACE.hover} border-[var(--border-strong)] ${TEXT.primary} font-bold`
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-strong)] text-[var(--sandbox-chip-text)] font-semibold hover:border-[var(--sandbox-chip-hover-border)] hover:text-[var(--sandbox-chip-hover-text)]"
                      }`}
                    >
                      {vl}
                    </button>
                  ))}
                  {hasLegacyGoal && (
                    // Shown as selected (it IS the saved value) but not re-selectable.
                    // Nothing is rewritten until the user picks a current goal above —
                    // their saved profile is never silently migrated underneath them.
                    <div
                      aria-disabled="true"
                      className={`p-2 ${RADIUS.md} border text-center ${SURFACE.hover} border-[var(--border-strong)] ${TEXT.primary} font-bold`}
                    >
                      {draftAnswers.goal} (legacy)
                    </div>
                  )}
                </div>
                {hasLegacyGoal && (
                  <p className={`${TYPE.body.secondary} pt-2`}>
                    This goal is no longer offered. Pick one above to update it — your plan keeps
                    working until you do.
                  </p>
                )}
              </div>

              {/* Sandbox Training Experience */}
              <div className="space-y-1 pt-1">
                <span className={`${TYPE.label} block mb-2`}>TRAINING EXPERIENCE</span>
                <div className={`grid grid-cols-2 gap-2 ${FONT.body} text-xs`}>
                  {["0–1 YEARS", "1–2 YEARS", "2–3 YEARS", "3+ YEARS"].map((exp) => (
                    <button
                      key={exp}
                      onClick={() => setDraft({ trainingExperience: exp as any })}
                      className={`p-2 ${RADIUS.md} border text-center transition-all ${
                        draftAnswers.trainingExperience === exp
                          ? `${SURFACE.hover} border-[var(--border-strong)] ${TEXT.primary} font-bold`
                          : "bg-[var(--sandbox-chip-bg)] border-[var(--border-strong)] text-[var(--sandbox-chip-text)] font-semibold hover:border-[var(--sandbox-chip-hover-border)] hover:text-[var(--sandbox-chip-hover-text)]"
                      }`}
                    >
                      {exp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Sandbox Systematic Mass Target */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className={`${TYPE.label} block`}>SYSTEMATIC MASS TARGET</span>
                  <div className={`flex items-center ${RADIUS.full} border ${BORDER.hairline} ${SURFACE.subtle} p-0.5`}>
                    <button
                      type="button"
                      onClick={() => {
                        setMassTargetMode("suggested");
                        const sug = calculateSuggestedTargetWeight(draftAnswers);
                        setDraft({ targetWeight: sug });
                      }}
                      className={`px-2.5 py-0.5 ${RADIUS.full} text-[11px] font-medium uppercase tracking-wider transition-all ${
                        massTargetMode === "suggested"
                          ? `${SURFACE.hover} ${BORDER.default} ${TEXT.primary} font-bold shadow-sm`
                          : `${TEXT.tertiary} hover:${TEXT.primary}`
                      }`}
                    >
                      Suggested
                    </button>
                    <button
                      type="button"
                      onClick={() => setMassTargetMode("custom")}
                      className={`px-2.5 py-0.5 ${RADIUS.full} text-[11px] font-medium uppercase tracking-wider transition-all ${
                        massTargetMode === "custom"
                          ? `${SURFACE.hover} ${BORDER.default} ${TEXT.primary} font-bold shadow-sm`
                          : `${TEXT.tertiary} hover:${TEXT.primary}`
                      }`}
                    >
                      Customize
                    </button>
                  </div>
                </div>

                <div className={`${LAYOUT.cardPaddingCompact} ${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} space-y-3`}>
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className={`${FONT.display} text-2xl font-bold ${TEXT.primary} tracking-tight`}>
                        {formatWeight(targetWeightVal)}
                      </span>
                      <span className={`text-xs ${TEXT.secondary} ml-2`}>
                        ({deltaWeight > 0 ? `+${deltaWeight.toFixed(1)}` : deltaWeight < 0 ? deltaWeight.toFixed(1) : "0"} kg net)
                      </span>
                    </div>
                    <span className={`${FONT.mono} text-xs font-semibold ${deltaWeight < 0 ? COLOR.danger.text : deltaWeight > 0 ? COLOR.success.text : TEXT.tertiary}`}>
                      {weeklyPaceStr}
                    </span>
                  </div>

                  {massTargetMode === "custom" && (
                    <div className="space-y-1.5 pt-1">
                      <input
                        type="range"
                        min={customMinWeight}
                        max={customMaxWeight}
                        step="0.5"
                        value={targetWeightVal}
                        onChange={(e) => setDraft({ targetWeight: parseFloat(e.target.value) })}
                        className={`w-full h-1.5 ${RADIUS.sm} outline-none appearance-none ${SURFACE.default} border ${BORDER.hairline}`}
                        style={{ accentColor: "var(--slider-accent)" }}
                        aria-label="Customize Target Bodyweight"
                      />
                      <div className={`flex justify-between text-[11px] font-sans ${TEXT.disabled}`}>
                        <span>{customMinWeight} kg</span>
                        <span>Safe BMI: 18.5 – 32.0</span>
                        <span>{customMaxWeight} kg</span>
                      </div>
                    </div>
                  )}

                  {massTargetMode === "suggested" && (
                    <p className={`${TYPE.body.secondary} text-[11px] leading-relaxed`}>
                      {draftAnswers.goal === "Fat Loss"
                        ? `Suggested target for ${draftAnswers.gender === "female" ? "20%" : "12%"} body fat over ${draftAnswers.targetTimeline || "12 Weeks"} (max 1.0%/week).`
                        : draftAnswers.goal === "Muscle Gain"
                        ? `Hypertrophy progression for ${draftAnswers.trainingExperience || "0–1 YEARS"} experience over ${draftAnswers.targetTimeline || "12 Weeks"}.`
                        : "Recomposition targets current body mass while reducing body fat percentage."}
                    </p>
                  )}
                </div>
              </div>

              {/* Live target readout. Changes commit automatically (debounced, see the
                  useEffect above) — there's no explicit save action anymore. */}
              <div className={`pt-4 border-t ${BORDER.hairline} space-y-3`}>
                <div className="flex items-center justify-between">
                  <span className={TYPE.label}>Simulated Target</span>
                  <span className={`${FONT.display} text-lg font-semibold ${TEXT.primary} tracking-tight`}>{draftMetrics.targetCalories} kcal</span>
                </div>
                <div className={`grid grid-cols-3 gap-2 ${FONT.body} text-xs ${TEXT.secondary}`}>
                  <span>P {draftMetrics.macros.protein.grams}g</span>
                  <span className="text-center">C {draftMetrics.macros.carbs.grams}g</span>
                  <span className="text-right">F {draftMetrics.macros.fats.grams}g</span>
                </div>
                <p className={`${TYPE.body.secondary} text-center`}>
                  {hasSandboxChanges ? "Saving…" : sandboxSaved ? "Saved to your plan" : "Changes apply to your plan automatically"}
                </p>
              </div>

              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        {/* NUTRITION PLAN */}
        <div className="space-y-4">
          <div className="flex justify-between items-end">
            <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.default} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow)]`}>
              Nutrition Plan
            </span>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className={`${LAYOUT.cardPadding} ${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} space-y-4 edge-illumination relative group`}
          >
            <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-br from-[var(--card-sheen-accent)] to-[var(--card-sheen-accent-strong)] opacity-0 group-hover:opacity-100 transition-opacity duration-1000 pointer-events-none`} />
            <div className="flex flex-wrap items-baseline justify-between gap-2 relative z-10">
              <span className={TYPE.subheading}>Daily Macronutrients</span>
              <span className={`${TYPE.body.secondary} text-xs`}>Target Protein: {displayMetrics.proteinRecommendation}g</span>
            </div>

            {/* Stacked Macronutrient Percentage Indicator Bar */}
            <div className={`h-3 w-full ${SURFACE.default} ${RADIUS.full} overflow-hidden flex`}>
              <div
                className="bg-[var(--macro-protein)] h-full transition-all duration-300"
                style={{ width: `${displayMetrics.macros.protein.percentage}%` }}
                title={`Protein: ${displayMetrics.macros.protein.percentage}%`}
              />
              <div
                className="bg-[var(--macro-carbs)] h-full transition-all duration-300"
                style={{ width: `${displayMetrics.macros.carbs.percentage}%` }}
                title={`Carbohydrates: ${displayMetrics.macros.carbs.percentage}%`}
              />
              <div
                className="bg-[var(--macro-fats)] h-full transition-all duration-300"
                style={{ width: `${displayMetrics.macros.fats.percentage}%` }}
                title={`Fats: ${displayMetrics.macros.fats.percentage}%`}
              />
            </div>

            {/* Detailed Breakdown Legend */}
            <div className="grid grid-cols-3 gap-2 mt-2">

              {/* Protein */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 ${RADIUS.full} bg-[var(--macro-protein)]`} />
                  <span className={TYPE.label}>Protein</span>
                </div>
                <div className={`${FONT.body} text-base font-semibold ${TEXT.primary} tracking-tight`}><AnimatedCounter value={displayMetrics.macros.protein.grams} />g</div>
                <div className={`${TYPE.body.secondary} text-[11px] tabular-nums truncate`}><AnimatedCounter value={displayMetrics.macros.protein.percentage} />% • <AnimatedCounter value={displayMetrics.macros.protein.calories} /> kcal</div>
              </div>

              {/* Carbs */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 ${RADIUS.full} bg-[var(--macro-carbs)]`} />
                  <span className={TYPE.label}>Carbs</span>
                </div>
                <div className={`${FONT.body} text-base font-semibold ${TEXT.primary} tracking-tight`}><AnimatedCounter value={displayMetrics.macros.carbs.grams} />g</div>
                <div className={`${TYPE.body.secondary} text-[11px] tabular-nums truncate`}><AnimatedCounter value={displayMetrics.macros.carbs.percentage} />% • <AnimatedCounter value={displayMetrics.macros.carbs.calories} /> kcal</div>
              </div>

              {/* Fats */}
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 ${RADIUS.full} bg-[var(--macro-fats)]`} />
                  <span className={TYPE.label}>Fats</span>
                </div>
                <div className={`${FONT.body} text-base font-semibold ${TEXT.primary} tracking-tight`}><AnimatedCounter value={displayMetrics.macros.fats.grams} />g</div>
                <div className={`${TYPE.body.secondary} text-[11px] tabular-nums truncate`}><AnimatedCounter value={displayMetrics.macros.fats.percentage} />% • <AnimatedCounter value={displayMetrics.macros.fats.calories} /> kcal</div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* PHYSIQUE INTELLIGENCE BRIEFING (CARDS) */}
        <div className="space-y-4">
          <div className="flex justify-between items-end">
            <span className={`inline-flex items-center ${RADIUS.full} border ${BORDER.strong} bg-[var(--surface-hover)] px-4 py-2 ${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.primary} shadow-[0_0_20px_var(--badge-glow-strong)]`}>
              Physique Breakdown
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
                className={`flex items-center gap-4 w-full h-20 ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} ${CARD_RADIUS} p-4 text-left active:scale-[0.985] transition-all duration-150 relative group`}
              >
                <div className={`absolute inset-0 ${CARD_RADIUS} bg-gradient-to-r from-[var(--card-sheen)] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`} />

                {/* Icon badge */}
                <div className={`w-10 h-10 ${RADIUS.md} bg-[var(--surface-hover)] border ${BORDER.default} flex items-center justify-center shrink-0 ${TEXT.primary} relative z-10`}>
                  {React.cloneElement(card.icon as React.ReactElement<any>, { className: `w-5 h-5 ${TEXT.primary}` })}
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
      {document.getElementById("vaelor-modal-root")
        ? createPortal(selectedAnalysisModalContent, document.getElementById("vaelor-modal-root")!)
        : selectedAnalysisModalContent}

      {/* Metric Detail + Info Modals */}
      {document.getElementById("vaelor-modal-root")
        ? createPortal(metricDetailModalContent, document.getElementById("vaelor-modal-root")!)
        : metricDetailModalContent}
      {document.getElementById("vaelor-modal-root")
        ? createPortal(metricInfoModalContent, document.getElementById("vaelor-modal-root")!)
        : metricInfoModalContent}
      {document.getElementById("vaelor-modal-root")
        ? createPortal(timelineModalContent, document.getElementById("vaelor-modal-root")!)
        : timelineModalContent}
    </div>
  );
}
