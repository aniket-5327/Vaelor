import { describe, it, expect } from "vitest";
import {
  searchExercises,
  normalizeExerciseSearchText,
  compactExerciseSearchText,
  resolveExerciseByNameOrAlias,
  getLevenshteinDistance,
  EXERCISE_SYNONYM_MAP
} from "./exerciseSearch";
import { TRAINING_DATABASE } from "./trainingDatabase";

describe("exerciseSearch & Normalization Test Suite", () => {
  describe("Group 1: Normalization & Punctuation Invariance", () => {
    it("normalizes hyphens and dashes into spaces to preserve word boundaries", () => {
      expect(normalizeExerciseSearchText("push-up")).toBe("push up");
      expect(normalizeExerciseSearchText("t-bar-row")).toBe("t bar row");
      expect(normalizeExerciseSearchText("pull-up")).toBe("pull up");
      expect(normalizeExerciseSearchText("ez-bar")).toBe("ez bar");
      expect(compactExerciseSearchText("push-up")).toBe("pushup");
      expect(compactExerciseSearchText("t-bar-row")).toBe("tbarrow");
    });

    it("handles complex punctuation, brackets, and diacritics removal", () => {
      expect(normalizeExerciseSearchText("Barbell Romanian Deadlift (RDL)...")).toBe("barbell romanian deadlift rdl");
      expect(normalizeExerciseSearchText("Dip (Chest-Focused)!")).toBe("dip chest focused");
      expect(normalizeExerciseSearchText("Crème / Squat (100%)")).toBe("creme squat 100");
    });

    it("resolves hyphenated queries without requiring hyphens", () => {
      const pushupHits = searchExercises("push up");
      expect(pushupHits.length).toBeGreaterThan(0);
      expect(pushupHits.some((e) => e.name.toLowerCase().includes("push-up"))).toBe(true);

      const pullupHits = searchExercises("pull up");
      expect(pullupHits.length).toBeGreaterThan(0);
      expect(pullupHits.some((e) => e.name.toLowerCase().includes("pull-up"))).toBe(true);

      const chinupHits = searchExercises("chin up");
      expect(chinupHits.length).toBeGreaterThan(0);
      expect(chinupHits.some((e) => e.name.toLowerCase().includes("chin-up"))).toBe(true);

      const tbarHits = searchExercises("t bar row");
      expect(tbarHits.length).toBeGreaterThan(0);
      expect(tbarHits.some((e) => e.name.toLowerCase().includes("t-bar"))).toBe(true);

      const ezbarHits = searchExercises("ez bar curl");
      expect(ezbarHits.length).toBeGreaterThan(0);
      expect(ezbarHits.some((e) => e.name.toLowerCase().includes("ez-bar"))).toBe(true);
    });
  });

  describe("Group 2: Gym Abbreviations & Slang", () => {
    it("resolves OHP to Overhead Press", () => {
      const hits = searchExercises("OHP");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits[0].name.toLowerCase()).toContain("overhead press");
    });

    it("resolves RDL to Romanian Deadlift movements", () => {
      const hits = searchExercises("RDL");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("romanian deadlift"))).toBe(true);
    });

    it("resolves DB to Dumbbell movements", () => {
      const hits = searchExercises("DB bench");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("dumbbell") && e.name.toLowerCase().includes("bench"))).toBe(true);
    });

    it("resolves BB to Barbell movements", () => {
      const hits = searchExercises("BB squat");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("barbell") && e.name.toLowerCase().includes("squat"))).toBe(true);
    });

    it("resolves SLDL to Stiff-Leg / Romanian Deadlifts", () => {
      const hits = searchExercises("SLDL");
      expect(hits.length).toBeGreaterThan(0);
    });

    it("resolves GHR/GHD to Glute-Ham Developer", () => {
      const hits = searchExercises("GHR");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("ghd") || e.name.toLowerCase().includes("glute-ham"))).toBe(true);
    });
  });

  describe("Group 3: Target Muscle Group & Body Part Queries", () => {
    it("resolves 'bicep curl' to arm curl movements", () => {
      const hits = searchExercises("bicep curl");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.muscleGroup === "Arms" && e.name.toLowerCase().includes("curl"))).toBe(true);
    });

    it("resolves 'tricep extension' to tricep movements", () => {
      const hits = searchExercises("tricep extension");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.muscleGroup === "Arms")).toBe(true);
    });

    it("resolves 'calves' to calf raise movements", () => {
      const hits = searchExercises("calves");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("calf"))).toBe(true);
    });

    it("resolves 'abs' to core movements", () => {
      const hits = searchExercises("abs");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.muscleGroup === "Core")).toBe(true);
    });

    it("resolves 'lats' to lat pulldowns and rows", () => {
      const hits = searchExercises("lats");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.muscleGroup === "Back")).toBe(true);
    });

    it("resolves 'quads' to squat and leg press movements", () => {
      const hits = searchExercises("quads");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.muscleGroup === "Legs")).toBe(true);
    });

    it("resolves 'glutes' to hip thrusts and deadlifts", () => {
      const hits = searchExercises("glutes");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.muscleGroup === "Legs")).toBe(true);
    });
  });

  describe("Group 4: Controlled Typo Tolerance", () => {
    it("corrects 'sqaut' to squat", () => {
      const hits = searchExercises("sqaut");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("squat"))).toBe(true);
    });

    it("corrects 'deadlfit' to deadlift", () => {
      const hits = searchExercises("deadlfit");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("deadlift"))).toBe(true);
    });

    it("corrects 'dumbell' to dumbbell", () => {
      const hits = searchExercises("dumbell bench");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("dumbbell"))).toBe(true);
    });

    it("corrects 'barbel' to barbell", () => {
      const hits = searchExercises("barbel squat");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("barbell"))).toBe(true);
    });

    it("corrects 'shrugs' and 'lunges' plural forms", () => {
      const shrugHits = searchExercises("shrugs");
      expect(shrugHits.length).toBeGreaterThan(0);
      expect(shrugHits.some((e) => e.name.toLowerCase().includes("shrug"))).toBe(true);

      const lungeHits = searchExercises("lunges");
      expect(lungeHits.length).toBeGreaterThan(0);
      expect(lungeHits.some((e) => e.name.toLowerCase().includes("lunge"))).toBe(true);
    });
  });

  describe("Group 5: Multi-Token Word Order Invariance", () => {
    it("matches 'bench press barbell' to Barbell Bench Press", () => {
      const hits = searchExercises("bench press barbell");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("barbell") && e.name.toLowerCase().includes("bench"))).toBe(true);
    });

    it("matches 'curl dumbbell' to Dumbbell Curl movements", () => {
      const hits = searchExercises("curl dumbbell");
      expect(hits.length).toBeGreaterThan(0);
      expect(hits.some((e) => e.name.toLowerCase().includes("dumbbell") && e.name.toLowerCase().includes("curl"))).toBe(true);
    });
  });

  describe("Group 6: Filter Options & Category Browsing", () => {
    it("filters results strictly by muscleGroup when provided", () => {
      const chestHits = searchExercises("press", { muscleGroup: "Chest" });
      expect(chestHits.length).toBeGreaterThan(0);
      expect(chestHits.every((e) => e.muscleGroup === "Chest")).toBe(true);

      const shoulderHits = searchExercises("press", { muscleGroup: "Shoulders" });
      expect(shoulderHits.length).toBeGreaterThan(0);
      expect(shoulderHits.every((e) => e.muscleGroup === "Shoulders")).toBe(true);
    });

    it("filters results strictly by equipment when provided", () => {
      const barbellHits = searchExercises("bench", { equipment: "Barbell" });
      expect(barbellHits.length).toBeGreaterThan(0);
      expect(barbellHits.every((e) => e.equipment === "Barbell")).toBe(true);

      const dumbbellHits = searchExercises("bench", { equipment: "Dumbbell" });
      expect(dumbbellHits.length).toBeGreaterThan(0);
      expect(dumbbellHits.every((e) => e.equipment === "Dumbbell")).toBe(true);
    });

    it("supports category-only browse without typing query", () => {
      const coreOnly = searchExercises("", { muscleGroup: "Core" });
      expect(coreOnly.length).toBeGreaterThan(0);
      expect(coreOnly.every((e) => e.muscleGroup === "Core")).toBe(true);
    });
  });

  describe("Group 7: Historical Exercise Resolver Safety", () => {
    it("resolves canonical names exactly", () => {
      const ex = resolveExerciseByNameOrAlias("Barbell Bench Press");
      expect(ex).toBeDefined();
      expect(ex?.name).toBe("Barbell Bench Press");
      expect(ex?.muscleGroup).toBe("Chest");
    });

    it("resolves case-insensitively and with trimmed whitespace", () => {
      const ex = resolveExerciseByNameOrAlias("  barbell bench press  ");
      expect(ex).toBeDefined();
      expect(ex?.name).toBe("Barbell Bench Press");
    });

    it("resolves punctuation-varied legacy names", () => {
      const ex1 = resolveExerciseByNameOrAlias("push up");
      expect(ex1).toBeDefined();
      expect(ex1?.name).toBe("Push-Up");

      const ex2 = resolveExerciseByNameOrAlias("t bar row");
      expect(ex2).toBeDefined();
      expect(ex2?.name).toBe("T-Bar Row");
    });

    it("returns undefined safely for non-existent names without throwing", () => {
      expect(resolveExerciseByNameOrAlias("Non Existent Movement 12345")).toBeUndefined();
      expect(resolveExerciseByNameOrAlias("")).toBeUndefined();
      expect(resolveExerciseByNameOrAlias(null)).toBeUndefined();
      expect(resolveExerciseByNameOrAlias(undefined)).toBeUndefined();
    });
  });

  describe("Group 8: Levenshtein Distance & Synonym Dictionaries", () => {
    it("computes Levenshtein distance accurately", () => {
      expect(getLevenshteinDistance("squat", "sqaut")).toBe(2);
      expect(getLevenshteinDistance("bench", "benc")).toBe(1);
      expect(getLevenshteinDistance("dumbbell", "dumbell")).toBe(1);
      expect(getLevenshteinDistance("", "abc")).toBe(3);
    });

    it("verifies synonym dictionary mappings exist for all key abbreviations", () => {
      expect(EXERCISE_SYNONYM_MAP["ohp"]).toBeDefined();
      expect(EXERCISE_SYNONYM_MAP["rdl"]).toBeDefined();
      expect(EXERCISE_SYNONYM_MAP["db"]).toBeDefined();
      expect(EXERCISE_SYNONYM_MAP["bb"]).toBeDefined();
    });

    it("matches synonyms on whole tokens only so cable/lateral/flat/plate do not leak ab/lat exercises", () => {
      const cableHits = searchExercises("cable", { limit: 100 });
      expect(cableHits.length).toBeGreaterThan(0);
      expect(
        cableHits.every((e) => {
          const hay = `${e.name} ${e.equipment} ${e.muscleGroup} ${(e.aliases ?? []).join(" ")}`.toLowerCase();
          return hay.includes("cable");
        })
      ).toBe(true);

      const lateralHits = searchExercises("lateral", { limit: 100 });
      expect(lateralHits.length).toBeGreaterThan(0);
      expect(lateralHits.some((e) => e.name.toLowerCase().includes("lat pulldown"))).toBe(false);

      const flatHits = searchExercises("flat", { limit: 100 });
      expect(flatHits.length).toBeGreaterThan(0);
      expect(flatHits.some((e) => e.name.toLowerCase().includes("lat pulldown"))).toBe(false);

      const plateHits = searchExercises("plate", { limit: 100 });
      expect(plateHits.length).toBeGreaterThan(0);
      expect(plateHits.some((e) => e.name.toLowerCase().includes("lat pulldown"))).toBe(false);

      const absHits = searchExercises("abs", { limit: 100 });
      expect(absHits.some((e) => e.muscleGroup === "Core")).toBe(true);

      const latHits = searchExercises("lat", { limit: 100 });
      expect(latHits.some((e) => e.name.toLowerCase().includes("lat pulldown"))).toBe(true);
    });

    it("verifies TRAINING_DATABASE has valid movements", () => {
      expect(TRAINING_DATABASE.length).toBe(382);
      expect(TRAINING_DATABASE.every((e) => Boolean(e.name && e.muscleGroup && e.equipment))).toBe(true);
    });
  });
});
