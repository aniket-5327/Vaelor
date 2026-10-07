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
import { FONT } from "../styles/typography";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { LAYOUT } from "../styles/spacing";
import { badge } from "../styles/badges";
import { TYPE } from "../styles/typography";
import { classifyVolumeAdherence } from "../utils/trainingEngine";
import { MetricNumber } from "./MetricNumber";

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
      className={`w-9 h-9 ${RADIUS.full} ${SURFACE.default} border ${BORDER.hairline} flex items-center justify-center shrink-0 ${TEXT.tertiary} hover:${TEXT.primary} hover:${BORDER.default} active:scale-95 transition-all`}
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
        className={`w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${FONT.body} flex items-center justify-center`}
        onScroll={onScroll}
        style={{ paddingBottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
      >
        <div className="px-6 flex flex-col gap-5 max-w-lg mx-auto w-full text-center">
          <div className="pt-2 mb-4 flex items-center justify-center gap-3">
            <BackButton onBack={onBack} />
            <h1 className={`${FONT.display} text-3xl font-semibold tracking-tight ${TEXT.primary}`}>
              Weekly Report
            </h1>
          </div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className={`${CARD_RADIUS} border ${BORDER.hairline} ${SURFACE.subtle} px-6 py-16 flex flex-col items-center gap-4`}
          >
            <span className={`${FONT.body} text-base font-medium ${TEXT.primary}`}>{WEEKLY_REPORT_EMPTY_STATE.title}</span>
            <span className={`${TYPE.body.secondary} leading-relaxed max-w-[280px]`}>
              {WEEKLY_REPORT_EMPTY_STATE.description}
            </span>
          </motion.div>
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

  return (
    <div
      className={`w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${FONT.body}`}
      onScroll={onScroll}
      style={{ paddingBottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
    >
      <div className="px-6 flex flex-col gap-5 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto">

        {/* ── SECTION 1: Week Header & History Navigator ── */}
        <div className="pt-2 flex flex-col gap-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="flex items-center justify-between gap-3 mb-1"
          >
            <div className="flex items-center gap-3">
              <BackButton onBack={onBack} />
              <h1 className={`${FONT.display} text-3xl font-semibold tracking-tight ${TEXT.primary}`}>
                Weekly Report
              </h1>
            </div>
            {isLatest && (
              <span className={badge('intelligence')}>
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
              className={`flex items-center justify-between ${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} p-1.5`}
            >
              <button
                type="button"
                onClick={() => setSelectedWeekIndex(prev => Math.max(0, prev - 1))}
                disabled={activeIndex === 0}
                aria-label="Previous week"
                className={`min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-1.5 ${RADIUS.sm} ${TEXT.secondary} hover:${TEXT.primary} hover:${SURFACE.default} disabled:opacity-30 disabled:pointer-events-none transition-all text-xs font-medium`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>

              <div className="flex items-center gap-2">
                <span className={`${FONT.body} text-xs font-semibold ${TEXT.primary}`}>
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
                className={`min-h-[44px] min-w-[44px] px-3 py-2 flex items-center gap-1.5 ${RADIUS.sm} ${TEXT.secondary} hover:${TEXT.primary} hover:${SURFACE.default} disabled:opacity-30 disabled:pointer-events-none transition-all text-xs font-medium`}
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
            className="flex items-center justify-between"
          >
            <div className="flex flex-col">
              <span className={`${FONT.body} text-sm font-medium ${TEXT.secondary}`}>{currentSnapshot.label}</span>
              <span className={TYPE.body.secondary}>
                {currentSnapshot.dayRange}
                {currentSnapshot.isPartialWeek && " • Partial Initial Week"}
              </span>
            </div>
            <span className={badge(currentSnapshot.dataConfidencePct >= 70 ? 'success' : currentSnapshot.dataConfidencePct >= 40 ? 'warning' : 'neutral')}>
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

        {/* ── SECTION 2: Week In Review — one-sentence hero ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE, delay: 0.12 }}
          className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} px-5 py-6 flex flex-col gap-3`}
        >
          <p className={TYPE.label}>
            Week in Review
          </p>
          <p className={`${FONT.display} text-xl font-semibold ${TEXT.primary} leading-snug tracking-tight`}>
            {currentSnapshot.oneSentence}
          </p>
        </motion.div>

        {/* ── SECTION 3: Weekly Story — coach paragraph ── */}
        {currentSnapshot.coachParagraph && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.2 }}
            className="flex flex-col gap-2"
          >
            <p className={TYPE.label}>
              This Week
            </p>
            <div className={`${CARD_RADIUS} border ${BORDER.hairline} ${SURFACE.subtle} px-5 py-5`}>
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
            className="flex flex-col gap-2"
          >
            <p className={TYPE.label}>
              Nutrition
            </p>
            <div className={`${CARD_RADIUS} border ${BORDER.hairline} ${SURFACE.subtle} px-5 py-4 flex flex-col gap-4`}>

              {/* Calories row */}
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>Avg Calories</span>
                  <div className="flex items-center gap-2">
                    <span className={`${FONT.body} text-base font-semibold ${TEXT.primary} tabular-nums`}>
                      {Math.round(currentSnapshot.avgDailyCals)} kcal
                    </span>
                    <span className={badge(Math.abs(currentSnapshot.calDelta) <= 100 ? 'success' : 'warning')}>
                      {currentSnapshot.calDelta > 0 ? "+" : ""}{currentSnapshot.calDelta}
                    </span>
                  </div>
                </div>
                <div className={`flex items-center justify-between ${TYPE.body.secondary}`}>
                  <span>Target {Math.round(currentSnapshot.targetCals)} kcal</span>
                  <span>{currentSnapshot.calAdherenceDays}/{factorDenom} days on target</span>
                </div>
              </div>

              <div className={`h-px ${SURFACE.default}`} />

              {/* Protein row */}
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between">
                  <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>Avg Protein</span>
                  <div className="flex items-center gap-2">
                    <span className={`${FONT.body} text-base font-semibold ${currentSnapshot.proDelta >= -15 ? TEXT.primary : COLOR.danger.text} tabular-nums`}>
                      {Math.round(currentSnapshot.avgDailyPro)}g
                    </span>
                    <span className={badge(currentSnapshot.proDelta >= -15 ? 'success' : 'danger')}>
                      {currentSnapshot.proDelta > 0 ? "+" : ""}{currentSnapshot.proDelta}g
                    </span>
                  </div>
                </div>
                <div className={`flex items-center justify-between ${TYPE.body.secondary}`}>
                  <span>Target {Math.round(currentSnapshot.targetPro)}g</span>
                  <span>{currentSnapshot.proAdherenceDays}/{factorDenom} days on target</span>
                </div>
              </div>

              {/* Carbs + Fats secondary */}
              {(currentSnapshot.avgDailyCarbs > 0 || currentSnapshot.avgDailyFats > 0) && (
                <>
                  <div className={`h-px ${SURFACE.default}`} />
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1">
                      <span className={TYPE.body.secondary}>Avg Carbs</span>
                      <span className={`${FONT.body} text-xs ${TEXT.tertiary} tabular-nums`}>
                        {Math.round(currentSnapshot.avgDailyCarbs)}g
                        <span className={TEXT.disabled}> / {Math.round(currentSnapshot.targetCarbs)}g</span>
                      </span>
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className={TYPE.body.secondary}>Avg Fats</span>
                      <span className={`${FONT.body} text-xs ${TEXT.tertiary} tabular-nums`}>
                        {Math.round(currentSnapshot.avgDailyFats)}g
                        <span className={TEXT.disabled}> / {Math.round(currentSnapshot.targetFats)}g</span>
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
                className="flex flex-col gap-2"
              >
                <p className={TYPE.label}>
                  Training Execution
                </p>
                <div className={`${CARD_RADIUS} border ${BORDER.hairline} ${SURFACE.subtle} px-5 py-4 flex flex-col gap-4`}>
                  <div className="flex flex-col gap-2">
                    <div className="flex items-baseline justify-between">
                      <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>Volume Adherence</span>
                      <div className="flex items-center gap-2">
                        <span className={`${FONT.body} text-base font-semibold ${TEXT.primary} tabular-nums`}>
                          {ts.totalSetsPerformed} sets
                        </span>
                        {isEligible ? (
                          <span
                            className={badge(volumeStatus.badgeVariant)}
                            title={volumeStatus.label}
                          >
                            {ts.volumeAdherencePct}%
                          </span>
                        ) : (
                          <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>
                            Calibrating ({ts.workoutsCompleted}/3 days)
                          </span>
                        )}
                      </div>
                    </div>
                    <div className={`flex items-center justify-between ${TYPE.body.secondary}`}>
                      <span>{isEligible ? `Target ${ts.totalRecommendedSets} sets` : 'Requires 3 workout days'}</span>
                      <span>{ts.workoutsCompleted} workout{ts.workoutsCompleted !== 1 ? 's' : ''} completed</span>
                    </div>
                  </div>

                  {ts.muscleGroupsTrained.length > 0 && (
                    <>
                      <div className={`h-px ${SURFACE.default}`} />
                      <div className="flex flex-col gap-1">
                        <span className={TYPE.body.secondary}>Muscle Groups</span>
                        <span className={`${FONT.body} text-xs ${TEXT.tertiary}`}>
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
            className="flex flex-col gap-2"
          >
            <p className={TYPE.label}>
              Issues This Week
            </p>
            <div className="flex flex-col gap-2">
              {currentSnapshot.warnings.map((w, i) => (
                <div
                  key={i}
                  className={`${RADIUS.md} border ${COLOR.intelligence.border} ${COLOR.intelligence.tint} px-4 py-3 flex items-start gap-3`}
                >
                  <div
                    className={`w-1 h-1 ${RADIUS.full} shrink-0 mt-1 ${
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

        {/* ── SECTION 6: Why This Week Scored What It Did (demoted 4-factor grid) ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE, delay: 0.40 }}
          className="flex flex-col gap-2"
        >
          <div className="flex items-center justify-between">
            <p className={TYPE.label}>
              Why This Week Scored What It Did
            </p>
            <div className="flex items-baseline gap-1">
              <MetricNumber value={Math.round(currentSnapshot.finalScore)} size="sm" />
              <span className={`${FONT.body} text-xs ${TEXT.disabled}`}>/100</span>
            </div>
          </div>
          <div className="grid grid-cols-2 @[1280px]:grid-cols-4 gap-2">
            {factors.map(factor => {
              const isHigh = factor.score >= 90;
              const textColor = isHigh ? COLOR.intelligence.text : TEXT.primary;
              const barColor = isHigh ? COLOR.intelligence.solid : COLOR.neutral.solid;
              return (
                <div
                  key={factor.label}
                  className={`${RADIUS.md} ${SURFACE.subtle} border ${BORDER.hairline} px-4 py-3 flex flex-col gap-2`}
                >
                  <div className="flex items-center justify-between">
                    <span className={TYPE.label}>
                      {factor.label}
                    </span>
                    <span className={`${FONT.body} text-base font-semibold ${textColor}`}>
                      {Math.round(factor.score)}
                    </span>
                  </div>
                  <div className={`h-2 w-full ${RADIUS.full} bg-[var(--surface-hover)] overflow-hidden`}>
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
            className="flex flex-col gap-2"
          >
            <p className={TYPE.label}>
              Primary Focus Next Week
            </p>
            <div className={`${CARD_RADIUS} border ${BORDER.default} ${SURFACE.default} ${LAYOUT.cardPadding} flex flex-col gap-3`}>
              <span className={TYPE.subheading}>
                {currentSnapshot.topActions[0].title}
              </span>
              <span className={`${TYPE.body.secondary} leading-relaxed`}>
                {currentSnapshot.topActions[0].context}
              </span>
              <div className={`h-px ${SURFACE.default}`} />
              <span className={`${FONT.body} text-xs ${TEXT.secondary} leading-relaxed`}>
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
          className="flex flex-col gap-2 pb-2"
        >
          <p className={TYPE.label}>
            Share
          </p>
          <button
            onClick={handleCopy}
            className={`w-full flex items-center gap-4 ${CARD_RADIUS} border ${BORDER.hairline} ${SURFACE.subtle} hover:${SURFACE.default} hover:${BORDER.default} active:scale-[0.98] transition-all duration-150 px-5 py-4 text-left`}
          >
            <div className={`w-9 h-9 ${RADIUS.md} ${SURFACE.default} border ${BORDER.default} flex items-center justify-center shrink-0`}>
              {copied
                ? <Check className={`w-4 h-4 ${COLOR.success.text}`} />
                : <Copy className={`w-4 h-4 ${TEXT.tertiary}`} />
              }
            </div>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <span className={`${FONT.body} text-sm leading-snug transition-colors duration-200 ${copied ? COLOR.success.text : copyFailed ? COLOR.warning.text : TEXT.primary}`}>
                {copied ? "Copied to clipboard" : copyFailed ? "Couldn't copy — select & copy manually" : "Copy Report"}
              </span>
              <span className={TYPE.body.secondary}>
                Plain text — paste into a message to your coach
              </span>
            </div>
            {!copied && <FileText className={`w-4 h-4 ${TEXT.disabled} shrink-0`} />}
          </button>
        </motion.div>

      </div>
    </div>
  );
}
