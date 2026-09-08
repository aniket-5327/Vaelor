import { describe, it, expect } from "vitest";
import { TRAINING_DATABASE } from "./trainingDatabase";
import {
  getExerciseLoadMetadata,
  type LoadBehavior,
  formatExerciseSetLoad,
  formatExerciseLoadsSummary,
} from "./trainingLoadMetadata";

describe("trainingLoadMetadata resolver", () => {
  it("exhaustively classifies all 382 catalog exercises into the 4 target behaviors", () => {
    expect(TRAINING_DATABASE).toHaveLength(382);

    const counts: Record<LoadBehavior, number> = {
      external_load: 0,
      dumbbell: 0,
      bodyweight_plus_load: 0,
      bodyweight_only: 0,
    };

    const validBehaviors = new Set<LoadBehavior>([
      "external_load",
      "dumbbell",
      "bodyweight_plus_load",
      "bodyweight_only",
    ]);

    for (const ex of TRAINING_DATABASE) {
      const meta = getExerciseLoadMetadata(ex);
      expect(validBehaviors.has(meta.behavior)).toBe(true);
      counts[meta.behavior]++;
    }

    expect(counts.external_load).toBe(225);
    expect(counts.dumbbell).toBe(93);
    expect(counts.bodyweight_plus_load).toBe(34);
    expect(counts.bodyweight_only).toBe(30);
    expect(
      counts.external_load + counts.dumbbell + counts.bodyweight_plus_load + counts.bodyweight_only
    ).toBe(382);
  });

  describe("catalog overrides and special cases", () => {
    it("classifies Svend Press as external_load despite Bodyweight equipment in catalog", () => {
      const svend = TRAINING_DATABASE.find((e) => e.id === "svend-press")!;
      expect(svend).toBeDefined();
      expect(svend.equipment).toBe("Bodyweight");
      const meta = getExerciseLoadMetadata(svend);
      expect(meta.behavior).toBe("external_load");
      expect(meta.unitLabel).toBe("kg");
    });

    it("classifies Plate Pinch Hold as external_load despite Bodyweight equipment in catalog", () => {
      const pinch = TRAINING_DATABASE.find((e) => e.id === "plate-pinch-hold")!;
      expect(pinch).toBeDefined();
      expect(pinch.equipment).toBe("Bodyweight");
      const meta = getExerciseLoadMetadata(pinch);
      expect(meta.behavior).toBe("external_load");
      expect(meta.unitLabel).toBe("kg");
    });

    it("classifies Weighted Wall Sit, Weighted Pull-Up, Weighted Chin-Up as bodyweight_plus_load", () => {
      const wallSit = TRAINING_DATABASE.find((e) => e.id === "weighted-wall-sit")!;
      const pullUp = TRAINING_DATABASE.find((e) => e.id === "weighted-pull-up")!;
      const chinUp = TRAINING_DATABASE.find((e) => e.id === "weighted-chin-up")!;

      expect(getExerciseLoadMetadata(wallSit).behavior).toBe("bodyweight_plus_load");
      expect(getExerciseLoadMetadata(pullUp).behavior).toBe("bodyweight_plus_load");
      expect(getExerciseLoadMetadata(chinUp).behavior).toBe("bodyweight_plus_load");
    });

    it("classifies pure bodyweight movements as bodyweight_only with 0 max load", () => {
      const plank = TRAINING_DATABASE.find((e) => e.id === "plank")!;
      const burpee = TRAINING_DATABASE.find((e) => e.id === "burpee")!;
      const abRollout = TRAINING_DATABASE.find((e) => e.id === "ab-wheel-rollout")!;
      const bwSquat = TRAINING_DATABASE.find((e) => e.id === "bodyweight-squat")!;

      for (const ex of [plank, burpee, abRollout, bwSquat]) {
        const meta = getExerciseLoadMetadata(ex);
        expect(meta.behavior).toBe("bodyweight_only");
        expect(meta.minLoadKg).toBe(0);
        expect(meta.maxLoadKg).toBe(0);
        expect(meta.stepKg).toBe(0);
        expect(meta.allowsAddedLoad).toBe(false);
        expect(meta.isBodyweightBase).toBe(true);
      }
    });

    it("classifies Dumbbell movements as dumbbell with 70 kg ceiling and (each hand) label", () => {
      const dbBench = TRAINING_DATABASE.find((e) => e.id === "dumbbell-bench-press")!;
      const meta = getExerciseLoadMetadata(dbBench);
      expect(meta.behavior).toBe("dumbbell");
      expect(meta.maxLoadKg).toBe(70);
      expect(meta.stepKg).toBe(0.5);
      expect(meta.unitLabel).toBe("kg (each hand)");
      expect(meta.loadPrompt).toBe("Load (each hand)");
    });

    it("classifies heavy barbell compounds with 400 kg ceiling", () => {
      const deadlift = TRAINING_DATABASE.find((e) => e.name.toLowerCase().includes("deadlift") && e.equipment === "Barbell")!;
      const meta = getExerciseLoadMetadata(deadlift);
      expect(meta.behavior).toBe("external_load");
      expect(meta.maxLoadKg).toBe(400);
    });

    it("classifies upper compounds with 250 kg ceiling", () => {
      const bench = TRAINING_DATABASE.find((e) => e.id === "barbell-bench-press")!;
      const meta = getExerciseLoadMetadata(bench);
      expect(meta.behavior).toBe("external_load");
      expect(meta.maxLoadKg).toBe(250);
    });

    it("classifies isolation movements with 80 kg ceiling", () => {
      const lateralRaise = TRAINING_DATABASE.find((e) => e.id === "cable-lateral-raise")!;
      const meta = getExerciseLoadMetadata(lateralRaise);
      expect(meta.behavior).toBe("external_load");
      expect(meta.maxLoadKg).toBe(80);
    });

    it("deterministically validates the complete 382-exercise catalog invariants", () => {
      const bwOnlyIds: string[] = [];
      const bwPlusIds: string[] = [];
      const dumbbellIds: string[] = [];
      const externalIds: string[] = [];

      for (const ex of TRAINING_DATABASE) {
        expect(ex.id).toBeDefined();
        expect(typeof ex.name).toBe("string");
        expect(ex.name.length).toBeGreaterThan(0);

        const meta = getExerciseLoadMetadata(ex);

        if (meta.behavior === "bodyweight_only") {
          bwOnlyIds.push(ex.id!);
          expect(ex.equipment).toBe("Bodyweight");
          expect(meta.maxLoadKg).toBe(0);
          expect(meta.minLoadKg).toBe(0);
          expect(meta.stepKg).toBe(0);
          expect(meta.allowsAddedLoad).toBe(false);
          expect(meta.isBodyweightBase).toBe(true);
        } else if (meta.behavior === "bodyweight_plus_load") {
          bwPlusIds.push(ex.id!);
          expect(ex.equipment).toBe("Bodyweight");
          expect(meta.maxLoadKg).toBe(100);
          expect(meta.minLoadKg).toBe(0);
          expect(meta.stepKg).toBe(0.5);
          expect(meta.unitLabel).toBe("+kg added");
          expect(meta.loadPrompt).toBe("Added Load");
          expect(meta.allowsAddedLoad).toBe(true);
          expect(meta.isBodyweightBase).toBe(true);
        } else if (meta.behavior === "dumbbell") {
          dumbbellIds.push(ex.id!);
          expect(ex.equipment).toBe("Dumbbell");
          expect(meta.maxLoadKg).toBe(70);
          expect(meta.minLoadKg).toBe(0);
          expect(meta.stepKg).toBe(0.5);
          expect(meta.unitLabel).toBe("kg (each hand)");
          expect(meta.loadPrompt).toBe("Load (each hand)");
          expect(meta.allowsAddedLoad).toBe(true);
          expect(meta.isBodyweightBase).toBe(false);
        } else if (meta.behavior === "external_load") {
          externalIds.push(ex.id!);
          expect(meta.allowsAddedLoad).toBe(true);
          expect(meta.isBodyweightBase).toBe(false);
          expect(meta.unitLabel).toBe("kg");
          expect([80, 250, 300, 400]).toContain(meta.maxLoadKg);
        }
      }

      expect(bwOnlyIds).toHaveLength(30);
      expect(bwPlusIds).toHaveLength(34);
      expect(dumbbellIds).toHaveLength(93);
      expect(externalIds).toHaveLength(225);

      // Verify specific known bodyweight_only exercises are present
      expect(bwOnlyIds).toContain("plank");
      expect(bwOnlyIds).toContain("side-plank");
      expect(bwOnlyIds).toContain("burpee");
      expect(bwOnlyIds).toContain("bodyweight-squat");
      expect(bwOnlyIds).toContain("hanging-leg-raise");
      expect(bwOnlyIds).toContain("nordic-hamstring-curl");

      // Verify specific known bodyweight_plus_load exercises are present
      expect(bwPlusIds).toContain("push-up");
      expect(bwPlusIds).toContain("pull-up");
      expect(bwPlusIds).toContain("chin-up");
      expect(bwPlusIds).toContain("dip-chest-focused");
      expect(bwPlusIds).toContain("dip-triceps-focused");
      expect(bwPlusIds).toContain("weighted-pull-up");
      expect(bwPlusIds).toContain("weighted-wall-sit");

      // Verify catalog plate overrides are in external_load
      expect(externalIds).toContain("svend-press");
      expect(externalIds).toContain("plate-pinch-hold");
    });
  });

  describe("formatExerciseSetLoad and formatExerciseLoadsSummary semantic formatting", () => {
    const bwOnlyMeta = getExerciseLoadMetadata(TRAINING_DATABASE.find((e) => e.id === "plank")!);
    const bwPlusMeta = getExerciseLoadMetadata(TRAINING_DATABASE.find((e) => e.id === "weighted-pull-up")!);
    const dbMeta = getExerciseLoadMetadata(TRAINING_DATABASE.find((e) => e.id === "dumbbell-bench-press")!);
    const extMeta = getExerciseLoadMetadata(TRAINING_DATABASE.find((e) => e.id === "barbell-bench-press")!);

    it("formats individual set loads according to behavior", () => {
      expect(formatExerciseSetLoad(0, bwOnlyMeta)).toBe("Bodyweight");
      expect(formatExerciseSetLoad(0, bwPlusMeta)).toBe("Bodyweight");
      expect(formatExerciseSetLoad(15, bwPlusMeta)).toBe("+15.0 kg");
      expect(formatExerciseSetLoad(24, dbMeta)).toBe("24.0 kg (each hand)");
      expect(formatExerciseSetLoad(100, extMeta)).toBe("100.0 kg");
    });

    it("formats bodyweight_only loads as 'Bodyweight' never '0.0 kg'", () => {
      expect(formatExerciseLoadsSummary([0, 0, 0], bwOnlyMeta)).toBe("Bodyweight");
      expect(formatExerciseLoadsSummary([0], bwOnlyMeta)).toBe("Bodyweight");
    });

    it("formats bodyweight_plus_load as 'Bodyweight' if zero or with '+' prefix if loaded", () => {
      expect(formatExerciseLoadsSummary([0, 0], bwPlusMeta)).toBe("Bodyweight");
      expect(formatExerciseLoadsSummary([10, 10], bwPlusMeta)).toBe("+10.0 kg");
      expect(formatExerciseLoadsSummary([10, 15], bwPlusMeta)).toBe("+10.0–+15.0 kg");
    });

    it("formats dumbbell loads with '(each hand)' indicator", () => {
      expect(formatExerciseLoadsSummary([24, 24], dbMeta)).toBe("24.0 kg (each hand)");
      expect(formatExerciseLoadsSummary([24, 26], dbMeta)).toBe("24.0–26.0 kg (each hand)");
    });

    it("formats external loads with standard kg unit", () => {
      expect(formatExerciseLoadsSummary([80, 80], extMeta)).toBe("80.0 kg");
      expect(formatExerciseLoadsSummary([80, 85], extMeta)).toBe("80.0–85.0 kg");
    });
  });
});

