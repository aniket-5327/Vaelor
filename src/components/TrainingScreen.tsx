/**
 * TrainingScreen — Training Tab
 *
 * Three entry points, all funneling into the same WorkoutLogModal: Search
 * Workout (browse the exercise database), Workout Templates (training-day
 * splits, max 10), and Recent Workouts (re-log from history). Mirrors
 * NutritionScreen's action-card hub pattern. See
 * docs/project/CLAUDE_MEMORY.md Session 7 for the original architecture spec.
 */

import { useState, useMemo } from "react";
import { motion } from "motion/react";
import { Search, LayoutTemplate, History, ChevronRight, ChevronDown, Plus, Lock, Trash2, X, Dumbbell } from "lucide-react";
import { COLOR, BACKGROUND, SURFACE, BORDER, TEXT } from "../styles/colors";
import { RADIUS, CARD_RADIUS } from "../styles/radii";
import { ELEVATION } from "../styles/elevation";
import { FONT } from "../styles/typography";
import { LAYOUT } from "../styles/spacing";
import { button } from "../styles/buttons";
import { Exercise, OnboardingAnswers, WorkoutLog, SubscriptionState, type ActiveProtocol } from "../types";
import { WorkoutTemplate } from "../utils/workoutTemplates";
import { isPremiumAccess } from "../utils/subscription";
import { resolveExerciseByNameOrAlias } from "../utils/exerciseSearch";
import { getCachedPaidEntitlementVerification } from "../utils/revenuecat";
import { formatSetCount } from "../utils/formatters";
import { getExerciseLoadMetadata, formatExerciseLoadsSummary } from "../utils/trainingLoadMetadata";
import type { RecoveryData } from "../utils/recoveryEngine";
import type { ProgressDiagnosisResult } from "../utils/progressDiagnosisEngine";
import { LockedFeatureSheet } from "./LockedFeatureSheet";
import { WorkoutSearchSheet } from "./Training/WorkoutSearchSheet";
import { WorkoutTemplateBuilder } from "./Training/WorkoutTemplateBuilder";
import { WorkoutLogModal } from "./Training/WorkoutLogModal";
import { TemplateSessionModal } from "./Training/TemplateSessionModal";
import { SectionHeading } from "./SectionHeading";
import { AmbientPageGlow } from "./AmbientPageGlow";

interface TrainingScreenProps {
  answers: OnboardingAnswers;
  workoutLogs: WorkoutLog[];
  workoutTemplates: WorkoutTemplate[];
  onAddWorkoutLog: (log: WorkoutLog) => void;
  onAddWorkoutTemplate: (template: WorkoutTemplate) => void;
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

  const handleLogSaved = (log: WorkoutLog) => {
    onAddWorkoutLog(log);
    setLoggingExercise(null);
    setFlow(null);
  };

  const handleTemplateLogged = (logs: WorkoutLog[]) => {
    logs.forEach(onAddWorkoutLog);
    setLoggingTemplate(null);
    setFlow(null);
  };

  return (
    <div
      className={`w-full h-full overflow-y-auto ${BACKGROUND.canvas} ${FONT.body} relative`}
      onScroll={onScroll}
      style={{ paddingBottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
    >
      <AmbientPageGlow variant="training" />

      {/* ── Header ── */}
      <div className={`${LAYOUT.screenGutter} pt-10 pb-8 max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full relative z-10`}>
        <div className="space-y-1">
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            className={`${FONT.display} text-3xl font-semibold tracking-tight ${TEXT.primary} mb-2`}
          >
            Training
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: EASE }}
            className={`${FONT.body} text-sm ${TEXT.secondary}`}
          >
            Log training sessions and see set recommendations built from your biometrics.
          </motion.p>
        </div>
      </div>

      {/* ── Main content ── */}
      <div className={`${LAYOUT.screenGutter} pt-0 flex flex-col ${LAYOUT.stackGap} max-w-lg @[768px]:max-w-none @[1280px]:max-w-[1400px] mx-auto w-full relative z-10`}>

        {/* ── Training Hub hero card / Calibration Banner ── */}
        {!recoveryData?.calibrationComplete ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.12 }}
            className={`${CARD_RADIUS} border ${COLOR.info.border} ${COLOR.info.tint} ${LAYOUT.cardPadding} flex items-start gap-4 relative overflow-hidden`}
          >
            <div className={`w-11 h-11 ${RADIUS.md} bg-gradient-to-br from-[var(--color-info-tint)] to-transparent border ${COLOR.info.border} flex items-center justify-center shrink-0 shadow-[0_0_15px_var(--icon-badge-glow-info-soft)] relative z-10`}>
              <Dumbbell className={`w-5 h-5 ${COLOR.info.text}`} />
            </div>
            <div className="flex flex-col gap-1.5 min-w-0 pt-0.5 relative z-10 flex-1">
              <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.info.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-info)]`}>
                Calibrating Training Volume: Day {recoveryData?.calibrationProgressDays ?? 0}/{recoveryData?.calibrationRequiredDays ?? 7}
              </span>
              <p className={`text-sm ${TEXT.secondary} leading-relaxed`}>
                Recommendations unlock after 7 consecutive days of complete nutrition and sleep tracking.
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.12 }}
            className={`${CARD_RADIUS} border ${COLOR.info.border} ${COLOR.info.tint} ${LAYOUT.cardPadding} flex items-start gap-4 relative overflow-hidden`}
          >
            <div className="absolute inset-0 bg-gradient-to-br from-[var(--card-sheen-info)] to-transparent pointer-events-none" />
            <div className={`w-11 h-11 ${RADIUS.md} bg-gradient-to-br from-[var(--color-info-tint)] to-transparent border ${COLOR.info.border} flex items-center justify-center shrink-0 shadow-[0_0_15px_var(--icon-badge-glow-info-soft)] relative z-10`}>
              <Dumbbell className={`w-5 h-5 ${COLOR.info.text}`} />
            </div>
            <div className="flex flex-col gap-2 min-w-0 pt-0.5 relative z-10 flex-1">
              <span className={`${FONT.body} text-xs uppercase tracking-[0.2em] ${COLOR.info.text} font-bold drop-shadow-[0_0_8px_var(--icon-badge-glow-info)]`}>
                Training Hub
              </span>
              <p className={`text-sm ${TEXT.secondary} leading-relaxed`}>
                Log training sessions, browse your templates, and see set recommendations built from your biometrics.
              </p>
            </div>
          </motion.div>
        )}

        {/* ── Action cards ── */}
        <div className="grid grid-cols-1 @[768px]:grid-cols-2 gap-2">
        {[
          { key: "search" as const, Icon: Search, title: "Search Workout", subtitle: "Find an exercise and log your sets", locked: false },
          { key: "templates" as const, Icon: LayoutTemplate, title: "Workout Templates", subtitle: "Save training-day splits like Chest Day", locked: !isPremium },
          { key: "recent" as const, Icon: History, title: "Recent Workouts", subtitle: "Review and re-log past sessions", locked: false },
        ].map((action, i) => (
          <motion.button
            key={action.key}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE, delay: 0.16 + i * 0.07 }}
            onClick={() => {
              if (action.key === "templates" && !isPremium) setTemplatesLocked(true);
              else setFlow(action.key);
            }}
            className={`flex items-center gap-4 w-full ${SURFACE.default} hover:bg-[var(--surface-hover)] border ${BORDER.default} hover:${BORDER.strong} ${CARD_RADIUS} p-4 text-left active:scale-[0.985] transition-all duration-150`}
          >
            <div className={`w-10 h-10 ${RADIUS.md} ${COLOR.info.tint} border ${COLOR.info.border} flex items-center justify-center shrink-0`}>
              <action.Icon className={COLOR.info.text} style={{ width: "18px", height: "18px" }} />
            </div>
            <div className="flex flex-col gap-0.5 flex-1 min-w-0">
              <span className={`text-sm font-semibold ${TEXT.primary} leading-snug tracking-wide`}>{action.title}</span>
              <span className={`text-xs ${TEXT.tertiary} leading-snug`}>{action.subtitle}</span>
            </div>
            {action.locked
              ? <Lock className={`w-3.5 h-3.5 ${COLOR.premium.text} shrink-0`} />
              : <ChevronRight className={`w-4 h-4 ${TEXT.tertiary} shrink-0`} />}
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
          onSave={(template) => {
            onAddWorkoutTemplate(template);
            setShowBuilder(false);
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
          onSelectExercise={(name) => setLoggingExercise(resolveExerciseByNameOrAlias(name) ?? { name, muscleGroup: "Full Body", equipment: "Bodyweight" })}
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
          <SectionHeading variant="training">
            Workout Templates · {templates.length}/10
          </SectionHeading>
          <button
            onClick={onCancel}
            className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col gap-2">
          {templates.length === 0 ? (
            <p className={`text-xs ${TEXT.tertiary} text-center py-8`}>No templates yet.</p>
          ) : (
            templates.map((t) => (
              <div key={t.id} className={`${SURFACE.subtle} border ${BORDER.hairline} ${RADIUS.md} p-3.5`}>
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
                    <span className={`text-xs ${TEXT.disabled} shrink-0`}>{t.items.length} exercises</span>
                  </button>
                  <button
                    onClick={() => setConfirmingId(confirmingId === t.id ? null : t.id)}
                    className={`${TEXT.disabled} hover:${COLOR.danger.text} transition-colors p-2 -m-2 shrink-0`}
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
                        className={`text-xs uppercase tracking-wide ${TEXT.disabled} hover:${TEXT.primary} transition-colors`}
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
                          onClick={() => onSelectExercise({ name: item.exerciseName, muscleGroup: "Full Body", equipment: "Bodyweight" })}
                          className={`flex items-center justify-between text-xs ${TEXT.secondary} hover:${TEXT.primary} transition-colors py-1`}
                        >
                          <span>{item.exerciseName}</span>
                          <span className={TEXT.tertiary}>{formatSetCount(item.targetSets)}</span>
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
              className={`flex items-center justify-center gap-2 w-full py-2.5 ${RADIUS.md} border border-dashed ${BORDER.default} ${TEXT.secondary} hover:${TEXT.primary} text-xs uppercase tracking-widest transition-colors`}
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
  onSelectExercise: (exerciseName: string) => void;
  onDelete: (id: string) => void;
  onCancel: () => void;
}

function RecentWorkoutsSheet({ logs, onSelectExercise, onDelete, onCancel }: RecentWorkoutsSheetProps) {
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
          <SectionHeading variant="training">Recent Workouts</SectionHeading>
          <button
            onClick={onCancel}
            className={`p-3 ${RADIUS.full} ${SURFACE.default} hover:bg-[var(--surface-hover)] ${TEXT.tertiary} hover:${TEXT.primary} transition-colors`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {logs.length === 0 ? (
            <p className={`text-xs ${TEXT.tertiary} text-center py-8`}>Nothing logged yet.</p>
          ) : (
            <div className="flex flex-col gap-1">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className={`flex items-center gap-1 w-full ${RADIUS.md} hover:bg-[var(--surface-hover)] transition-colors`}
                >
                  <button
                    onClick={() => onSelectExercise(log.exerciseName)}
                    className="flex items-center justify-between gap-3 flex-1 min-w-0 text-left pl-3.5 pr-1 py-3"
                  >
                    <span className={`text-sm ${TEXT.primary} truncate`}>{log.exerciseName}</span>
                    <span className={`text-xs ${TEXT.tertiary} shrink-0`}>
                      {formatSetCount(log.setsPerformed)}
                      {log.setLoads && log.setLoads.length > 0 && ` · ${formatExerciseLoadsSummary(log.setLoads, exerciseMetaMap.get(log.exerciseName))}`}
                    </span>
                  </button>
                  <button
                    onClick={() => onDelete(log.id)}
                    className={`${TEXT.disabled} hover:${COLOR.danger.text} transition-colors p-2 mr-1 shrink-0`}
                    aria-label={`Delete ${log.exerciseName} log`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
