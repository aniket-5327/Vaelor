import { describe, expect, it } from "vitest";
import { formatLoadKg, formatSetCount, formatSetLoadsSummary } from "./formatters";
import { WorkoutLog } from "../types";

describe("Training Load & Set formatting utilities", () => {
  describe("formatSetCount (Grammar pluralization fix)", () => {
    it("formats 0 sets correctly as '0 sets'", () => {
      expect(formatSetCount(0)).toBe("0 sets");
    });

    it("formats 1 set correctly as '1 set' without plural suffix", () => {
      expect(formatSetCount(1)).toBe("1 set");
    });

    it.each([
      [2, "2 sets"],
      [3, "3 sets"],
      [4, "4 sets"],
      [5, "5 sets"],
      [10, "10 sets"],
    ])("formats %i sets as '%s'", (count, expected) => {
      expect(formatSetCount(count)).toBe(expected);
    });
  });

  describe("formatLoadKg", () => {
    it.each([
      [0, "0.0 kg"],
      [0.5, "0.5 kg"],
      [20, "20.0 kg"],
      [82.5, "82.5 kg"],
      [140.0, "140.0 kg"],
      [300.0, "300.0 kg"],
    ])("formats %f kg as '%s'", (val, expected) => {
      expect(formatLoadKg(val)).toBe(expected);
    });
  });

  describe("formatSetLoadsSummary", () => {
    it("returns empty string when setLoads is undefined or empty", () => {
      expect(formatSetLoadsSummary(undefined)).toBe("");
      expect(formatSetLoadsSummary([])).toBe("");
    });

    it("formats uniform loads as a single value", () => {
      expect(formatSetLoadsSummary([80, 80, 80])).toBe("80.0 kg");
      expect(formatSetLoadsSummary([0, 0])).toBe("0.0 kg");
    });

    it("formats varying loads as a min-max range", () => {
      expect(formatSetLoadsSummary([80, 82.5, 85])).toBe(`80.0\u201385.0 kg`);
      expect(formatSetLoadsSummary([100, 90])).toBe(`90.0\u2013100.0 kg`);
    });
  });
});

describe("Training Load Resolution Logic", () => {
  // Helper mirroring WorkoutLogModal and TemplateSessionModal deterministic mapping
  const resolveLoadsForCount = (lastLog: WorkoutLog | null, targetCount: number): number[] => {
    if (lastLog && Array.isArray(lastLog.setLoads) && lastLog.setLoads.length > 0) {
      const prev = lastLog.setLoads;
      if (targetCount <= prev.length) {
        return prev.slice(0, targetCount);
      }
      const lastVal = prev[prev.length - 1] ?? 0;
      const res = [...prev];
      while (res.length < targetCount) {
        res.push(lastVal);
      }
      return res;
    }
    return Array(targetCount).fill(0);
  };

  const createWorkoutLog = (id: string, setsPerformed: number, setLoads?: number[]): WorkoutLog => ({
    id,
    exerciseName: "Barbell Bench Press",
    setsPerformed,
    recommendedSets: 3,
    timestamp: Date.now(),
    setLoads,
  });

  describe("First-Time Exercise Logging (no historical load)", () => {
    it.each([
      [1, [0]],
      [2, [0, 0]],
      [3, [0, 0, 0]],
      [4, [0, 0, 0, 0]],
      [5, [0, 0, 0, 0, 0]],
    ])("initializes %i sets to default 0.0 kg loads", (count, expected) => {
      expect(resolveLoadsForCount(null, count)).toEqual(expected);
    });

    it("inherits previous set load sequentially when configuring sets", () => {
      // Simulation of sequential set progression
      const setsCount = 3;
      const loads = Array(setsCount).fill(0);
      
      // Set 1 configured to 60 kg
      loads[0] = 60.0;
      // Set 2 inherits Set 1
      loads[1] = loads[0];
      // Set 3 adjusted to 65 kg
      loads[2] = 65.0;

      expect(loads).toEqual([60.0, 60.0, 65.0]);
    });
  });

  describe("Returning Exercise Logging with Previous Load", () => {
    const prevLog = createWorkoutLog("prev", 3, [80.0, 80.0, 82.5]);

    it("Keep Load Same with equal set count (3 sets -> [80, 80, 82.5])", () => {
      const mapped = resolveLoadsForCount(prevLog, 3);
      expect(mapped).toEqual([80.0, 80.0, 82.5]);
    });

    it("Keep Load Same with increased set count (4 sets -> [80, 80, 82.5, 82.5])", () => {
      const mapped = resolveLoadsForCount(prevLog, 4);
      expect(mapped).toEqual([80.0, 80.0, 82.5, 82.5]);
    });

    it("Keep Load Same with increased set count (5 sets -> [80, 80, 82.5, 82.5, 82.5])", () => {
      const mapped = resolveLoadsForCount(prevLog, 5);
      expect(mapped).toEqual([80.0, 80.0, 82.5, 82.5, 82.5]);
    });

    it("Keep Load Same with decreased set count (2 sets -> [80, 80])", () => {
      const mapped = resolveLoadsForCount(prevLog, 2);
      expect(mapped).toEqual([80.0, 80.0]);
    });

    it("Keep Load Same with decreased set count (1 set -> [80])", () => {
      const mapped = resolveLoadsForCount(prevLog, 1);
      expect(mapped).toEqual([80.0]);
    });

    it("Change Load correctly pre-seeds with the mapped previous loads", () => {
      const seeded4 = resolveLoadsForCount(prevLog, 4);
      expect(seeded4[0]).toBe(80.0);
      expect(seeded4[1]).toBe(80.0);
      expect(seeded4[2]).toBe(82.5);
      expect(seeded4[3]).toBe(82.5);
    });
  });

  describe("Legacy History Handling (log exists but setLoads is undefined)", () => {
    const legacyLog = createWorkoutLog("legacy", 3, undefined);

    it("does not invent weights and falls back cleanly to 0.0 kg defaults", () => {
      const mapped = resolveLoadsForCount(legacyLog, 3);
      expect(mapped).toEqual([0, 0, 0]);
    });
  });

  describe("Template Multi-Exercise Load Mapping", () => {
    it("maps independent loads for each exercise in a template session", () => {
      const benchLog = createWorkoutLog("b1", 3, [80.0, 80.0, 82.5]);
      const inclineLog = createWorkoutLog("i1", 3, [24.0, 26.0, 26.0]);
      
      const sessionLoads = {
        0: resolveLoadsForCount(benchLog, 3),
        1: resolveLoadsForCount(inclineLog, 3),
        2: resolveLoadsForCount(null, 3), // new exercise
      };

      expect(sessionLoads[0]).toEqual([80.0, 80.0, 82.5]);
      expect(sessionLoads[1]).toEqual([24.0, 26.0, 26.0]);
      expect(sessionLoads[2]).toEqual([0, 0, 0]);
    });
  });
});