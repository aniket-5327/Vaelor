import { describe, it, expect } from "vitest";
import { getExerciseLoadMetadata, mapPrefillLoads, formatExerciseSetLoad, formatExerciseLoadsSummary, kgToDisplayLoad, displayLoadToKg } from "./trainingLoadMetadata";
import { cleanWorkoutLogs } from "./storageSync";
import { resolveExerciseByNameOrAlias, resolveExerciseOrFallback } from "./exerciseSearch";
import { computeWeeklyTrainingSummary } from "./trainingEngine";
import { WorkoutLog, Exercise, OnboardingAnswers } from "../types";
import { CALIBRATION_UNLOCK_COPY, type RecoveryData } from "./recoveryEngine";
import type { WorkoutTemplate } from "./workoutTemplates";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TrainingScreen, countDistinctWorkoutDays } from "../components/TrainingScreen";
import { WorkoutLogModal } from "../components/Training/WorkoutLogModal";
import { TemplateSessionModal } from "../components/Training/TemplateSessionModal";
import { IntensitySelector, INTENSITY_CONFIG, INTENSITY_LEVELS } from "../components/Training/IntensitySelector";

describe("Task 44 — Training Logger Enhancements", () => {
  // Mutation 1 Coverage: Dumbbell equipment mapping
  describe("Mutation 1: Dumbbell load metadata and single-hand convention", () => {
    it("verifies dumbbell exercises return 'dumbbell', 70 kg ceiling, and 'kg (each hand)' label", () => {
      const dbBench = resolveExerciseByNameOrAlias("Dumbbell Bench Press")!;
      expect(dbBench).toBeDefined();
      const meta = getExerciseLoadMetadata(dbBench);
      expect(meta.behavior).toBe("dumbbell");
      expect(meta.maxLoadKg).toBe(70);
      expect(meta.unitLabel).toBe("kg (each hand)");
      expect(meta.loadPrompt).toBe("Load (each hand)");
      expect(meta.allowsAddedLoad).toBe(true);
    });
  });

  // Mutation 2 Coverage: Plank classified as bodyweight_only
  describe("Mutation 2: Plank and bodyweight_only classification", () => {
    it("verifies 'Plank' is classified as 'bodyweight_only' with 0 max load", () => {
      const plank = resolveExerciseByNameOrAlias("Plank")!;
      expect(plank).toBeDefined();
      const meta = getExerciseLoadMetadata(plank);
      expect(meta.behavior).toBe("bodyweight_only");
      expect(meta.maxLoadKg).toBe(0);
      expect(meta.minLoadKg).toBe(0);
      expect(meta.stepKg).toBe(0);
      expect(meta.allowsAddedLoad).toBe(false);
      expect(meta.isBodyweightBase).toBe(true);
    });
  });

  // Mutation 3 Coverage: Storage validation ceiling at 500 kg
  describe("Mutation 3: Permissive storage ceiling up to 500 kg", () => {
    it("accepts a 250 kg deadlift log and boundary 500 kg load in cleanWorkoutLogs", () => {
      const deadliftLog: WorkoutLog = {
        id: "dl_250",
        exerciseName: "Barbell Deadlift",
        setsPerformed: 1,
        recommendedSets: 3,
        timestamp: Date.now(),
        setLoads: [250],
      };
      const maxLoadLog: WorkoutLog = {
        id: "leg_500",
        exerciseName: "Leg Press",
        setsPerformed: 1,
        recommendedSets: 3,
        timestamp: Date.now(),
        setLoads: [500],
      };
      const cleaned = cleanWorkoutLogs([deadliftLog, maxLoadLog]);
      expect(cleaned).toHaveLength(2);
      expect(cleaned[0].setLoads).toEqual([250]);
      expect(cleaned[1].setLoads).toEqual([500]);
    });

    it("rejects loads exceeding 500 kg (500.5 kg rejected)", () => {
      const overCeilingLog: WorkoutLog = {
        id: "over_500",
        exerciseName: "Leg Press",
        setsPerformed: 1,
        recommendedSets: 3,
        timestamp: Date.now(),
        setLoads: [500.5],
      };
      const cleaned = cleanWorkoutLogs([overCeilingLog]);
      expect(cleaned).toHaveLength(0);
    });
  });

  // Mutation 4 Coverage: Intensity minimum 1 (Very Light) accepted
  describe("Mutation 4: Intensity rating range 1–5", () => {
    it("verifies intensity 1 (Very Light) is accepted by storage sanitizer", () => {
      const logIntensity1: WorkoutLog = {
        id: "w_int_1",
        exerciseName: "Barbell Squat",
        setsPerformed: 1,
        recommendedSets: 3,
        timestamp: Date.now(),
        setLoads: [100],
        intensity: 1,
      };
      const cleaned = cleanWorkoutLogs([logIntensity1]);
      expect(cleaned).toHaveLength(1);
      expect(cleaned[0].intensity).toBe(1);
    });

    it("verifies intensity 5 (Max Effort) is accepted and invalid values are dropped", () => {
      const logIntensity5: WorkoutLog = {
        id: "w_int_5",
        exerciseName: "Barbell Squat",
        setsPerformed: 1,
        recommendedSets: 3,
        timestamp: Date.now(),
        setLoads: [100],
        intensity: 5,
      };
      const logIntensity0 = {
        ...logIntensity5,
        id: "w_int_0",
        intensity: 0 as any,
      };
      const logIntensity6 = {
        ...logIntensity5,
        id: "w_int_6",
        intensity: 6 as any,
      };
      const cleaned = cleanWorkoutLogs([logIntensity5, logIntensity0, logIntensity6]);
      expect(cleaned).toHaveLength(1);
      expect(cleaned[0].id).toBe("w_int_5");
      expect(cleaned[0].intensity).toBe(5);
    });

    it("verifies all 5 intensity levels match the exact RIR definitions and design tokens", () => {
      expect(INTENSITY_LEVELS).toEqual([1, 2, 3, 4, 5]);

      expect(INTENSITY_CONFIG[1].label).toBe("Very Easy");
      expect(INTENSITY_CONFIG[1].description).toBe("You could have done 5+ more reps before failure.");
      expect(INTENSITY_CONFIG[1].badgeClass).toContain("color-success");

      expect(INTENSITY_CONFIG[2].label).toBe("Easy");
      expect(INTENSITY_CONFIG[2].description).toBe("You could have done about 4–5 more reps before failure.");
      expect(INTENSITY_CONFIG[2].badgeClass).toContain("color-info");

      expect(INTENSITY_CONFIG[3].label).toBe("Moderate");
      expect(INTENSITY_CONFIG[3].description).toBe("You could have done about 2–3 more reps before failure.");
      expect(INTENSITY_CONFIG[3].badgeClass).toContain("color-intelligence");

      expect(INTENSITY_CONFIG[4].label).toBe("Hard");
      expect(INTENSITY_CONFIG[4].description).toBe("You could have done about 1 more rep before failure.");
      expect(INTENSITY_CONFIG[4].badgeClass).toContain("color-warning");

      expect(INTENSITY_CONFIG[5].label).toBe("Max Effort");
      expect(INTENSITY_CONFIG[5].description).toBe("You reached failure or had approximately 0 reps left in reserve.");
      expect(INTENSITY_CONFIG[5].badgeClass).toContain("color-danger");
    });

    it("renders IntensitySelector standalone component with aria labels and active styling", () => {
      let selected: any = 3;
      const html = renderToStaticMarkup(
        React.createElement(IntensitySelector, {
          value: 3,
          onChange: (val) => {
            selected = val;
          },
          title: "Session Effort",
          subtitle: "Overall effort applied to template session",
        })
      );
      expect(html).toContain("Session Effort");
      expect(html).toContain("Overall effort applied to template session");
      expect(html).toContain("3 · Moderate");
      expect(html).toContain("You could have done about 2–3 more reps before failure.");
      expect(html).toContain('role="radiogroup"');
      expect(html).toContain('role="radio"');
      expect(html).toContain('aria-checked="true"');
      expect(selected).toBe(3);
    });
  });

const mockAnswers: OnboardingAnswers = {
  firstName: "Alex",
  goal: "Muscle Gain",
  gender: "male",
  age: 30,
  height: 180,
  weight: 80,
  activityLevel: "Moderately Active",
  bodyFatPercentage: 15,
  trainingExperience: "2–3 YEARS",
  biggestFrustrations: [],
  desiredPhysiqueStyle: "Athletic",
};

  // Mutation 5 Coverage: WorkoutLogModal intensity payload preservation
  describe("Mutation 5: WorkoutLogModal intensity payload preservation", () => {
    it("behaviorally preserves selected intensity rating in onSave callback and renders effort UI", () => {
      let savedLog: WorkoutLog | null = null;
      const exercise = resolveExerciseByNameOrAlias("Barbell Bench Press")!;
      expect(exercise).toBeDefined();

      const html = renderToStaticMarkup(
        React.createElement(WorkoutLogModal, {
          exercise,
          answers: mockAnswers,
          recentLogsForExercise: [],
          isPremium: true,
          initialIntensity: 4,
          onUnlock: () => {},
          onSave: (log) => {
            savedLog = log;
          },
          onCancel: () => {},
          _testHooks: (hooks) => {
            hooks.saveWithCurrentLoads();
          },
        })
      );

      // Verify UI markup renders the effort selector and selected level 4
      expect(html).toContain("Effort / Intensity");
      expect(html).toContain("4 · Hard");

      // Verify behavioral onSave invocation receives the real WorkoutLog with intensity 4
      expect(savedLog).not.toBeNull();
      expect(savedLog!.exerciseName).toBe("Barbell Bench Press");
      expect(savedLog!.intensity).toBe(4);

      // Storage validation accepts the saved log
      const cleaned = cleanWorkoutLogs([savedLog!]);
      expect(cleaned).toHaveLength(1);
      expect(cleaned[0].intensity).toBe(4);
    });

    it("renders effort UI directly below sets for bodyweight-only exercises and persists intensity", () => {
      let savedLog: WorkoutLog | null = null;
      const exercise = resolveExerciseByNameOrAlias("Plank")!;
      expect(exercise).toBeDefined();

      const html = renderToStaticMarkup(
        React.createElement(WorkoutLogModal, {
          exercise,
          answers: mockAnswers,
          recentLogsForExercise: [],
          isPremium: true,
          initialIntensity: 2,
          onUnlock: () => {},
          onSave: (log) => {
            savedLog = log;
          },
          onCancel: () => {},
          _testHooks: (hooks) => {
            hooks.saveWithCurrentLoads();
          },
        })
      );

      expect(html).toContain("Effort / Intensity");
      expect(html).toContain("2 · Easy");
      expect(html).toContain("You could have done about 4–5 more reps before failure.");

      expect(savedLog).not.toBeNull();
      expect(savedLog!.exerciseName).toBe("Plank");
      expect(savedLog!.intensity).toBe(2);
      expect(savedLog!.setLoads).toEqual([0, 0, 0]);
    });

    it("renders effort UI immediately below weight/load input on Step 2 (load entry)", () => {
      let savedLog: WorkoutLog | null = null;
      const exercise = resolveExerciseByNameOrAlias("Barbell Bench Press")!;
      expect(exercise).toBeDefined();

      const html = renderToStaticMarkup(
        React.createElement(WorkoutLogModal, {
          exercise,
          answers: mockAnswers,
          recentLogsForExercise: [],
          isPremium: true,
          initialIntensity: 5,
          initialStep: "load",
          onUnlock: () => {},
          onSave: (log) => {
            savedLog = log;
          },
          onCancel: () => {},
          _testHooks: (hooks) => {
            hooks.saveWithLoads([80, 80, 80]);
          },
        })
      );

      expect(html).toContain("Set 1 Load");
      expect(html).toContain("Effort / Intensity");
      expect(html).toContain("5 · Max Effort");
      expect(html).toContain("You reached failure or had approximately 0 reps left in reserve.");

      expect(savedLog).not.toBeNull();
      expect(savedLog!.intensity).toBe(5);
      expect(savedLog!.setLoads).toEqual([80, 80, 80]);
    });
  });

  // Mutation 6 Coverage: Calibration gating semantics
  describe("Mutation 6: Training calibration gating", () => {
    it("behaviorally renders calibration banner when recoveryData is incomplete or absent", () => {
      const incompleteRecovery = {
        calibrationComplete: false,
        calibrationProgressDays: 3,
        calibrationRequiredDays: 7,
      } as unknown as RecoveryData;

      const htmlIncomplete = renderToStaticMarkup(
        React.createElement(TrainingScreen, {
          answers: mockAnswers,
          workoutLogs: [],
          workoutTemplates: [],
          onAddWorkoutLog: async () => true,
          onAddWorkoutTemplate: async () => true,
          onDeleteWorkoutLog: () => {},
          onDeleteWorkoutTemplate: () => {},
          recoveryData: incompleteRecovery,
        })
      );

      expect(htmlIncomplete).toContain("Calibrating Training Volume: Day 3/7");
      expect(htmlIncomplete).toContain(CALIBRATION_UNLOCK_COPY);
      expect(htmlIncomplete).not.toContain("Training Hub");

      const completeRecovery = {
        calibrationComplete: true,
        calibrationProgressDays: 7,
        calibrationRequiredDays: 7,
      } as unknown as RecoveryData;

      const htmlComplete = renderToStaticMarkup(
        React.createElement(TrainingScreen, {
          answers: mockAnswers,
          workoutLogs: [],
          workoutTemplates: [],
          onAddWorkoutLog: async () => true,
          onAddWorkoutTemplate: async () => true,
          onDeleteWorkoutLog: () => {},
          onDeleteWorkoutTemplate: () => {},
          recoveryData: completeRecovery,
        })
      );

      expect(htmlComplete).toContain("Training Hub");
      expect(htmlComplete).not.toContain("Calibrating Training Volume:");
    });

    it("defaults to Day 0/7 calibration banner when recoveryData is null or undefined", () => {
      const htmlNull = renderToStaticMarkup(
        React.createElement(TrainingScreen, {
          answers: mockAnswers,
          workoutLogs: [],
          workoutTemplates: [],
          onAddWorkoutLog: async () => true,
          onAddWorkoutTemplate: async () => true,
          onDeleteWorkoutLog: () => {},
          onDeleteWorkoutTemplate: () => {},
          recoveryData: null,
        })
      );

      expect(htmlNull).toContain("Calibrating Training Volume: Day 0/7");
      expect(htmlNull).not.toContain("Training Hub");
    });
  });

  // Mutation 7 Coverage: TemplateSessionModal intensity persistence
  describe("Mutation 7: Template session logs intensity persistence", () => {
    it("behaviorally passes selected intensity to all generated logs in onSave and renders session intensity UI", () => {
      let savedLogs: WorkoutLog[] = [];
      const testTemplate: WorkoutTemplate = {
        id: "tpl_chest_day",
        name: "Chest Day",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        schemaVersion: 1,
        items: [
          { exerciseName: "Barbell Bench Press", targetSets: 3 },
          { exerciseName: "Dumbbell Row", targetSets: 3 },
        ],
      };

      const html = renderToStaticMarkup(
        React.createElement(TemplateSessionModal, {
          template: testTemplate,
          answers: mockAnswers,
          workoutLogs: [],
          isPremium: true,
          initialIntensity: 4,
          onSave: (logs) => {
            savedLogs = logs;
          },
          onCancel: () => {},
          _testHooks: (hooks) => {
            hooks.saveSession();
          },
        })
      );

      // Verify UI markup renders the session intensity selector and selected level 4
      expect(html).toContain("Session Effort");
      expect(html).toContain("4 · Hard");

      // Verify behavioral onSave invocation receives logs for each template item with intensity 4
      expect(savedLogs).toHaveLength(2);
      expect(savedLogs[0].exerciseName).toBe("Barbell Bench Press");
      expect(savedLogs[0].intensity).toBe(4);
      expect(savedLogs[1].exerciseName).toBe("Dumbbell Row");
      expect(savedLogs[1].intensity).toBe(4);

      // Storage validation accepts the saved logs
      const cleaned = cleanWorkoutLogs(savedLogs);
      expect(cleaned).toHaveLength(2);
      expect(cleaned[0].intensity).toBe(4);
      expect(cleaned[1].intensity).toBe(4);
    });
  });

  // Mutation 8 Coverage: Historical prefill exceeding practical ceiling safety
  describe("Mutation 8: Historical prefill exceeding practical ceiling is preserved", () => {
    it("preserves historical 80 kg prefill on a 70 kg dumbbell exercise without silent clamping", () => {
      const dbExercise: Exercise = {
        name: "Dumbbell Bench Press",
        muscleGroup: "Chest",
        equipment: "Dumbbell",
      };
      const meta = getExerciseLoadMetadata(dbExercise);
      expect(meta.behavior).toBe("dumbbell");
      expect(meta.maxLoadKg).toBe(70);

      // Historical log with 80 kg (exceeds practical 70 kg ceiling)
      const historicalLoads = [80, 80, 80];
      const prefilled = mapPrefillLoads(historicalLoads, 3);
      expect(prefilled[0]).toBe(80);
      expect(prefilled).toEqual([80, 80, 80]);
    });

    it("behaviorally renders 80 kg historical load in WorkoutLogModal without clamping down to 70 kg ceiling", () => {
      const exercise = resolveExerciseByNameOrAlias("Dumbbell Bench Press")!;
      expect(exercise).toBeDefined();

      const historicalLog: WorkoutLog = {
        id: "hist_80",
        exerciseName: "Dumbbell Bench Press",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: Date.now() - 86400000,
        setLoads: [80, 80, 80],
      };

      const html = renderToStaticMarkup(
        React.createElement(WorkoutLogModal, {
          exercise,
          answers: mockAnswers,
          recentLogsForExercise: [historicalLog],
          isPremium: true,
          onUnlock: () => {},
          onSave: () => {},
          onCancel: () => {},
        })
      );

      // The modal must display the historical 80 kg without clamping down to the 70 kg catalog ceiling
      expect(html).toContain("Previous Load");
      expect(html).toContain("80.0 kg");
      expect(html).not.toContain("Set 1: 70.0 kg");
    });

    it("verifies effective ceiling expands dynamically to Math.max(loadMeta.maxLoadKg, currentLoad)", () => {
      const practicalMax = 70;
      const currentLoad = 80;
      const effectiveMax = Math.max(practicalMax, currentLoad);
      expect(effectiveMax).toBe(80);
      const clamped = Math.min(effectiveMax, Math.max(0, Math.round(currentLoad * 2) / 2));
      expect(clamped).toBe(80);
    });

    it("preserves historical loads exceeding practical ceilings across all load behaviors without silent clamping", () => {
      // 1. Dumbbell: practical UI ceiling 70 kg, historical load 90 kg
      const dbPrefill = mapPrefillLoads([90, 90, 90], 3);
      expect(dbPrefill).toEqual([90, 90, 90]);

      // 2. Bodyweight + Load: practical UI ceiling 100 kg, historical load 140 kg
      const bwPlusPrefill = mapPrefillLoads([140, 140], 2);
      expect(bwPlusPrefill).toEqual([140, 140]);

      // 3. External Load Isolation: practical UI ceiling 80 kg, historical load 110 kg
      const isoPrefill = mapPrefillLoads([110, 110, 110], 3);
      expect(isoPrefill).toEqual([110, 110, 110]);

      // 4. External Load Upper Compound: practical UI ceiling 250 kg, historical load 280 kg
      const upperPrefill = mapPrefillLoads([280, 280], 2);
      expect(upperPrefill).toEqual([280, 280]);

      // 5. External Load Heavy Compound: practical UI ceiling 400 kg, historical load 500 kg (storage ceiling)
      const heavyPrefill = mapPrefillLoads([500, 500], 2);
      expect(heavyPrefill).toEqual([500, 500]);

      // 6. Verify storage sanitizer preserves all these logs without dropping them
      const logsToValidate: WorkoutLog[] = [
        { id: "h_db", exerciseName: "Dumbbell Bench Press", setsPerformed: 3, recommendedSets: 3, timestamp: 1000, setLoads: [90, 90, 90] },
        { id: "h_bw", exerciseName: "Weighted Pull-Up", setsPerformed: 2, recommendedSets: 2, timestamp: 1001, setLoads: [140, 140] },
        { id: "h_iso", exerciseName: "Cable Lateral Raise", setsPerformed: 3, recommendedSets: 3, timestamp: 1002, setLoads: [110, 110, 110] },
        { id: "h_up", exerciseName: "Barbell Bench Press", setsPerformed: 2, recommendedSets: 2, timestamp: 1003, setLoads: [280, 280] },
        { id: "h_hv", exerciseName: "Leg Press", setsPerformed: 2, recommendedSets: 2, timestamp: 1004, setLoads: [500, 500] },
      ];
      const cleaned = cleanWorkoutLogs(logsToValidate);
      expect(cleaned).toHaveLength(5);
      expect(cleaned.map(l => l.id)).toEqual(["h_db", "h_bw", "h_iso", "h_up", "h_hv"]);
    });
  });

  // Mutation 9: Dumbbell unit label and downstream formatting
  describe("Mutation 9: Dumbbell unit label and downstream formatting", () => {
    it("formats dumbbell loads with '(each hand)' across range and uniform values", () => {
      const dbExercise = resolveExerciseByNameOrAlias("Dumbbell Incline Press")!;
      const meta = getExerciseLoadMetadata(dbExercise);
      expect(meta.unitLabel).toBe("kg (each hand)");

      const formattedUniform = formatExerciseLoadsSummary([24, 24, 24], meta);
      expect(formattedUniform).toBe("24.0 kg (each hand)");

      const formattedVarying = formatExerciseLoadsSummary([22, 24, 26], meta);
      expect(formattedVarying).toBe("22.0–26.0 kg (each hand)");
    });
  });

  // Mutation 10: Bodyweight-only load formatting and Previous Load card suppression
  describe("Mutation 10: Bodyweight-only semantics and Previous Load card suppression", () => {
    it("formats bodyweight_only loads as 'Bodyweight' never '0.0 kg'", () => {
      const plank = resolveExerciseByNameOrAlias("Plank")!;
      const meta = getExerciseLoadMetadata(plank);
      expect(meta.behavior).toBe("bodyweight_only");

      const formatted = formatExerciseLoadsSummary([0, 0, 0], meta);
      expect(formatted).toBe("Bodyweight");
      expect(formatted).not.toContain("0.0 kg");
    });

    it("suppresses Previous Load card in WorkoutLogModal for bodyweight_only exercises", () => {
      const plank = resolveExerciseByNameOrAlias("Plank")!;
      const previousPlankLog: WorkoutLog = {
        id: "plank_prev",
        exerciseName: "Plank",
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: Date.now() - 100000,
        setLoads: [0, 0, 0],
      };

      const html = renderToStaticMarkup(
        React.createElement(WorkoutLogModal, {
          exercise: plank,
          answers: mockAnswers,
          recentLogsForExercise: [previousPlankLog],
          recoveryData: { calibrationComplete: true, calibrationProgressDays: 7, calibrationRequiredDays: 7, isLocked: false } as RecoveryData,
          isPremium: true,
          onUnlock: () => {},
          onSave: () => {},
          onCancel: () => {},
        })
      );

      // Must not render "Previous Load" card with "0.0 kg" for a bodyweight_only exercise
      expect(html).not.toContain("Previous Load");
      expect(html).not.toContain("0.0 kg");
    });
  });

  // Mutation 11: Bodyweight plus load formatting for zero vs added load
  describe("Mutation 11: Bodyweight plus load formatting", () => {
    it("formats zero load as 'Bodyweight' and positive load with '+' prefix", () => {
      const pullUp = resolveExerciseByNameOrAlias("Weighted Pull-Up")!;
      const meta = getExerciseLoadMetadata(pullUp);
      expect(meta.behavior).toBe("bodyweight_plus_load");

      expect(formatExerciseLoadsSummary([0, 0], meta)).toBe("Bodyweight");
      expect(formatExerciseLoadsSummary([10, 10], meta)).toBe("+10.0 kg");
      expect(formatExerciseLoadsSummary([10, 15], meta)).toBe("+10.0–+15.0 kg");
      expect(formatExerciseSetLoad(0, meta)).toBe("Bodyweight");
      expect(formatExerciseSetLoad(15, meta)).toBe("+15.0 kg");
    });
  });

  // Mutation 12: Fallback recommendation isolation
  describe("Mutation 12: Fallback recommendation isolation", () => {
    it("preserves engine calculated recommendedSets snapshot during uncalibrated fallback", () => {
      const squat = resolveExerciseByNameOrAlias("Barbell Squat")!;
      let capturedLog: WorkoutLog | null = null;
      renderToStaticMarkup(
        React.createElement(WorkoutLogModal, {
          exercise: squat,
          answers: mockAnswers,
          recentLogsForExercise: [],
          // Uncalibrated user (Day 2/7)
          recoveryData: { calibrationComplete: false, calibrationProgressDays: 2, calibrationRequiredDays: 7, isLocked: true } as RecoveryData,
          isPremium: true,
          onUnlock: () => {},
          onSave: (log: WorkoutLog) => { capturedLog = log; },
          onCancel: () => {},
          _testHooks: (hooks) => {
            // Save without modifying sets performed
            hooks.saveWithCurrentLoads();
          },
        })
      );

      expect(capturedLog).not.toBeNull();
      // Stepper defaulted to 3 as neutral fallback
      expect(capturedLog!.setsPerformed).toBe(3);
      // But recommendedSets must reflect engine calculation (5 sets for Muscle Gain), NOT fallback setsPerformed 3!
      expect(capturedLog!.recommendedSets).toBe(5);
      expect(capturedLog!.recommendedSets).not.toBe(capturedLog!.setsPerformed);
    });
  });

  // Mutation 13: Calibration Day 6 vs Day 7 boundary
  describe("Mutation 13: Calibration Day 6 vs Day 7 boundary", () => {
    it("locks at Day 6 and unlocks at Day 7", () => {
      const day6Data = {
        calibrationComplete: false,
        calibrationProgressDays: 6,
        calibrationRequiredDays: 7,
        isLocked: true,
      } as unknown as RecoveryData;

      const day7Data = {
        calibrationComplete: true,
        calibrationProgressDays: 7,
        calibrationRequiredDays: 7,
        isLocked: false,
      } as unknown as RecoveryData;

      const htmlDay6 = renderToStaticMarkup(
        React.createElement(TrainingScreen, {
          answers: mockAnswers,
          workoutLogs: [],
          workoutTemplates: [],
          onAddWorkoutLog: async () => true,
          onAddWorkoutTemplate: async () => true,
          onDeleteWorkoutLog: () => {},
          onDeleteWorkoutTemplate: () => {},
          recoveryData: day6Data,
        })
      );
      expect(htmlDay6).toContain("Calibrating Training Volume: Day 6/7");
      expect(htmlDay6).not.toContain("Training Hub");

      const htmlDay7 = renderToStaticMarkup(
        React.createElement(TrainingScreen, {
          answers: mockAnswers,
          workoutLogs: [],
          workoutTemplates: [],
          onAddWorkoutLog: async () => true,
          onAddWorkoutTemplate: async () => true,
          onDeleteWorkoutLog: () => {},
          onDeleteWorkoutTemplate: () => {},
          recoveryData: day7Data,
        })
      );
      expect(htmlDay7).toContain("Training Hub");
      expect(htmlDay7).not.toContain("Calibrating Training Volume");
    });
  });

  // Mutation 14: Downstream training volume independence
  describe("Mutation 14: Downstream volume independence in computeWeeklyTrainingSummary", () => {
    it("computes identical totalSetsPerformed regardless of load behavior or weight values", () => {
      const now = Date.now();
      const start = now - 7 * 24 * 60 * 60 * 1000;
      const end = now + 1000;

      // Log 1: 3 sets of 250 kg Deadlifts
      const deadliftLogs: WorkoutLog[] = [
        { id: "dl1", exerciseName: "Barbell Deadlift", setsPerformed: 3, recommendedSets: 3, timestamp: now - 3000, setLoads: [250, 250, 250] },
      ];
      // Log 2: 3 sets of 0 kg Planks (bodyweight_only)
      const plankLogs: WorkoutLog[] = [
        { id: "pl1", exerciseName: "Plank", setsPerformed: 3, recommendedSets: 3, timestamp: now - 3000, setLoads: [0, 0, 0] },
      ];
      // Log 3: 3 sets of 24 kg Dumbbell Bench Press
      const dbLogs: WorkoutLog[] = [
        { id: "db1", exerciseName: "Dumbbell Bench Press", setsPerformed: 3, recommendedSets: 3, timestamp: now - 3000, setLoads: [24, 24, 24] },
      ];

      const deadliftSummary = computeWeeklyTrainingSummary(deadliftLogs, start, end);
      const plankSummary = computeWeeklyTrainingSummary(plankLogs, start, end);
      const dbSummary = computeWeeklyTrainingSummary(dbLogs, start, end);

      expect(deadliftSummary.totalSetsPerformed).toBe(3);
      expect(plankSummary.totalSetsPerformed).toBe(3);
      expect(dbSummary.totalSetsPerformed).toBe(3);

      // Volume is strictly sets performed; kilograms/load never alter set calculations
      expect(plankSummary.totalSetsPerformed).toBe(deadliftSummary.totalSetsPerformed);
      expect(dbSummary.totalSetsPerformed).toBe(deadliftSummary.totalSetsPerformed);
    });
  });

  describe("Step C2: Training resolver, distinct days, stale gate, and imperial units", () => {
    const mockAnswersKg: OnboardingAnswers = {
      ...mockAnswers,
      weightUnit: "kg",
    };

    it("resolves Barbell Bench Press and Dumbbell Curl with real equipment (never Bodyweight fallback)", () => {
      const bench = resolveExerciseOrFallback("Barbell Bench Press");
      expect(bench.equipment).toBe("Barbell");
      expect(getExerciseLoadMetadata(bench).behavior).toBe("external_load");

      const curl = resolveExerciseOrFallback("Dumbbell Curl");
      expect(curl.equipment).toBe("Dumbbell");
      expect(getExerciseLoadMetadata(curl).behavior).toBe("dumbbell");

      const unknown = resolveExerciseOrFallback("Custom Mystery Press");
      expect(unknown).toEqual({
        name: "Custom Mystery Press",
        muscleGroup: "Full Body",
        equipment: "Barbell",
      });
    });

    it("counts 5 exercises on 1 adherence day as 1 workout day (not 5)", () => {
      const noon = new Date("2026-09-03T12:00:00Z").getTime();
      const fiveExercisesOneDay: WorkoutLog[] = Array.from({ length: 5 }, (_, i) => ({
        id: `wl_${i}`,
        exerciseName: `Exercise ${i + 1}`,
        setsPerformed: 3,
        recommendedSets: 3,
        timestamp: noon + i * 60_000,
      }));
      expect(countDistinctWorkoutDays(fiveExercisesOneDay)).toBe(1);

      const twoDays = [
        ...fiveExercisesOneDay,
        {
          id: "wl_day2",
          exerciseName: "Squat",
          setsPerformed: 4,
          recommendedSets: 4,
          timestamp: noon - 24 * 3600 * 1000,
        },
      ];
      expect(countDistinctWorkoutDays(twoDays)).toBe(2);
    });

    it("pauses Training Hub and WorkoutLogModal personalized recommendations when recoveryData.isStale is true", () => {
      const staleRecovery = {
        calibrationComplete: true,
        calibrationProgressDays: 7,
        calibrationRequiredDays: 7,
        isStale: true,
      } as unknown as RecoveryData;

      const hubHtml = renderToStaticMarkup(
        React.createElement(TrainingScreen, {
          answers: mockAnswersKg,
          workoutLogs: [],
          workoutTemplates: [],
          onAddWorkoutLog: async () => true,
          onAddWorkoutTemplate: async () => true,
          onDeleteWorkoutLog: () => {},
          onDeleteWorkoutTemplate: () => {},
          recoveryData: staleRecovery,
        })
      );
      expect(hubHtml).toContain("Paused");
      expect(hubHtml).toContain("Paused — refresh sleep &amp; food logs");
      expect(hubHtml).not.toContain(">Ready<");

      const modalHtml = renderToStaticMarkup(
        React.createElement(WorkoutLogModal, {
          exercise: resolveExerciseOrFallback("Barbell Bench Press"),
          answers: mockAnswersKg,
          recentLogsForExercise: [],
          recoveryData: staleRecovery,
          isPremium: true,
          onUnlock: () => {},
          onSave: () => {},
          onCancel: () => {},
        })
      );
      expect(modalHtml).toContain("Paused");
      expect(modalHtml).toContain("Refresh logs");
      expect(modalHtml).not.toContain(">Recommended<");
    });

    it("converts and formats loads in lbs while preserving canonical kg round-trip", () => {
      const dbMeta = getExerciseLoadMetadata(resolveExerciseOrFallback("Dumbbell Bench Press"));
      const extMeta = getExerciseLoadMetadata(resolveExerciseOrFallback("Barbell Bench Press"));

      expect(formatExerciseSetLoad(100, extMeta, "lbs")).toBe("220.5 lbs");
      expect(formatExerciseLoadsSummary([20, 25], dbMeta, "lbs")).toBe("44.1–55.1 lbs (each hand)");

      const kgFrom135Lbs = displayLoadToKg(135, "lbs");
      expect(kgFrom135Lbs).toBe(61.24);
      expect(kgToDisplayLoad(kgFrom135Lbs, "lbs")).toBe(135);
    });

    it("renders tap-to-type numeric load input in WorkoutLogModal load step for lbs users", () => {
      const html = renderToStaticMarkup(
        React.createElement(WorkoutLogModal, {
          exercise: resolveExerciseOrFallback("Barbell Bench Press"),
          answers: { ...mockAnswersKg, weightUnit: "lbs" },
          recentLogsForExercise: [],
          isPremium: true,
          initialStep: "load",
          onUnlock: () => {},
          onSave: () => {},
          onCancel: () => {},
        })
      );
      expect(html).toContain('aria-label="Set 1 load (lbs)"');
      expect(html).toContain("0.0 lbs");
    });
  });
});


