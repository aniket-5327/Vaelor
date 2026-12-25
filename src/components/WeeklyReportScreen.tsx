/**
 * WeeklyReportScreen — Weekly Intelligence Report
 *
 * Coach-style retrospective: "How did my week go and what do I focus on next week?"
 * Reads from permanent frozen snapshots generated when a week is complete.
 */

import React, { useState } from "react";
import { motion } from "motion/react";
import { FileText, Copy, Check, ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { WeeklySnapshot } from "../types";
import { FONT, TYPE, NUMERIC } from "../styles/typography";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { LAYOUT } from "../styles/spacing";
import { badge, type BadgeVariant } from "../styles/badges";
import { classifyVolumeAdherence } from "../utils/trainingEngine";
import { AmbientPageGlow } from "./AmbientPageGlow";
import { SectionHeading } from "./SectionHeading";

const CARD_HEADING = `${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.secondary}`;

interface WeeklyReportScreenProps {
  snapshots: WeeklySnapshot[];
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  /** Always returns the user to the Recovery screen. */
  onBack?: () => void;
}

const EASE = [0.16, 1, 0.3, 1] as const;

/** Small circular back affordance — always navigates back to Recovery. */
function BackButton({ onBack }: { onBack?: () => void }) {
  if (!onBack) return null;
  return (
    <button
      onClick={onBack}
      aria-label="Back to Recovery"
      className={`w-9 h-9 ${RADIUS.full} ${SURFACE.default} border ${BORDER.default} flex items-center justify-center shrink-0 ${TEXT.secondary} hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)] active:scale-95 transition-all`}
    >
      <ArrowLeft className="w-4 h-4" />
    </button>
  );
}

export const WEEKLY_REPORT_EMPTY_STATE = {
  title: "No weekly report available yet.",
  description: "Log at least 3 days before Monday to unlock your first report.",
};

export function generateReportText(snapshot: WeeklySnapshot | null): string {
  if (!snapshot) return "";
  const factorDenom = snapshot.availableDaysCount ?? 7;
  const lines: string[] = [
    "VAELOR WEEKLY REPORT",
    `${snapshot.label} · ${snapshot.dayRange}`,
    "",
    `Readiness: ${snapshot.finalScore}/100`,
    "",
  ];

  if (snapshot.avgDailyCals > 0) {
    lines.push("Nutrition");
    lines.push(`• Calories on target: ${snapshot.calAdherenceDays}/${factorDenom} days`);
    lines.push(`• Protein on target: ${snapshot.proAdherenceDays}/${factorDenom} days`);
    lines.push(`• Avg calories: ${Math.round(snapshot.avgDailyCals)} kcal/day`);
    lines.push(`• Avg protein: ${Math.round(snapshot.avgDailyPro)}g/day`);
    lines.push("");
  }

  if (snapshot.trainingSummary && snapshot.trainingSummary.hasTrainingData) {
    const ts = snapshot.trainingSummary;
    const isEligible = ts.isEligible ?? (ts.workoutsCompleted >= 3);
    lines.push("Training Execution");
    lines.push(`• Workouts completed: ${ts.workoutsCompleted}`);
    if (isEligible) {
      lines.push(`• Sets performed: ${ts.totalSetsPerformed} / ${ts.totalRecommendedSets} (${ts.volumeAdherencePct}%)`);
    } else {
      lines.push(`• Sets performed: ${ts.totalSetsPerformed} (Calibrating · ${ts.workoutsCompleted}/3 days)`);
    }
    if (ts.muscleGroupsTrained.length > 0) {
      lines.push(`• Focus: ${ts.muscleGroupsTrained.join(", ")}`);
    }
    lines.push("");
  }

  if (snapshot.avgSleepHours > 0) {
    lines.push("Sleep");
    lines.push(`• Average: ${snapshot.avgSleepHours.toFixed(1)} hrs/night`);
    lines.push("");
  }

  if (snapshot.warnings.length > 0) {
    lines.push("Issues");
    snapshot.warnings.forEach(w => lines.push(`• ${w.message}`));
    lines.push("");
  }

  if (snapshot.topActions.length > 0) {
    lines.push("Primary Focus");
    lines.push(`• ${snapshot.topActions[0].title} — ${snapshot.topActions[0].action}`);
  }

  return lines.join("\n");
}

export function WeeklyReportScreen({
  snapshots,
  onScroll,
  onBack,
}: WeeklyReportScreenProps) {
  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(() =>
    snapshots.length > 0 ? snapshots.length - 1 : 0
  );

  const activeIndex = Math.min(Math.max(0, selectedWeekIndex), Math.max(0, snapshots.length - 1));
  const currentSnapshot = snapshots.length > 0 ? snapshots[activeIndex] : null;
  const isLatest = activeIndex === snapshots.length - 1;

  // Share Report state
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  function markCopied() {
    setCopyFailed(false);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function markCopyFailed() {
    setCopied(false);
    setCopyFailed(true);
    setTimeout(() => setCopyFailed(false), 3000);
  }

  // Legacy fallback for browsers without the async Clipboard API (older Safari,
  // insecure/non-HTTPS contexts). Uses a throwaway off-screen textarea +
  // execCommand. Returns true on success.
  function legacyCopy(text: string): boolean {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  function handleCopy() {
    const text = generateReportText(currentSnapshot);

    // Modern path — guard for clipboard existence (undefined in insecure contexts).
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(markCopied)
        .catch(() => {
          // Permission denied or transient failure — try the legacy path before giving up.
          if (legacyCopy(text)) markCopied();
          else markCopyFailed();
        });
      return;
    }

    // No async Clipboard API available at all — go straight to the fallback.
    if (legacyCopy(text)) markCopied();
    else markCopyFailed();
  }

  if (!currentSnapshot) {
    return (
      <div
        className={`@container flex flex-col w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative`}
        onScroll={onScroll}
      >
        <AmbientPageGlow variant="recovery" />
        <div
          className={`${LAYOUT.screenGutter} space-y-6 relative z-10 flex flex-col flex-1`}
          style={{ paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
        >
          <div className="pt-2 pb-1 pr-12 flex items-center gap-3">
            <BackButton onBack={onBack} />
            <div>
              <h1 className={`${TYPE.heading.title} sm:text-3xl`}>
                Weekly Report
              </h1>
              <p className={`${TYPE.body.secondary} mt-1.5`}>
                Retrospective readiness and execution summary.
              </p>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
              className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-6 sm:p-8 flex flex-col items-center gap-3 text-center max-w-md w-full`}
            >
              <span className={`${FONT.display} text-base font-semibold ${TEXT.primary}`}>{WEEKLY_REPORT_EMPTY_STATE.title}</span>
              <span className={`${TYPE.body.secondary} max-w-[280px]`}>
                {WEEKLY_REPORT_EMPTY_STATE.description}
              </span>
            </motion.div>
          </div>
        </div>
      </div>
    );
  }

  const factorDenom = currentSnapshot.availableDaysCount ?? 7;
  const loggedDaysCount = currentSnapshot.totalLoggedDays ?? currentSnapshot.calAdherenceDays;

  // Score Breakdown — color is no longer per-category. A factor at or above 90%
  // of its 0-100 max is highlighted in the intelligence (purple) accent; anything
  // below reads as plain white. Applied uniformly to all four factors below.
  const factors = [
    {
      label: "Sleep",
      score: currentSnapshot.sleepScore,
      sub: currentSnapshot.avgSleepHours > 0 ? `${currentSnapshot.avgSleepHours.toFixed(1)} hrs avg` : "No data",
    },
    {
      label: "Nutrition",
      score: currentSnapshot.nutritionScore,
      sub: currentSnapshot.avgDailyCals > 0 ? `${Math.round(currentSnapshot.avgDailyCals)} kcal avg` : "No data",
    },
    {
      label: "Consistency",
      score: currentSnapshot.consistencyScore,
      sub: `${loggedDaysCount}/${factorDenom} days logged${currentSnapshot.isPartialWeek ? " (initial week)" : ""}`,
    },
    {
      label: "Recovery Score",
      score: currentSnapshot.finalScore,
      sub: currentSnapshot.sleepScore === 0 && currentSnapshot.nutritionScore === 0
        ? "No recovery data"
        : `${Math.round(currentSnapshot.finalScore)}/100 overall`,
    },
  ];

  const heroAccent = currentSnapshot.finalScore >= 70
    ? { variant: "success" as BadgeVariant, bar: "bg-[var(--color-success-border)] shadow-[0_2px_10px_var(--color-success-border)]", bleed: "from-[var(--color-success-tint)] to-transparent" }
    : currentSnapshot.finalScore >= 50
    ? { variant: "intelligence" as BadgeVariant, bar: "bg-[var(--color-intelligence-border)] shadow-[0_2px_10px_var(--color-intelligence-border)]", bleed: "from-[var(--color-intelligence-tint)] to-transparent" }
    : { variant: "warning" as BadgeVariant, bar: "bg-[var(--color-warning-border)] shadow-[0_2px_10px_var(--color-warning-border)]", bleed: "from-[var(--color-warning-tint)] to-transparent" };

  return (
    <div
      className={`@container flex flex-col w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative`}
      onScroll={onScroll}
    >
      <AmbientPageGlow variant="recovery" />

      <div
        className={`${LAYOUT.screenGutter} space-y-6 relative z-10`}
        style={{ paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
      >

        {/* ── SECTION 1: Week Header & History Navigator ── */}
        <div className="space-y-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="pt-2 pb-1 pr-12 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <BackButton onBack={onBack} />
              <div className="min-w-0">
                <h1 className={`${TYPE.heading.title} sm:text-3xl`}>
                  Weekly Report
                </h1>
                <p className={`${TYPE.body.secondary} mt-1.5`}>
                  Retrospective readiness and execution summary.
                </p>
              </div>
            </div>
            {isLatest && (
              <span className={`${badge('intelligence')} shrink-0`}>
                Latest
              </span>
            )}
          </motion.div>

          {/* Week History Navigator (when multiple snapshots exist) */}
          {snapshots.length > 1 && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE, delay: 0.05 }}
              className={`flex items-center justify-between ${SURFACE.default} border ${BORDER.default} ${RADIUS.md} p-2`}
            >
              <button
                type="button"
                onClick={() => setSelectedWeekIndex(prev => Math.max(0, prev - 1))}
                disabled={activeIndex === 0}
                aria-label="Previous week"
                className={`min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-1.5 ${RADIUS.sm} ${TEXT.secondary} hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-30 disabled:pointer-events-none transition-all text-xs font-medium`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>

              <div className="flex items-center gap-2">
                <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary} tabular-nums`}>
                  Week {activeIndex + 1} of {snapshots.length}
                </span>
                <span className={`${TEXT.tertiary} text-xs`}>•</span>
                <span className={`${FONT.body} text-xs ${TEXT.secondary}`}>
                  {currentSnapshot.label}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedWeekIndex(prev => Math.min(snapshots.length - 1, prev + 1))}
                disabled={activeIndex === snapshots.length - 1}
                aria-label="Next week"
                className={`min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-1.5 ${RADIUS.sm} ${TEXT.secondary} hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-30 disabled:pointer-events-none transition-all text-xs font-medium`}
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {/* Snapshot metadata row */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
            className="flex items-center justify-between gap-2"
          >
            <div className="flex flex-col min-w-0">
              <span className={`${FONT.body} text-sm font-medium ${TEXT.secondary}`}>{currentSnapshot.label}</span>
              <span className={TYPE.body.secondary}>
                {currentSnapshot.dayRange}
                {currentSnapshot.isPartialWeek && " • Partial Initial Week"}
              </span>
            </div>
            <span className={`${badge(currentSnapshot.dataConfidencePct >= 70 ? 'success' : currentSnapshot.dataConfidencePct >= 40 ? 'warning' : 'neutral')} shrink-0 tabular-nums`}>
              {currentSnapshot.foodDaysCount !== undefined && currentSnapshot.sleepDaysCount !== undefined ? (
                currentSnapshot.sleepDaysCount > 0 && currentSnapshot.foodDaysCount > 0
                  ? `${currentSnapshot.foodDaysCount}d Food • ${currentSnapshot.sleepDaysCount}d Sleep`
                  : currentSnapshot.foodDaysCount > 0
                  ? `${currentSnapshot.foodDaysCount}d Food Logged`
                  : `${currentSnapshot.sleepDaysCount}d Sleep Tracked`
              ) : (
                `${loggedDaysCount}/${factorDenom} days logged`
              )}
            </span>
          </motion.div>
        </div>

        {/* Week In Review + Weekly Story: stacked on mobile, side-by-side from tablet up */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-6 items-start">

        {/* ── SECTION 2: Week In Review — Hero Summary Card ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE, delay: 0.12 }}
          className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-5 sm:p-6 space-y-5 relative overflow-hidden`}
        >
          {/* Subtle top-edge accent bar */}
          <div className={`absolute inset-x-0 top-0 h-[2px] pointer-events-none z-20 ${heroAccent.bar}`} />
          {/* Subtle downward gradient bleed from top edge */}
          <div className={`absolute inset-x-0 top-0 h-28 pointer-events-none z-10 opacity-35 bg-gradient-to-b ${heroAccent.bleed}`} />

          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className={CARD_HEADING}>
                Week in Review
              </span>
              <span className={`${badge(heroAccent.variant)} shrink-0 tabular-nums`}>
                {Math.round(currentSnapshot.finalScore)}/100
              </span>
            </div>
            <p className={`${FONT.display} text-xl font-semibold ${TEXT.primary} leading-snug tracking-tight`}>
              {currentSnapshot.oneSentence}
            </p>
          </div>
        </motion.div>

        {/* ── SECTION 3: Weekly Story — coach paragraph ── */}
        {currentSnapshot.coachParagraph && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.2 }}
            className="flex flex-col gap-3"
          >
            <SectionHeading asTitle variant="neutral">
              This Week
            </SectionHeading>
            <div className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-5`}>
              <p className={`${FONT.body} text-sm ${TEXT.secondary} leading-[1.7]`}>
                {currentSnapshot.coachParagraph}
              </p>
            </div>
          </motion.div>
        )}

        </div>

        {/* Nutrition Summary + Issues This Week: stacked on mobile, side-by-side from tablet up */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-6 items-start">

        {/* ── SECTION 4: Nutrition Summary ── */}
        {currentSnapshot.avgDailyCals > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.28 }}
            className="flex flex-col gap-3"
          >
            <SectionHeading asTitle variant="neutral">
              Nutrition
            </SectionHeading>
            <div className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-5 flex flex-col gap-4`}>

              {/* Calories row */}
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={CARD_HEADING}>Avg Calories</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={NUMERIC.compact}>
                      {Math.round(currentSnapshot.avgDailyCals)} <span className={NUMERIC.unit}>kcal</span>
                    </span>
                    <span className={`${badge(Math.abs(currentSnapshot.calDelta) <= 100 ? 'success' : 'warning')} tabular-nums`}>
                      {currentSnapshot.calDelta > 0 ? "+" : ""}{currentSnapshot.calDelta}
                    </span>
                  </div>
                </div>
                <div className={`flex items-center justify-between ${TYPE.body.secondary} tabular-nums`}>
                  <span>Target {Math.round(currentSnapshot.targetCals)} kcal</span>
                  <span>{currentSnapshot.calAdherenceDays}/{factorDenom} days on target</span>
                </div>
              </div>

              <div className="h-px bg-[var(--border-hairline)]" />

              {/* Protein row */}
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={CARD_HEADING}>Avg Protein</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`${NUMERIC.compact} ${currentSnapshot.proDelta >= -15 ? "" : "!text-[var(--color-danger-text)]"}`}>
                      {Math.round(currentSnapshot.avgDailyPro)}<span className={NUMERIC.unit}>g</span>
                    </span>
                    <span className={`${badge(currentSnapshot.proDelta >= -15 ? 'success' : 'danger')} tabular-nums`}>
                      {currentSnapshot.proDelta > 0 ? "+" : ""}{currentSnapshot.proDelta}g
                    </span>
                  </div>
                </div>
                <div className={`flex items-center justify-between ${TYPE.body.secondary} tabular-nums`}>
                  <span>Target {Math.round(currentSnapshot.targetPro)}g</span>
                  <span>{currentSnapshot.proAdherenceDays}/{factorDenom} days on target</span>
                </div>
              </div>

              {/* Carbs + Fats secondary */}
              {(currentSnapshot.avgDailyCarbs > 0 || currentSnapshot.avgDailyFats > 0) && (
                <>
                  <div className="h-px bg-[var(--border-hairline)]" />
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1">
                      <span className={TYPE.label}>Avg Carbs</span>
                      <span className={`${FONT.body} text-xs ${TEXT.primary} font-medium tabular-nums`}>
                        {Math.round(currentSnapshot.avgDailyCarbs)}g
                        <span className={TEXT.tertiary}> / {Math.round(currentSnapshot.targetCarbs)}g</span>
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className={TYPE.label}>Avg Fats</span>
                      <span className={`${FONT.body} text-xs ${TEXT.primary} font-medium tabular-nums`}>
                        {Math.round(currentSnapshot.avgDailyFats)}g
                        <span className={TEXT.tertiary}> / {Math.round(currentSnapshot.targetFats)}g</span>
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}

        {/* ── SECTION: Training Execution ── */}
        {currentSnapshot.trainingSummary && currentSnapshot.trainingSummary.hasTrainingData && (
          (() => {
            const ts = currentSnapshot.trainingSummary;
            const isEligible = ts.isEligible ?? (ts.workoutsCompleted >= 3);
            const volumeStatus = classifyVolumeAdherence(ts);
            return (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE, delay: 0.31 }}
                className="flex flex-col gap-3"
              >
                <SectionHeading asTitle variant="neutral">
                  Training Execution
                </SectionHeading>
                <div className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-5 flex flex-col gap-4`}>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={CARD_HEADING}>Volume Adherence</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={NUMERIC.compact}>
                          {ts.totalSetsPerformed} <span className={NUMERIC.unit}>sets</span>
                        </span>
                        {isEligible ? (
                          <span
                            className={`${badge(volumeStatus.badgeVariant)} tabular-nums`}
                            title={volumeStatus.label}
                          >
                            {ts.volumeAdherencePct}%
                          </span>
                        ) : (
                          <span className={`${FONT.body} text-xs ${TEXT.tertiary} tabular-nums`}>
                            Calibrating ({ts.workoutsCompleted}/3 days)
                          </span>
                        )}
                      </div>
                    </div>
                    <div className={`flex items-center justify-between ${TYPE.body.secondary} tabular-nums`}>
                      <span>{isEligible ? `Target ${ts.totalRecommendedSets} sets` : 'Requires 3 workout days'}</span>
                      <span>{ts.workoutsCompleted} workout{ts.workoutsCompleted !== 1 ? 's' : ''} completed</span>
                    </div>
                  </div>

                  {ts.muscleGroupsTrained.length > 0 && (
                    <>
                      <div className="h-px bg-[var(--border-hairline)]" />
                      <div className="flex flex-col gap-1">
                        <span className={TYPE.label}>Muscle Groups</span>
                        <span className={`${FONT.body} text-xs ${TEXT.secondary}`}>
                          {ts.muscleGroupsTrained.join(" · ")}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </motion.div>
            );
          })()
        )}

        {/* ── SECTION 5: Issues This Week ── */}
        {currentSnapshot.warnings.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.34 }}
            className="flex flex-col gap-3"
          >
            <SectionHeading asTitle variant="neutral">
              Issues This Week
            </SectionHeading>
            <div className="flex flex-col gap-3">
              {currentSnapshot.warnings.map((w, i) => (
                <div
                  key={i}
                  className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-4 flex items-start gap-3 relative overflow-hidden`}
                >
                  <div className={`absolute inset-x-0 top-0 h-[2px] pointer-events-none ${w.severity === "critical" ? "bg-[var(--color-danger-border)]" : "bg-[var(--color-warning-border)]"}`} />
                  <div
                    className={`w-1.5 h-1.5 ${RADIUS.full} shrink-0 mt-1.5 ${
                      w.severity === "critical" ? COLOR.danger.solid : COLOR.warning.solid
                    }`}
                  />
                  <span
                    className={`${FONT.body} text-xs leading-relaxed ${
                      w.severity === "critical" ? COLOR.danger.text : COLOR.warning.text
                    }`}
                  >
                    {w.message}
                  </span>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        </div>

        {/* ── SECTION 6: Why This Week Scored What It Did (4-factor grid) ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE, delay: 0.40 }}
          className="flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <SectionHeading asTitle variant="neutral">
              Why This Week Scored What It Did
            </SectionHeading>
            <span className={`${FONT.body} text-xs ${TEXT.tertiary} tabular-nums shrink-0`}>
              {currentSnapshot.finalScore}/100
            </span>
          </div>
          <div className="grid grid-cols-2 @[1280px]:grid-cols-4 gap-3">
            {factors.map(factor => {
              const isHigh = factor.score >= 90;
              const textColor = isHigh ? COLOR.intelligence.text : TEXT.primary;
              const barColor = isHigh ? COLOR.intelligence.solid : COLOR.neutral.solid;
              return (
                <div
                  key={factor.label}
                  className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-4 flex flex-col gap-2`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={CARD_HEADING}>
                      {factor.label}
                    </span>
                    <span className={`${NUMERIC.compact} ${isHigh ? "!text-[var(--color-intelligence-text)]" : textColor}`}>
                      {Math.round(factor.score)}
                    </span>
                  </div>
                  <div className={`h-2.5 w-full ${RADIUS.full} ${SURFACE.subtle} border ${BORDER.hairline} overflow-hidden`}>
                    <div
                      className={`h-full ${RADIUS.full} ${barColor}`}
                      style={{ width: `${factor.score}%` }}
                    />
                  </div>
                  <span className={TYPE.body.secondary}>{factor.sub}</span>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* ── SECTION 7: Primary Focus Next Week (single card, no list) ── */}
        {currentSnapshot.topActions.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.46 }}
            className="flex flex-col gap-3"
          >
            <SectionHeading asTitle variant="neutral">
              Primary Focus Next Week
            </SectionHeading>
            <div className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} p-5 flex flex-col gap-3`}>
              <span className={TYPE.subheading}>
                {currentSnapshot.topActions[0].title}
              </span>
              <span className={TYPE.body.secondary}>
                {currentSnapshot.topActions[0].context}
              </span>
              <div className="h-px bg-[var(--border-hairline)]" />
              <span className={`${FONT.body} text-xs ${TEXT.primary} leading-relaxed`}>
                {currentSnapshot.topActions[0].action}
              </span>
            </div>
          </motion.div>
        )}

        {/* ── SECTION 8: Share Report ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE, delay: 0.52 }}
          className="flex flex-col gap-3 pb-2"
        >
          <SectionHeading asTitle variant="neutral">
            Share
          </SectionHeading>
          <button
            onClick={handleCopy}
            className={`w-full flex items-center gap-3 ${CARD_RADIUS} border shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] active:scale-[0.99] transition-[transform,background-color,border-color] duration-150 p-4 text-left ${
              copied
                ? `${COLOR.success.tint} ${COLOR.success.border} hover:border-[var(--color-success-ring)]`
                : `${COLOR.intelligence.tint} ${COLOR.intelligence.border} hover:bg-[var(--color-intelligence-border)] hover:border-[var(--color-intelligence-ring)]`
            }`}
          >
            <div className={`w-8 h-8 ${RADIUS.md} border flex items-center justify-center shrink-0 ${
              copied
                ? `${COLOR.success.tint} ${COLOR.success.border}`
                : `${COLOR.intelligence.tint} ${COLOR.intelligence.border}`
            }`}>
              {copied
                ? <Check className={`w-4 h-4 ${COLOR.success.text}`} />
                : <Copy className={`w-4 h-4 ${COLOR.intelligence.text}`} />
              }
            </div>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <span className={`${FONT.body} text-sm font-semibold leading-snug transition-colors duration-200 ${copied ? COLOR.success.text : copyFailed ? COLOR.warning.text : TEXT.primary}`}>
                {copied ? "Copied to clipboard" : copyFailed ? "Couldn't copy — select & copy manually" : "Copy Report"}
              </span>
              <span className={TYPE.body.secondary}>
                Plain text — paste into a message to your coach
              </span>
            </div>
            {!copied && <FileText className={`w-4 h-4 ${COLOR.intelligence.text} shrink-0`} />}
          </button>
        </motion.div>

      </div>
    </div>
  );
}
