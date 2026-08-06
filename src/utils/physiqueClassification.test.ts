import { describe, it, expect } from "vitest";
import { classifyPhysique } from "./physiqueClassification";

describe("physiqueClassification.ts", () => {
  describe("Group 1 — muscularity boundary is inclusive (>=) for both genders", () => {
    it("classifies male muscularity boundary at 20", () => {
      const atBoundary = classifyPhysique(20, 15, "male");
      expect(atBoundary.axes.muscularity.relative).toBe("high");
      expect(atBoundary.axes.muscularity.distance).toBe(0);

      const belowBoundary = classifyPhysique(19.999, 15, "male");
      expect(belowBoundary.axes.muscularity.relative).toBe("low");
      expect(belowBoundary.axes.muscularity.distance).toBeCloseTo(-0.0010000000000012221, 4);
    });

    it("classifies female muscularity boundary at 16", () => {
      const atBoundary = classifyPhysique(16, 22, "female");
      expect(atBoundary.axes.muscularity.relative).toBe("high");
      expect(atBoundary.axes.muscularity.distance).toBe(0);

      const belowBoundary = classifyPhysique(15.999, 22, "female");
      expect(belowBoundary.axes.muscularity.relative).toBe("low");
      expect(belowBoundary.axes.muscularity.distance).toBeCloseTo(-0.0009999999999994458, 4);
    });
  });

  describe("Group 2 — adiposity boundary is inclusive (>=) for both genders", () => {
    it("classifies male adiposity boundary at 15", () => {
      const atBoundary = classifyPhysique(20, 15, "male");
      expect(atBoundary.axes.adiposity.relative).toBe("high");
      expect(atBoundary.axes.adiposity.distance).toBe(0);

      const belowBoundary = classifyPhysique(20, 14.999, "male");
      expect(belowBoundary.axes.adiposity.relative).toBe("low");
      expect(belowBoundary.axes.adiposity.distance).toBeCloseTo(-0.0009999999999994458, 4);
    });

    it("classifies female adiposity boundary at 22", () => {
      const atBoundary = classifyPhysique(16, 22, "female");
      expect(atBoundary.axes.adiposity.relative).toBe("high");
      expect(atBoundary.axes.adiposity.distance).toBe(0);

      const belowBoundary = classifyPhysique(16, 21.999, "female");
      expect(belowBoundary.axes.adiposity.relative).toBe("low");
      expect(belowBoundary.axes.adiposity.distance).toBeCloseTo(-0.0010000000000012221, 4);
    });
  });

  describe("Group 3 — 'other' gender is grouped identically with 'male'", () => {
    it("produces identical output for 'other' and 'male'", () => {
      const otherRes = classifyPhysique(20, 15, "other");
      const maleRes = classifyPhysique(20, 15, "male");
      expect(otherRes).toEqual(maleRes);
    });
  });

  describe("Group 4 — all four quadrants away from thresholds with real confidence", () => {
    it("classifies LowMuscleLowFat quadrant", () => {
      const res = classifyPhysique(17, 12, "male");
      expect(res.quadrant).toBe("LowMuscleLowFat");
      expect(res.confidence).toBeCloseTo(0.6, 4);
    });

    it("classifies LowMuscleHighFat quadrant", () => {
      const res = classifyPhysique(17, 20, "male");
      expect(res.quadrant).toBe("LowMuscleHighFat");
      expect(res.confidence).toBeCloseTo(0.6, 4);
    });

    it("classifies HighMuscleLowFat quadrant", () => {
      const res = classifyPhysique(24, 12, "male");
      expect(res.quadrant).toBe("HighMuscleLowFat");
      expect(res.confidence).toBeCloseTo(0.8, 4);
    });

    it("classifies HighMuscleHighFat quadrant", () => {
      const res = classifyPhysique(24, 20, "male");
      expect(res.quadrant).toBe("HighMuscleHighFat");
      expect(res.confidence).toBeCloseTo(0.8, 4);
    });
  });

  describe("Group 5 — confidence saturation and boundary Behavior", () => {
    it("saturates to 1 when distance reaches 25% of threshold", () => {
      const res = classifyPhysique(25, 20, "male");
      expect(res.confidence).toBe(1);
    });

    it("calculates near-saturation confidence just below boundary", () => {
      const res = classifyPhysique(24.999, 20, "male");
      expect(res.confidence).toBeCloseTo(0.9997999999999998, 6);
    });

    it("returns 0 confidence when value is exactly on threshold", () => {
      const res = classifyPhysique(20, 20, "male");
      expect(res.confidence).toBe(0);
    });
  });

  describe("Finding 1 — unvalidated inputs produce coherent-looking outputs", () => {
    it("accepts negative body fat percentage without throwing", () => {
      const res = classifyPhysique(20, -5, "male");
      expect(res.quadrant).toBe("HighMuscleLowFat");
      expect(typeof res.confidence).toBe("number");
    });

    it("accepts 0 FFMI without throwing", () => {
      const res = classifyPhysique(0, 15, "male");
      expect(res.quadrant).toBe("LowMuscleHighFat");
      expect(typeof res.confidence).toBe("number");
    });
  });
});
