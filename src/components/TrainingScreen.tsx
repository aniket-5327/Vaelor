/**
 * TrainingScreen — Training Tab
 *
 * Three entry points, all funneling into the same WorkoutLogModal: Search
 * Workout (browse the exercise database), Workout Templates (training-day
 * splits, max 10), and Recent Workouts (re-log from history). Mirrors
 * NutritionScreen's action-card hub pattern. See
 * docs/project/CLAUDE_MEMORY.md Session 7 for the original architecture spec.
 */

import { useState, useMemo, useEffect } from "react";
import { motion } from "motion/react";
import { Search, LayoutTemplate, History, ChevronRight, ChevronDown, Plus, Lock, Trash2, X, Dumbbell } from "lucide-react";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { ELEVATION } from "../styles/elevation";
import { FONT, TYPE, NUMERIC } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";
import { button } from "../styles/buttons";
import { badge } from "../styles/badges";
import { Exercise, OnboardingAnswers, WorkoutLog, SubscriptionState, type ActiveProtocol } from "../types";
import { WorkoutTemplate } from "../utils/workoutTemplates";
import { isPremiumAccess } from "../utils/subscription";
import { resolveExerciseByNameOrAlias, resolveExerciseOrFallback } from "../utils/exerciseSearch";
import { getCachedPaidEntitlementVerification } from "../utils/revenuecat";
import { formatSetCount } from "../utils/formatters";
import { normalizeWorkoutFrequency } from "../utils/bioCalculators";
import { resolveAdherenceDay, shiftCalendarDays } from "../utils/timeTracker";
import { getExerciseLoadMetadata, formatExerciseLoadsSummary, type LoadUnit } from "../utils/trainingLoadMetadata";
import { CALIBRATION_UNLOCK_COPY, type RecoveryData } from "../utils/recoveryEngine";
import type { ProgressDiagnosisResult } from "../utils/progressDiagnosisEngine";
import { LockedFeatureSheet } from "./LockedFeatureSheet";
import { WorkoutSearchSheet } from "./Training/WorkoutSearchSheet";
import { WorkoutTemplateBuilder } from "./Training/WorkoutTemplateBuilder";
import { WorkoutLogModal } from "./Training/WorkoutLogModal";
import { TemplateSessionModal } from "./Training/TemplateSessionModal";
import { SectionHeading } from "./SectionHeading";
import { AmbientPageGlow } from "./AmbientPageGlow";
import { useBackHandler } from "../utils/backButtonRegistry";

interface TrainingScreenProps {
  answers: OnboardingAnswers;
  workoutLogs: WorkoutLog[];
  workoutTemplates: WorkoutTemplate[];
  onAddWorkoutLog: (log: WorkoutLog) => Promise<boolean>;
  onAddWorkoutTemplate: (template: WorkoutTemplate) => Promise<boolean>;
  onDeleteWorkoutLog: (id: string) => void;
  onDeleteWorkoutTemplate: (id: string) => void;
  /** Recovery/Progress context feeding the set-recommendation engine. */
  recoveryData?: RecoveryData | null;
  progressDiagnosis?: ProgressDiagnosisResult | null;
  subscriptionState?: SubscriptionState | null;
  onNavigateToVaelorPlus?: () => void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  biomechanics?: ActiveProtocol;
}

type Flow = "search" | "templates" | "recent" | null;

const EASE = [0.16, 1, 0.3, 1] as const;
const CARD_HEADING = `${FONT.body} text-xs font-semibold uppercase tracking-[0.08em] ${TEXT.secondary}`;

/** Counts unique adherence days across workout logs (so 5 exercises on 1 day = 1 session). */
export function countDistinctWorkoutDays(
  logs: Pick<WorkoutLog, "timestamp" | "adherenceDay">[]
): number {
  return new Set(logs.map((w) => resolveAdherenceDay(w))).size;
}

export function TrainingScreen({
  answers,
  workoutLogs,
  workoutTemplates,
  onAddWorkoutLog,
  onAddWorkoutTemplate,
  onDeleteWorkoutLog,
  onDeleteWorkoutTemplate,
  recoveryData,
  progressDiagnosis,
  subscriptionState,
  onNavigateToVaelorPlus,
  onScroll,
  biomechanics,
}: TrainingScreenProps) {
  const isPremium = isPremiumAccess(subscriptionState, undefined, getCachedPaidEntitlementVerification());
  const [flow, setFlow] = useState<Flow>(null);
  const [showBuilder, setShowBuilder] = useState(false);
  const [loggingExercise, setLoggingExercise] = useState<Exercise | null>(null);
  const [loggingTemplate, setLoggingTemplate] = useState<WorkoutTemplate | null>(null);
  // Workout Templates + Set Recommendations are Vaelor Plus features. Basic
  // logging (search → sets) and Recent Workouts stay free.
  const [templatesLocked, setTemplatesLocked] = useState(false);
  const goUnlock = onNavigateToVaelorPlus ?? (() => {});

  const recentLogsForExercise = useMemo(() => {
    if (!loggingExercise) return [];
    return workoutLogs.filter((l) => l.exerciseName === loggingExercise.name);
  }, [loggingExercise, workoutLogs]);

  const recentWorkouts = useMemo(
    () => [...workoutLogs].sort((a, b) => b.timestamp - a.timestamp).slice(0, 20),
    [workoutLogs]
  );

  const [currentTime, setCurrentTime] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const handleLogSaved = async (log: WorkoutLog): Promise<boolean> => {
    setCurrentTime(Date.now());
    const saved = await onAddWorkoutLog(log);
    if (!saved) return false;
    setCurrentTime(Date.now());
    setLoggingExercise(null);
    setFlow(null);
    return true;
  };

  const handleTemplateLogged = async (logs: WorkoutLog[]): Promise<boolean | string> => {
    setCurrentTime(Date.now());
    let loggedCount = 0;
    for (const log of logs) {
      const saved = await onAddWorkoutLog(log);
      if (!saved) {
        return `Logged ${loggedCount} of ${logs.length} exercises — stopped on "${log.exerciseName}". Check health data consent in Profile ▸ Settings and device storage.`;
      }
      loggedCount += 1;
    }
    setCurrentTime(Date.now());
    setLoggingTemplate(null);
    setFlow(null);
    return true;
  };

  const isStale = Boolean(recoveryData?.isStale);
  const isCalibrated = Boolean(recoveryData?.calibrationComplete && !isStale);
  const calibrationProgress = recoveryData?.calibrationProgressDays ?? 0;
  const calibrationRequired = recoveryData?.calibrationRequiredDays ?? 7;
  const weightUnit: LoadUnit = answers.weightUnit === "lbs" ? "lbs" : "kg";

  const rawIntended = normalizeWorkoutFrequency(answers.activityLevel);
  const intendedFrequency = typeof rawIntended === "number" && Number.isFinite(rawIntended) ? rawIntended : 3;
  const weeklyWorkoutDays = useMemo(() => {
    const oneWeekAgoTs = shiftCalendarDays(currentTime, -7);
    const recent = workoutLogs.filter((w) => w.timestamp >= oneWeekAgoTs && w.timestamp <= currentTime);
    return countDistinctWorkoutDays(recent);
  }, [workoutLogs, currentTime]);
  const allTimeWorkoutDays = useMemo(() => countDistinctWorkoutDays(workoutLogs), [workoutLogs]);

  return (
    <div
      className={`@container flex flex-col w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${TEXT.primary} no-scrollbar ${FONT.body} relative`}
      onScroll={onScroll}
    >
      <AmbientPageGlow variant="training" />

      <div
        className={`${LAYOUT.screenGutter} space-y-6 relative z-10`}
        style={{ paddingBottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
      >
        {/* ── Header ── */}
        <div className="pt-2 pb-1 pr-12">
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className={`${TYPE.heading.title} sm:text-3xl`}
          >
            Training
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
            className={`${TYPE.body.secondary} mt-1.5`}
          >
            Log training sessions and see set recommendations built from your biometrics.
          </motion.p>
        </div>

        {/* ── Training Hub hero card / Calibration Banner ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.12 }}
          className={`${CARD_RADIUS} ${SURFACE.default} border ${BORDER.default} p-5 sm:p-6 space-y-5 relative overflow-hidden`}
        >
          {/* Subtle top-edge accent bar */}
          <div className="absolute inset-x-0 top-0 h-[2px] pointer-events-none z-20 bg-[var(--color-info-border)] shadow-[0_2px_10px_var(--color-info-border)]" />
          {/* Subtle downward gradient bleed from top edge */}
          <div className="absolute inset-x-0 top-0 h-28 pointer-events-none z-10 opacity-35 bg-gradient-to-b from-[var(--color-info-tint)] to-transparent" />

          <div className="relative z-10 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.info.tint} border ${COLOR.info.border} flex items-center justify-center shrink-0`}>
                  <Dumbbell className={`w-4 h-4 ${COLOR.info.text}`} />
                </div>
                <span className={`${CARD_HEADING} tabular-nums`}>
                  {isStale
                    ? "Training Hub · Paused"
                    : isCalibrated
                    ? "Training Hub"
                    : `Calibrating Training Volume: Day ${calibrationProgress}/${calibrationRequired}`}
                </span>
              </div>
              <span className={`${badge(isStale ? "warning" : isCalibrated ? "info" : "neutral")} shrink-0`}>
                {isStale ? "Paused" : isCalibrated ? "Ready" : "Calibrating"}
              </span>
            </div>

            <div className="flex items-baseline flex-wrap gap-x-2">
              <span className={NUMERIC.hero}>
                {isStale
                  ? weeklyWorkoutDays
                  : isCalibrated
                  ? intendedFrequency === 0 && weeklyWorkoutDays === 0
                    ? "Rest"
                    : weeklyWorkoutDays
                  : calibrationProgress}
              </span>
              <span className={`${NUMERIC.denominator} !text-[var(--text-primary)] font-semibold`}>
                {isStale || isCalibrated
                  ? intendedFrequency === 0
                    ? "this week (Rest Schedule)"
                    : `/ ${intendedFrequency} this week`
                  : `/ ${calibrationRequired} days`}
              </span>
            </div>

            <p className={`text-xs ${TEXT.secondary} leading-relaxed tabular-nums`}>
              {isStale
                ? "Paused — refresh sleep & food logs to resume personalized set recommendations."
                : isCalibrated
                ? `${allTimeWorkoutDays} workout ${allTimeWorkoutDays === 1 ? "day" : "days"} logged all-time. Log sessions, browse templates, and view set recommendations built from your biometrics.`
                : CALIBRATION_UNLOCK_COPY}
            </p>
          </div>
        </motion.div>

        {/* ── Action cards ── */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-3">
        {[
          { key: "search" as const, Icon: Search, title: "Search Workout", subtitle: "Find an exercise and log your sets", cta: "Open Search", locked: false },
          { key: "templates" as const, Icon: LayoutTemplate, title: "Workout Templates", subtitle: "Save training-day splits like Chest Day", cta: !isPremium ? "Unlock Templates" : "Manage Templates", locked: !isPremium },
          { key: "recent" as const, Icon: History, title: "Recent Workouts", subtitle: "Review and re-log past sessions", cta: "View History", locked: false },
        ].map((action, i) => (
          <motion.button
            key={action.key}
            type="button"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.16 + i * 0.07 }}
            onClick={() => {
              if (action.key === "templates" && !isPremium) setTemplatesLocked(true);
              else setFlow(action.key);
            }}
            className={`flex flex-col justify-between w-full ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:border-[var(--border-strong)] ${CARD_RADIUS} p-4 text-left active:scale-[0.985] transition-[transform,background-color,border-color] duration-150 ease-out group`}
          >
            <div className="flex items-center justify-between gap-2 w-full mb-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-8 h-8 ${RADIUS.md} ${COLOR.info.tint} border ${COLOR.info.border} flex items-center justify-center shrink-0`}>
                  <action.Icon className={`w-4 h-4 ${COLOR.info.text}`} />
                </div>
                <span className={`${FONT.display} text-base font-semibold ${TEXT.primary} truncate`}>
                  {action.title}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {action.key === "templates" && (
                  <span className={`${badge("neutral")} shrink-0 tabular-nums`}>
                    {workoutTemplates.length}/10
                  </span>
                )}
                {action.locked && (
                  <span className={`${badge("premium")} shrink-0`}>
                    <Lock className="w-3 h-3" />
                    Plus
                  </span>
                )}
              </div>
            </div>
            <p className={`${TYPE.body.secondary} flex-1`}>{action.subtitle}</p>
            <div className={`w-full flex items-center justify-between p-3 mt-4 ${RADIUS.md} ${COLOR.info.tint} group-hover:bg-[var(--color-info-border)] border ${COLOR.info.border} group-hover:border-[var(--color-info-ring)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] text-xs font-semibold ${TEXT.primary} transition-colors duration-150`}>
              <span>{action.cta}</span>
              <ChevronRight className={`w-4 h-4 ${COLOR.info.text} group-hover:translate-x-0.5 transition-transform shrink-0`} />
            </div>
          </motion.button>
        ))}
        </div>
      </div>

      {/* ── Search flow ── */}
      {flow === "search" && !loggingExercise && (
        <WorkoutSearchSheet
          onSelect={(exercise) => setLoggingExercise(exercise)}
          onCancel={() => setFlow(null)}
        />
      )}

      {/* ── Templates flow ── */}
      {flow === "templates" && !showBuilder && !loggingExercise && !loggingTemplate && (
        <TemplateListSheet
          templates={workoutTemplates}
          onAdd={() => setShowBuilder(true)}
          onSelectExercise={(exercise) => setLoggingExercise(exercise)}
          onLogTemplate={(template) => setLoggingTemplate(template)}
          onDelete={onDeleteWorkoutTemplate}
          onCancel={() => setFlow(null)}
        />
      )}
      {flow === "templates" && showBuilder && (
        <WorkoutTemplateBuilder
          onSave={async (template) => {
            const saved = await onAddWorkoutTemplate(template);
            if (saved) setShowBuilder(false);
            return saved;
          }}
          onCancel={() => setShowBuilder(false)}
        />
      )}
      {flow === "templates" && loggingTemplate && (
        <TemplateSessionModal
          template={loggingTemplate}
          answers={answers}
          biomechanics={biomechanics}
          workoutLogs={workoutLogs}
          recoveryData={recoveryData}
          progressDiagnosis={progressDiagnosis}
          isPremium={isPremium}
          onSave={handleTemplateLogged}
          onCancel={() => setLoggingTemplate(null)}
        />
      )}

      {/* ── Recent workouts flow ── */}
      {flow === "recent" && !loggingExercise && (
        <RecentWorkoutsSheet
          logs={recentWorkouts}
          weightUnit={weightUnit}
          onSelectExercise={(name) => setLoggingExercise(resolveExerciseOrFallback(name))}
          onDelete={onDeleteWorkoutLog}
          onCancel={() => setFlow(null)}
        />
      )}

      {/* ── Log modal — shared by every entry point above ── */}
      {loggingExercise && (
        <WorkoutLogModal
          exercise={loggingExercise}
          answers={answers}
          biomechanics={biomechanics}
          recentLogsForExercise={recentLogsForExercise}
          recoveryData={recoveryData}
          progressDiagnosis={progressDiagnosis}
          isPremium={isPremium}
          onUnlock={goUnlock}
          onSave={handleLogSaved}
          onCancel={() => setLoggingExercise(null)}
        />
      )}

      {/* ── Vaelor Plus gate for Workout Templates ── */}
      <LockedFeatureSheet
        feature="workoutTemplates"
        isOpen={templatesLocked}
        onDismiss={() => setTemplatesLocked(false)}
        onUnlock={() => { setTemplatesLocked(false); goUnlock(); }}
      />
    </div>
  );
}

// ─── Template list (browse existing templates before opening the builder) ───
interface TemplateListSheetProps {
  templates: WorkoutTemplate[];
  onAdd: () => void;
  onSelectExercise: (exercise: Exercise) => void;
  onLogTemplate: (template: WorkoutTemplate) => void;
  onDelete: (id: string) => void;
  onCancel: () => void;
}

function TemplateListSheet({ templates, onAdd, onSelectExercise, onLogTemplate, onDelete, onCancel }: TemplateListSheetProps) {
  useBackHandler(true, onCancel);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 z-[100] bg-[var(--backdrop-scrim)]" onClick={onCancel} />
      <div
        className={`relative z-[110] w-full max-w-md ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden ${ELEVATION.raised}`}
        style={{ maxHeight: "min(80vh, 560px)" }}
      >
        <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
          <SectionHeading asTitle variant="neutral">
            Workout Templates · <span className="tabular-nums">{templates.length}/10</span>
          </SectionHeading>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close workout templates"
            className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:text-[var(--text-primary)] transition-colors`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2">
          {templates.length === 0 ? (
            <p className={`text-xs ${TEXT.tertiary} text-center py-8`}>No templates yet.</p>
          ) : (
            templates.map((t) => (
              <div key={t.id} className={`${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} p-4`}>
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => setExpandedId(expandedId === t.id ? null : t.id)}
                    className="flex items-center gap-2 flex-1 min-w-0 text-left"
                  >
                    {expandedId === t.id
                      ? <ChevronDown className={`w-3.5 h-3.5 ${TEXT.tertiary} shrink-0`} />
                      : <ChevronRight className={`w-3.5 h-3.5 ${TEXT.tertiary} shrink-0`} />
                    }
                    <span className={`text-sm font-semibold ${TEXT.primary} truncate`}>{t.name}</span>
                    <span className={`text-xs ${TEXT.disabled} shrink-0 tabular-nums`}>{t.items.length} exercises</span>
                  </button>
                  <button
                    onClick={() => setConfirmingId(confirmingId === t.id ? null : t.id)}
                    className={`${TEXT.disabled} hover:text-[var(--color-danger-text)] transition-colors p-2 -m-2 shrink-0`}
                    aria-label={`Delete ${t.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {confirmingId === t.id && (
                  <div className={`flex items-center justify-between gap-3 mt-2 px-3 py-2 ${RADIUS.md} ${COLOR.danger.tint}`}>
                    <span className={`text-xs ${COLOR.danger.text}`}>Delete "{t.name}"?</span>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        onClick={() => setConfirmingId(null)}
                        className={`text-xs uppercase tracking-wide ${TEXT.disabled} hover:text-[var(--text-primary)] transition-colors`}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => { onDelete(t.id); setConfirmingId(null); }}
                        className={`text-xs uppercase tracking-wide font-semibold ${COLOR.danger.text} opacity-90 hover:opacity-100 transition-opacity`}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
                {expandedId === t.id && (
                  <>
                    <div className="flex flex-col gap-1 mt-2">
                      {t.items.map((item, i) => (
                        <button
                          key={i}
                          onClick={() => onSelectExercise(resolveExerciseOrFallback(item.exerciseName))}
                          className={`flex items-center justify-between text-xs ${TEXT.secondary} hover:text-[var(--text-primary)] transition-colors py-1`}
                        >
                          <span>{item.exerciseName}</span>
                          <span className={`${TEXT.tertiary} tabular-nums`}>{formatSetCount(item.targetSets)}</span>
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => onLogTemplate(t)}
                      className={`w-full mt-2.5 ${button("primary", "sm")} text-xs uppercase tracking-widest`}
                    >
                      Log Workout
                    </button>
                  </>
                )}
              </div>
            ))
          )}
        </div>

        {templates.length < 10 && (
          <div className={`px-4 py-3 border-t ${BORDER.hairline} shrink-0`}>
            <button
              onClick={onAdd}
              className={`flex items-center justify-center gap-2 w-full py-2.5 ${RADIUS.md} border border-dashed ${BORDER.default} hover:border-[var(--border-strong)] ${TEXT.secondary} hover:text-[var(--text-primary)] text-xs uppercase tracking-widest transition-colors`}
            >
              <Plus className="w-3.5 h-3.5" />
              New Template
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Recent workouts (history, tap to re-log) ───
interface RecentWorkoutsSheetProps {
  logs: WorkoutLog[];
  weightUnit: LoadUnit;
  onSelectExercise: (exerciseName: string) => void;
  onDelete: (id: string) => void;
  onCancel: () => void;
}

function RecentWorkoutsSheet({ logs, weightUnit, onSelectExercise, onDelete, onCancel }: RecentWorkoutsSheetProps) {
  useBackHandler(true, onCancel);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel]);

  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const exerciseMetaMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getExerciseLoadMetadata>>();
    for (const l of logs) {
      if (!map.has(l.exerciseName)) {
        const ex = resolveExerciseByNameOrAlias(l.exerciseName);
        if (ex) map.set(l.exerciseName, getExerciseLoadMetadata(ex));
      }
    }
    return map;
  }, [logs]);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 z-[100] bg-[var(--backdrop-scrim)]" onClick={onCancel} />
      <div
        className={`relative z-[110] w-full max-w-md ${BACKGROUND.raised} border ${BORDER.default} ${CARD_RADIUS} flex flex-col overflow-hidden ${ELEVATION.raised}`}
        style={{ maxHeight: "min(80vh, 560px)" }}
      >
        <div className={`flex items-center justify-between px-5 pt-4 pb-3 border-b ${BORDER.hairline} shrink-0`}>
          <SectionHeading asTitle variant="neutral">Recent Workouts</SectionHeading>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close recent workouts"
            className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:text-[var(--text-primary)] transition-colors`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {logs.length === 0 ? (
            <p className={`text-xs ${TEXT.tertiary} text-center py-8`}>Nothing logged yet.</p>
          ) : (
            <div className="flex flex-col gap-1">
              {logs.map((log) => {
                const dateLabel = new Date(log.timestamp).toLocaleDateString([], { month: "short", day: "numeric" });
                return (
                  <div
                    key={log.id}
                    className={`flex flex-col w-full ${RADIUS.md} hover:bg-[var(--surface-hover)] transition-colors`}
                  >
                    <div className="flex items-center gap-1 w-full">
                      <button
                        onClick={() => onSelectExercise(log.exerciseName)}
                        className="flex items-center justify-between gap-3 flex-1 min-w-0 text-left pl-4 pr-1 py-3"
                      >
                        <div className="min-w-0">
                          <span className={`text-sm ${TEXT.primary} block truncate`}>{log.exerciseName}</span>
                          <span className={`text-[11px] ${TEXT.disabled} tabular-nums`}>{dateLabel}</span>
                        </div>
                        <span className={`text-xs ${TEXT.tertiary} shrink-0 tabular-nums`}>
                          {formatSetCount(log.setsPerformed)}
                          {log.setLoads && log.setLoads.length > 0 && ` · ${formatExerciseLoadsSummary(log.setLoads, exerciseMetaMap.get(log.exerciseName), weightUnit)}`}
                        </span>
                      </button>
                      <button
                        onClick={() => setConfirmingId(confirmingId === log.id ? null : log.id)}
                        className={`${TEXT.disabled} hover:text-[var(--color-danger-text)] transition-colors p-2 mr-1 shrink-0`}
                        aria-label={`Delete ${log.exerciseName} log`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {confirmingId === log.id && (
                      <div className={`flex items-center justify-between gap-3 mx-3 mb-2 px-3 py-2 ${RADIUS.md} ${COLOR.danger.tint}`}>
                        <span className={`text-xs ${COLOR.danger.text}`}>Delete "{log.exerciseName}"?</span>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmingId(null)}
                            className={`text-xs uppercase tracking-wide ${TEXT.disabled} hover:text-[var(--text-primary)] transition-colors`}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => { onDelete(log.id); setConfirmingId(null); }}
                            className={`text-xs uppercase tracking-wide font-semibold ${COLOR.danger.text} opacity-90 hover:opacity-100 transition-opacity`}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
