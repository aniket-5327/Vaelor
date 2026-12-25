/**
 * Unit tests for workoutTemplates.ts.
 *
 * Task 12 — written 2026-08-05. All expected values are measured from a
 * probe run against the live code; none are calculated.
 *
 * Key line numbers verified at time of writing (256-line file):
 *    7  WORKOUT_TEMPLATES_MAX = 10
 *   39  isValidWorkoutTemplateItem targetSets <= 0 check
 *   94  loadCachedWorkoutTemplates missing key check (returns [])
 *  126  saveWorkoutTemplates unreadable storage check (aborts write)
 *  152  saveWorkoutTemplate capacity trimming
 *  181  markWorkoutTemplateDeletedLocally unreadable storage check (aborts write)
 *  225  mergeWorkoutTemplates tombstone deletion tie-breaker check
 *
 * Re-verify with view_file before editing — line numbers drift when source changes.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLocalStorage, installFakeLocalStorage } from "../test/fakeLocalStorage";
import {
  WORKOUT_TEMPLATES_KEY,
  WORKOUT_TEMPLATE_SCHEMA_VERSION,
  WorkoutTemplate,
  CachedWorkoutEntry,
  validateWorkoutTemplates,
  loadCachedWorkoutTemplates,
  loadWorkoutTemplates,
  saveWorkoutTemplates,
  saveWorkoutTemplate,
  deleteWorkoutTemplate,
  markWorkoutTemplateDeletedLocally,
  removeWorkoutTombstone,
  mergeWorkoutTemplates,
  createWorkoutTemplateId,
} from "./workoutTemplates";

let storage: FakeLocalStorage;

function makeTemplate(id: string, overrides: Partial<WorkoutTemplate> = {}): WorkoutTemplate {
  return {
    id,
    name: `Workout ${id}`,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    schemaVersion: WORKOUT_TEMPLATE_SCHEMA_VERSION,
    items: [
      { exerciseName: "Bench Press", targetSets: 4 },
    ],
    ...overrides,
  };
}

describe("workoutTemplates.ts test suite", () => {
  beforeEach(() => {
    storage = installFakeLocalStorage();
  });

  // ── Group 1 — validateWorkoutTemplates ──────────────────────────────────────

  describe("Group 1 — validateWorkoutTemplates", () => {
    it("returns valid template as-is", () => {
      const t1 = makeTemplate("t1");
      const result = validateWorkoutTemplates([t1], "testSource");
      expect(result).toEqual([t1]);
    });

    it("drops null and non-object entries with console.warn", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const result = validateWorkoutTemplates([null, "not an object"], "testSource");
      expect(result).toEqual([]);
      expect(warnSpy).toHaveBeenCalledWith(
        '[WorkoutTemplates] Dropping entry from testSource: not an object',
        null
      );
      expect(warnSpy).toHaveBeenCalledWith(
        '[WorkoutTemplates] Dropping entry from testSource: not an object',
        'not an object'
      );
      warnSpy.mockRestore();
    });

    it("drops entries missing required top-level fields or with empty items array", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const result = validateWorkoutTemplates(
        [
          { id: "t2" },
          { id: "t3", name: "T3", createdAt: 100, updatedAt: 100, items: [] },
        ],
        "testSource"
      );
      expect(result).toEqual([]);
      expect(warnSpy).toHaveBeenCalledWith(
        '[WorkoutTemplates] Dropping template "t2" from testSource: missing or empty name'
      );
      expect(warnSpy).toHaveBeenCalledWith(
        '[WorkoutTemplates] Dropping template "t3" from testSource: items must be a non-empty array'
      );
      warnSpy.mockRestore();
    });

    it("drops template if any item has invalid exerciseName or targetSets", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const invalidItemTemplates = [
        { id: "t4", name: "T4", createdAt: 100, updatedAt: 100, items: [{ exerciseName: "", targetSets: 3 }] },
        { id: "t5", name: "T5", createdAt: 100, updatedAt: 100, items: [{ exerciseName: "Squat", targetSets: 0 }] },
        { id: "t6", name: "T6", createdAt: 100, updatedAt: 100, items: [{ exerciseName: "Squat", targetSets: -1 }] },
        { id: "t7", name: "T7", createdAt: 100, updatedAt: 100, items: [{ exerciseName: "Squat", targetSets: NaN }] },
        { id: "t8", name: "T8", createdAt: 100, updatedAt: 100, items: [{ exerciseName: "Squat", targetSets: "3" }] },
      ];
      const result = validateWorkoutTemplates(invalidItemTemplates, "testSource");
      expect(result).toEqual([]);
      expect(warnSpy).toHaveBeenCalledWith(
        '[WorkoutTemplates] item[0] in "t4": exerciseName missing or not a string'
      );
      expect(warnSpy).toHaveBeenCalledWith(
        '[WorkoutTemplates] item[0] in "t5" (exercise: "Squat"): targetSets "0" must be an integer between 1 and 20'
      );
      expect(warnSpy).toHaveBeenCalledWith(
        '[WorkoutTemplates] item[0] in "t6" (exercise: "Squat"): targetSets "-1" must be an integer between 1 and 20'
      );
      expect(warnSpy).toHaveBeenCalledWith(
        '[WorkoutTemplates] item[0] in "t7" (exercise: "Squat"): targetSets "NaN" must be an integer between 1 and 20'
      );
      expect(warnSpy).toHaveBeenCalledWith(
        '[WorkoutTemplates] item[0] in "t8" (exercise: "Squat"): targetSets "3" must be an integer between 1 and 20'
      );
      warnSpy.mockRestore();
    });

    it("drops templates with targetSets > 20, non-integers, Infinity, or duplicate exercises", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const invalidTemplates = [
        { id: "t9", name: "T9", createdAt: 100, updatedAt: 100, items: [{ exerciseName: "Squat", targetSets: 21 }] },
        { id: "t10", name: "T10", createdAt: 100, updatedAt: 100, items: [{ exerciseName: "Squat", targetSets: 3.5 }] },
        { id: "t11", name: "T11", createdAt: 100, updatedAt: 100, items: [{ exerciseName: "Squat", targetSets: Infinity }] },
        {
          id: "t12",
          name: "T12",
          createdAt: 100,
          updatedAt: 100,
          items: [
            { exerciseName: "Barbell Bench Press", targetSets: 3 },
            { exerciseName: " barbell bench press ", targetSets: 4 },
          ],
        },
      ];

      expect(validateWorkoutTemplates(invalidTemplates, "testSource")).toEqual([]);
      expect(saveWorkoutTemplate(invalidTemplates[3] as WorkoutTemplate)).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith(
        '[WorkoutTemplates] Dropping template "t12" from testSource: duplicate exercise " barbell bench press "'
      );
      warnSpy.mockRestore();
    });
  });

  // ── Group 2 — loadCachedWorkoutTemplates & loadWorkoutTemplates ─────────────

  describe("Group 2 — loadCachedWorkoutTemplates & loadWorkoutTemplates", () => {
    it("returns [] when storage key is missing or empty", () => {
      expect(loadCachedWorkoutTemplates()).toEqual([]);
      expect(loadWorkoutTemplates()).toEqual([]);
    });

    it("returns null when JSON is unreadable / corrupt", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      storage.seed(WORKOUT_TEMPLATES_KEY, "invalid json {");
      expect(loadCachedWorkoutTemplates()).toBeNull();
      expect(loadWorkoutTemplates()).toBeNull();
      warnSpy.mockRestore();
    });

    it("returns [] when stored JSON is non-array object", () => {
      storage.seed(WORKOUT_TEMPLATES_KEY, JSON.stringify({ notAnArray: true }));
      expect(loadCachedWorkoutTemplates()).toEqual([]);
      expect(loadWorkoutTemplates()).toEqual([]);
    });

    it("loadCached includes tombstones; loadWorkoutTemplates filters tombstones out", () => {
      const t1 = makeTemplate("t1");
      const t2Tombstone: CachedWorkoutEntry = { ...makeTemplate("t2"), _deletedAt: 1_700_000_005_000 };
      storage.seed(WORKOUT_TEMPLATES_KEY, JSON.stringify([t1, t2Tombstone]));

      const cached = loadCachedWorkoutTemplates();
      expect(cached).toHaveLength(2);
      expect(cached).toEqual([t1, t2Tombstone]);

      const live = loadWorkoutTemplates();
      expect(live).toHaveLength(1);
      expect(live).toEqual([t1]);
    });
  });

  // ── Group 3 — saveWorkoutTemplates ──────────────────────────────────────────

  describe("Group 3 — saveWorkoutTemplates", () => {
    it("persists live templates while preserving existing tombstones", () => {
      const oldTombstone: CachedWorkoutEntry = { ...makeTemplate("old_tomb"), _deletedAt: 100 };
      storage.seed(WORKOUT_TEMPLATES_KEY, JSON.stringify([oldTombstone]));

      const t1 = makeTemplate("t1");
      saveWorkoutTemplates([t1]);

      expect(storage.writesTo(WORKOUT_TEMPLATES_KEY)).toBe(1);
      const stored = storage.peekJson<CachedWorkoutEntry[]>(WORKOUT_TEMPLATES_KEY);
      expect(stored).toEqual([t1, oldTombstone]);
    });

    it("aborts save without writing when storage read fails (failure = read)", () => {
      storage.failure = "read";
      saveWorkoutTemplates([makeTemplate("t1")]);
      expect(storage.writesTo(WORKOUT_TEMPLATES_KEY)).toBe(0);
    });
  });

  // ── Group 4 — saveWorkoutTemplate (upsert & capacity bounds) ─────────────────

  describe("Group 4 — saveWorkoutTemplate", () => {
    it("returns null and makes 0 writes when storage read fails", () => {
      storage.failure = "read";
      const result = saveWorkoutTemplate(makeTemplate("t1"));
      expect(result).toBeNull();
      expect(storage.writesTo(WORKOUT_TEMPLATES_KEY)).toBe(0);
    });

    it("updates existing template in place", () => {
      const t1Old = makeTemplate("t1", { name: "Old Name" });
      storage.seed(WORKOUT_TEMPLATES_KEY, JSON.stringify([t1Old]));

      const t1New = makeTemplate("t1", { name: "New Name" });
      const result = saveWorkoutTemplate(t1New);

      expect(result).toHaveLength(1);
      expect(result![0].name).toBe("New Name");
      expect(storage.peekJson<WorkoutTemplate[]>(WORKOUT_TEMPLATES_KEY)![0].name).toBe("New Name");
    });

    it("inserts 10th template without dropping oldest (capacity = 10)", () => {
      const nineTemplates = Array.from({ length: 9 }, (_, i) =>
        makeTemplate(`t_${i + 1}`, { createdAt: 1000 + i })
      );
      storage.seed(WORKOUT_TEMPLATES_KEY, JSON.stringify(nineTemplates));

      const t10 = makeTemplate("t_10", { createdAt: 2000 });
      const result = saveWorkoutTemplate(t10);

      expect(result).toHaveLength(10);
      expect(result!.map((t) => t.id)).toEqual([
        "t_1", "t_2", "t_3", "t_4", "t_5", "t_6", "t_7", "t_8", "t_9", "t_10",
      ]);
    });

    it("inserts 11th template and drops oldest template (t_1)", () => {
      const tenTemplates = Array.from({ length: 10 }, (_, i) =>
        makeTemplate(`t_${i + 1}`, { createdAt: 1000 + i })
      );
      storage.seed(WORKOUT_TEMPLATES_KEY, JSON.stringify(tenTemplates));

      const t11 = makeTemplate("t_11", { createdAt: 2000 });
      const result = saveWorkoutTemplate(t11);

      expect(result).toHaveLength(10);
      expect(result!.map((t) => t.id)).toEqual([
        "t_2", "t_3", "t_4", "t_5", "t_6", "t_7", "t_8", "t_9", "t_10", "t_11",
      ]);
    });
  });

  // ── Group 5 — deleteWorkoutTemplate ─────────────────────────────────────────

  describe("Group 5 — deleteWorkoutTemplate", () => {
    it("returns null and makes 0 writes when storage read fails", () => {
      storage.failure = "read";
      const result = deleteWorkoutTemplate("t1");
      expect(result).toBeNull();
      expect(storage.writesTo(WORKOUT_TEMPLATES_KEY)).toBe(0);
    });

    it("hard-deletes matching live template", () => {
      const t1 = makeTemplate("t1");
      const t2 = makeTemplate("t2");
      storage.seed(WORKOUT_TEMPLATES_KEY, JSON.stringify([t1, t2]));

      const result = deleteWorkoutTemplate("t1");
      expect(result).toHaveLength(1);
      expect(result).toEqual([t2]);
      expect(storage.writesTo(WORKOUT_TEMPLATES_KEY)).toBe(1);
    });
  });

  // ── Group 6 — markWorkoutTemplateDeletedLocally & removeWorkoutTombstone ───

  describe("Group 6 — markWorkoutTemplateDeletedLocally & removeWorkoutTombstone", () => {
    it("markWorkoutTemplateDeletedLocally aborts write when storage read fails", () => {
      storage.failure = "read";
      markWorkoutTemplateDeletedLocally("t1");
      expect(storage.writesTo(WORKOUT_TEMPLATES_KEY)).toBe(0);
    });

    it("markWorkoutTemplateDeletedLocally appends _deletedAt timestamp to matching template", () => {
      const t1 = makeTemplate("t1");
      storage.seed(WORKOUT_TEMPLATES_KEY, JSON.stringify([t1]));

      markWorkoutTemplateDeletedLocally("t1");

      expect(storage.writesTo(WORKOUT_TEMPLATES_KEY)).toBe(1);
      const stored = storage.peekJson<CachedWorkoutEntry[]>(WORKOUT_TEMPLATES_KEY);
      expect(stored).toHaveLength(1);
      expect(stored![0].id).toBe("t1");
      expect(stored![0]._deletedAt).toBeTypeOf("number");
    });

    it("removeWorkoutTombstone aborts write when storage read fails", () => {
      storage.failure = "read";
      removeWorkoutTombstone("t1");
      expect(storage.writesTo(WORKOUT_TEMPLATES_KEY)).toBe(0);
    });

    it("removeWorkoutTombstone removes tombstone entry", () => {
      const t1Tombstone: CachedWorkoutEntry = { ...makeTemplate("t1"), _deletedAt: 100 };
      const t2 = makeTemplate("t2");
      storage.seed(WORKOUT_TEMPLATES_KEY, JSON.stringify([t1Tombstone, t2]));

      removeWorkoutTombstone("t1");

      expect(storage.writesTo(WORKOUT_TEMPLATES_KEY)).toBe(1);
      const stored = storage.peekJson<CachedWorkoutEntry[]>(WORKOUT_TEMPLATES_KEY);
      expect(stored).toEqual([t2]);
    });
  });

  // ── Group 7 — mergeWorkoutTemplates ─────────────────────────────────────────

  describe("Group 7 — mergeWorkoutTemplates", () => {
    it("prefers local entry when local updatedAt is higher", () => {
      const cloud = makeTemplate("t1", { updatedAt: 1000, name: "Cloud Name" });
      const local: CachedWorkoutEntry = makeTemplate("t1", { updatedAt: 2000, name: "Local Name" });

      const merged = mergeWorkoutTemplates([cloud], [local]);
      expect(merged).toHaveLength(1);
      expect(merged[0].name).toBe("Local Name");
      expect(merged[0].updatedAt).toBe(2000);
    });

    it("prefers cloud entry when cloud updatedAt is higher", () => {
      const cloud = makeTemplate("t1", { updatedAt: 3000, name: "Cloud Newer" });
      const local: CachedWorkoutEntry = makeTemplate("t1", { updatedAt: 2000, name: "Local Older" });

      const merged = mergeWorkoutTemplates([cloud], [local]);
      expect(merged).toHaveLength(1);
      expect(merged[0].name).toBe("Cloud Newer");
      expect(merged[0].updatedAt).toBe(3000);
    });

    it("deletes template when local tombstone _deletedAt is newer than cloud updatedAt", () => {
      const cloud = makeTemplate("t1", { updatedAt: 1000 });
      const tombstoneNewer: CachedWorkoutEntry = { ...makeTemplate("t1", { updatedAt: 1000 }), _deletedAt: 2000 };

      const merged = mergeWorkoutTemplates([cloud], [tombstoneNewer]);
      expect(merged).toHaveLength(0);
    });

    it("restores cloud template when cloud updatedAt is strictly newer than local tombstone _deletedAt", () => {
      const cloud = makeTemplate("t1", { updatedAt: 3000, name: "Cloud Restored" });
      const tombstoneOlder: CachedWorkoutEntry = { ...makeTemplate("t1", { updatedAt: 1000 }), _deletedAt: 2000 };

      const merged = mergeWorkoutTemplates([cloud], [tombstoneOlder]);
      expect(merged).toHaveLength(1);
      expect(merged[0].name).toBe("Cloud Restored");
    });

    it("M7 sentinel — cloud template wins when tombstone _deletedAt equals cloud updatedAt (not strictly newer)", () => {
      // _deletedAt === updatedAt (both 2000). _deletedAt > updatedAt is false -> cloud wins.
      // Under M7 (>=), _deletedAt >= updatedAt is true -> tombstone deletes cloud entry.
      const cloud = makeTemplate("t1", { updatedAt: 2000, name: "Cloud Equal" });
      const tombstoneEqual: CachedWorkoutEntry = { ...makeTemplate("t1", { updatedAt: 1000 }), _deletedAt: 2000 };

      const merged = mergeWorkoutTemplates([cloud], [tombstoneEqual]);
      expect(merged).toHaveLength(1);
      expect(merged[0].name).toBe("Cloud Equal");
    });

    it("sorts by createdAt ascending and truncates to WORKOUT_TEMPLATES_MAX (10)", () => {
      const elevenCloudTemplates = Array.from({ length: 11 }, (_, i) =>
        makeTemplate(`t_${i + 1}`, { createdAt: 2000 - i })
      );

      const merged = mergeWorkoutTemplates(elevenCloudTemplates, []);
      expect(merged).toHaveLength(10);
      expect(merged.map((t) => t.id)).toEqual([
        "t_10", "t_9", "t_8", "t_7", "t_6", "t_5", "t_4", "t_3", "t_2", "t_1",
      ]);
    });
  });

  // ── Group 8 — createWorkoutTemplateId ───────────────────────────────────────

  describe("Group 8 — createWorkoutTemplateId", () => {
    it("returns string with wtpl_ prefix", () => {
      const id = createWorkoutTemplateId();
      expect(id).toMatch(/^wtpl_\d+_[a-z0-9]{5}$/);
    });
  });
});
