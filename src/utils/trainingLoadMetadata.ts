/**
 * Modular Training Load Metadata Resolver
 *
 * Implements Task 44's modular exercise load metadata architecture.
 * Determines practical UI load ceilings, step increments, unit labels,
 * and bodyweight/dumbbell semantics per exercise without modifying catalog records.
 */

import { Exercise } from "../types";

export type LoadBehavior =
  | "bodyweight_only"
  | "bodyweight_plus_load"
  | "dumbbell"
  | "external_load";

export interface ExerciseLoadMetadata {
  behavior: LoadBehavior;
  minLoadKg: number;
  maxLoadKg: number;
  stepKg: number;
  unitLabel: string;
  loadPrompt: string;
  isBodyweightBase: boolean;
  allowsAddedLoad: boolean;
}

/** Exercises classified as Bodyweight in catalog that physically use external weight plates. */
const BW_EXTERNAL_LOAD_IDS = new Set([
  "svend-press",
  "plate-pinch-hold",
]);

/** Exercises where bodyweight is base resistance and optional external load (vest/belt/dumbbell) can be added. */
const BW_PLUS_LOAD_IDS = new Set([
  "push-up",
  "dip-chest-focused",
  "pull-up",
  "chin-up",
  "inverted-row",
  "hyperextension",
  "dip-triceps-focused",
  "bodyweight-sissy-squat",
  "bodyweight-pistol-squat",
  "weighted-wall-sit",
  "flat-bench-reverse-hyper",
  "inverted-bodyweight-row",
  "single-arm-inverted-row",
  "ring-inverted-row",
  "trx-suspension-row",
  "bodyweight-pull-up-overhand",
  "bodyweight-chin-up-underhand",
  "neutral-grip-pull-up",
  "wide-grip-pull-up",
  "towel-pull-up",
  "l-sit-pull-up",
  "weighted-pull-up",
  "weighted-chin-up",
  "behind-the-neck-pull-up-bodyweight",
  "commando-pull-up",
  "mixed-grip-pull-up",
  "chest-to-bar-pull-up",
  "gironda-sternum-pull-up",
  "trx-lat-pull",
  "ring-chin-up",
  "side-to-side-pull-up",
  "archer-pull-up",
  "around-the-world-pull-up",
  "weighted-neutral-grip-pull-up",
]);

function normalizeSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/**
 * Resolves practical load metadata for a given exercise.
 * Callers must pass the already-resolved Exercise object.
 */
export function getExerciseLoadMetadata(exercise: Exercise): ExerciseLoadMetadata {
  const exId = exercise.id || normalizeSlug(exercise.name);

  // 1. External load overrides (plate pinch, svend press)
  if (BW_EXTERNAL_LOAD_IDS.has(exId)) {
    return {
      behavior: "external_load",
      minLoadKg: 0,
      maxLoadKg: 80,
      stepKg: 0.5,
      unitLabel: "kg",
      loadPrompt: "Load",
      isBodyweightBase: false,
      allowsAddedLoad: true,
    };
  }

  // 2. Dumbbell exercises (convention: weight of ONE dumbbell / ONE working hand)
  if (exercise.equipment === "Dumbbell") {
    return {
      behavior: "dumbbell",
      minLoadKg: 0,
      maxLoadKg: 70,
      stepKg: 0.5,
      unitLabel: "kg (each hand)",
      loadPrompt: "Load (each hand)",
      isBodyweightBase: false,
      allowsAddedLoad: true,
    };
  }

  // 3. Bodyweight exercises
  if (exercise.equipment === "Bodyweight") {
    if (BW_PLUS_LOAD_IDS.has(exId)) {
      return {
        behavior: "bodyweight_plus_load",
        minLoadKg: 0,
        maxLoadKg: 100,
        stepKg: 0.5,
        unitLabel: "+kg added",
        loadPrompt: "Added Load",
        isBodyweightBase: true,
        allowsAddedLoad: true,
      };
    }

    // Pure bodyweight movements (planks, burpees, ab wheel, etc.)
    return {
      behavior: "bodyweight_only",
      minLoadKg: 0,
      maxLoadKg: 0,
      stepKg: 0,
      unitLabel: "kg",
      loadPrompt: "Bodyweight",
      isBodyweightBase: true,
      allowsAddedLoad: false,
    };
  }

  // 4. External resistance (Barbell, Machine, Cable, Kettlebell)
  const nameLower = exercise.name.toLowerCase();

  // Heavy compounds (squats, deadlifts, leg presses, hip thrusts, rack pulls)
  if (
    nameLower.includes("squat") ||
    nameLower.includes("deadlift") ||
    nameLower.includes("leg press") ||
    nameLower.includes("hip thrust") ||
    nameLower.includes("rack pull")
  ) {
    return {
      behavior: "external_load",
      minLoadKg: 0,
      maxLoadKg: 400,
      stepKg: 0.5,
      unitLabel: "kg",
      loadPrompt: "Load",
      isBodyweightBase: false,
      allowsAddedLoad: true,
    };
  }

  // Upper compounds (bench press, overhead press, rows, pulldowns)
  if (
    nameLower.includes("bench press") ||
    nameLower.includes("overhead press") ||
    nameLower.includes("military press") ||
    nameLower.includes("row") ||
    nameLower.includes("pulldown")
  ) {
    return {
      behavior: "external_load",
      minLoadKg: 0,
      maxLoadKg: 250,
      stepKg: 0.5,
      unitLabel: "kg",
      loadPrompt: "Load",
      isBodyweightBase: false,
      allowsAddedLoad: true,
    };
  }

  // Isolation exercises (curls, extensions, raises, flies, calf, wrist, crunches)
  if (
    nameLower.includes("curl") ||
    nameLower.includes("extension") ||
    nameLower.includes("raise") ||
    nameLower.includes("fly") ||
    nameLower.includes("flye") ||
    nameLower.includes("calf") ||
    nameLower.includes("wrist") ||
    nameLower.includes("crunch") ||
    nameLower.includes("woodchopper") ||
    nameLower.includes("pushdown") ||
    nameLower.includes("face pull")
  ) {
    return {
      behavior: "external_load",
      minLoadKg: 0,
      maxLoadKg: 80,
      stepKg: 0.5,
      unitLabel: "kg",
      loadPrompt: "Load",
      isBodyweightBase: false,
      allowsAddedLoad: true,
    };
  }

  // General external fallback
  return {
    behavior: "external_load",
    minLoadKg: 0,
    maxLoadKg: 300,
    stepKg: 0.5,
    unitLabel: "kg",
    loadPrompt: "Load",
    isBodyweightBase: false,
    allowsAddedLoad: true,
  };
}

/**
 * Maps previous setLoads history onto a requested set count.
 * Invariant (Instruction 7): Never silently clamp historical values that exceed practical ceiling.
 */
export function mapPrefillLoads(prevLoads: number[] | undefined, count: number): number[] {
  if (prevLoads && Array.isArray(prevLoads) && prevLoads.length > 0) {
    if (count <= prevLoads.length) {
      return prevLoads.slice(0, count);
    }
    const lastVal = prevLoads[prevLoads.length - 1] ?? 0;
    const res = [...prevLoads];
    while (res.length < count) {
      res.push(lastVal);
    }
    return res;
  }
  return Array(count).fill(0);
}

/**
 * Formats a single set load according to its exercise load behavior:
 * - bodyweight_only: "Bodyweight"
 * - bodyweight_plus_load: "Bodyweight" (if 0) or "+X.X kg" (if > 0)
 * - dumbbell: "X.X kg (each hand)"
 * - external_load: "X.X kg"
 */
export function formatExerciseSetLoad(val: number, meta?: ExerciseLoadMetadata): string {
  if (isNaN(val) || !isFinite(val)) return "0.0 kg";
  if (meta?.behavior === "bodyweight_only") return "Bodyweight";
  if (meta?.behavior === "bodyweight_plus_load") {
    return val === 0 ? "Bodyweight" : `+${val.toFixed(1)} kg`;
  }
  if (meta?.behavior === "dumbbell") {
    return `${val.toFixed(1)} kg (each hand)`;
  }
  return `${val.toFixed(1)} kg`;
}

/**
 * Formats an array of set loads summary according to exercise load behavior:
 * - bodyweight_only: "Bodyweight"
 * - bodyweight_plus_load: "Bodyweight" (if all 0) or "+min kg" / "+min–+max kg"
 * - dumbbell: "X.X kg (each hand)" / "min–max kg (each hand)"
 * - external_load: "X.X kg" / "min–max kg"
 */
export function formatExerciseLoadsSummary(setLoads?: number[], meta?: ExerciseLoadMetadata): string {
  if (!setLoads || setLoads.length === 0) return "";
  const min = Math.min(...setLoads);
  const max = Math.max(...setLoads);

  if (meta?.behavior === "bodyweight_only") {
    return "Bodyweight";
  }
  if (meta?.behavior === "bodyweight_plus_load") {
    if (max === 0) return "Bodyweight";
    if (min === max) return `+${min.toFixed(1)} kg`;
    return `+${min.toFixed(1)}–+${max.toFixed(1)} kg`;
  }
  if (meta?.behavior === "dumbbell") {
    if (min === max) return `${min.toFixed(1)} kg (each hand)`;
    return `${min.toFixed(1)}–${max.toFixed(1)} kg (each hand)`;
  }
  const unit = meta?.unitLabel ?? "kg";
  if (min === max) {
    return `${min.toFixed(1)} ${unit}`;
  }
  return `${min.toFixed(1)}–${max.toFixed(1)} ${unit}`;
}
