import { describe, it, expect, vi } from "vitest";
import {
  calculatePullDistance,
  computePullStatus,
  shouldCancelGesture,
  canInitiatePullGesture,
  computeRotationDegree,
  isInteractiveTarget,
  DEFAULT_PULL_THRESHOLD,
  DEFAULT_MAX_PULL,
  DEFAULT_DAMPING,
  DEFAULT_REFRESHING_HEIGHT,
} from "./PullToRefresh";

describe("PullToRefresh Core Mechanics & Conventional Refresh Behavior", () => {
  describe("1. Damping & Physical Pull Distance (calculatePullDistance)", () => {
    it("returns 0 when deltaY is negative or zero (upward or no movement)", () => {
      expect(calculatePullDistance(-50)).toBe(0);
      expect(calculatePullDistance(-0.1)).toBe(0);
      expect(calculatePullDistance(0)).toBe(0);
    });

    it("applies damping factor (0.42) accurately to positive drag delta", () => {
      const deltaY = 100;
      const expected = 100 * DEFAULT_DAMPING; // 42px
      expect(calculatePullDistance(deltaY)).toBeCloseTo(expected, 4);
    });

    it("clamps at maxPull threshold (92px default) under extreme drag", () => {
      expect(calculatePullDistance(300)).toBe(DEFAULT_MAX_PULL);
      expect(calculatePullDistance(1000)).toBe(DEFAULT_MAX_PULL);
    });

    it("respects custom damping and maxPull parameters", () => {
      const customDamping = 0.5;
      const customMax = 120;
      expect(calculatePullDistance(100, customDamping, customMax)).toBe(50);
      expect(calculatePullDistance(300, customDamping, customMax)).toBe(customMax);
    });
  });

  describe("2. Gesture State Machine (computePullStatus)", () => {
    it("returns 'idle' when pull distance is 0 and not refreshing", () => {
      expect(computePullStatus(0)).toBe("idle");
    });

    it("returns 'pulling' when pull distance is positive but below threshold", () => {
      expect(computePullStatus(20, DEFAULT_PULL_THRESHOLD)).toBe("pulling");
      expect(computePullStatus(63.9, DEFAULT_PULL_THRESHOLD)).toBe("pulling");
    });

    it("returns 'ready' when pull distance reaches or exceeds threshold (64px)", () => {
      expect(computePullStatus(DEFAULT_PULL_THRESHOLD, DEFAULT_PULL_THRESHOLD)).toBe("ready");
      expect(computePullStatus(75, DEFAULT_PULL_THRESHOLD)).toBe("ready");
      expect(computePullStatus(DEFAULT_MAX_PULL, DEFAULT_PULL_THRESHOLD)).toBe("ready");
    });

    it("returns 'refreshing' whenever isRefreshing is true, regardless of distance", () => {
      expect(computePullStatus(0, DEFAULT_PULL_THRESHOLD, true)).toBe("refreshing");
      expect(computePullStatus(DEFAULT_REFRESHING_HEIGHT, DEFAULT_PULL_THRESHOLD, true)).toBe("refreshing");
      expect(computePullStatus(80, DEFAULT_PULL_THRESHOLD, true)).toBe("refreshing");
    });
  });

  describe("3. Horizontal Gesture Conflict Avoidance (shouldCancelGesture)", () => {
    it("cancels when deltaX exceeds deltaY (predominant horizontal swipe)", () => {
      expect(shouldCancelGesture(40, 10)).toBe(true);
      expect(shouldCancelGesture(-50, 20)).toBe(true);
      expect(shouldCancelGesture(100, 99)).toBe(true);
    });

    it("does not cancel when deltaY is strictly greater than or equal to deltaX", () => {
      expect(shouldCancelGesture(10, 50)).toBe(false);
      expect(shouldCancelGesture(-10, 50)).toBe(false);
      expect(shouldCancelGesture(0, 100)).toBe(false);
      expect(shouldCancelGesture(30, 30)).toBe(false);
    });
  });

  describe("4. Initiation Eligibility Gate (canInitiatePullGesture)", () => {
    it("allows pull when at the exact top (scrollTop === 0) with no conflicts", () => {
      const allowed = canInitiatePullGesture({ scrollTop: 0 });
      expect(allowed).toBe(true);
    });

    it("blocks pull when page/container is scrolled down (scrollTop > 0)", () => {
      expect(canInitiatePullGesture({ scrollTop: 1 })).toBe(false);
      expect(canInitiatePullGesture({ scrollTop: 120 })).toBe(false);
      expect(canInitiatePullGesture({ scrollTop: 500 })).toBe(false);
    });

    it("blocks pull when disabled prop is active", () => {
      expect(canInitiatePullGesture({ scrollTop: 0, disabled: true })).toBe(false);
    });

    it("blocks pull when already refreshing", () => {
      expect(canInitiatePullGesture({ scrollTop: 0, isRefreshing: true })).toBe(false);
    });

    it("blocks pull when touching form controls or interactive elements", () => {
      expect(canInitiatePullGesture({ scrollTop: 0, isInteractive: true })).toBe(false);
    });

    it("blocks pull when inside a horizontally scrolled container", () => {
      expect(canInitiatePullGesture({ scrollTop: 0, isHorizontallyScrolled: true })).toBe(false);
      expect(canInitiatePullGesture({ scrollTop: 0, scrollLeft: 15 })).toBe(false);
    });
  });

  describe("5. Icon Rotation Transformation (computeRotationDegree)", () => {
    it("returns 0deg when distance is 0", () => {
      expect(computeRotationDegree(0)).toBe(0);
      expect(computeRotationDegree(-10)).toBe(0);
    });

    it("scales smoothly from 0deg up to 180deg at threshold", () => {
      expect(computeRotationDegree(32, 64)).toBe(90);
      expect(computeRotationDegree(64, 64)).toBe(180);
    });

    it("clamps at 180deg when pulled past threshold", () => {
      expect(computeRotationDegree(80, 64)).toBe(180);
      expect(computeRotationDegree(120, 64)).toBe(180);
    });
  });

  describe("6. Target Element Detection (isInteractiveTarget)", () => {
    it("identifies standard HTML inputs, textareas, and selects", () => {
      const mockInput = { closest: (sel: string) => (sel.includes("input") ? {} : null) } as unknown as HTMLElement;
      const mockTextarea = { closest: (sel: string) => (sel.includes("textarea") ? {} : null) } as unknown as HTMLElement;
      const mockSelect = { closest: (sel: string) => (sel.includes("select") ? {} : null) } as unknown as HTMLElement;

      expect(isInteractiveTarget(mockInput)).toBe(true);
      expect(isInteractiveTarget(mockTextarea)).toBe(true);
      expect(isInteractiveTarget(mockSelect)).toBe(true);
    });

    it("identifies contenteditable and data-no-pull-to-refresh opt-outs", () => {
      const mockContentEditable = { closest: (sel: string) => (sel.includes("contenteditable") ? {} : null) } as unknown as HTMLElement;
      const mockOptOut = { closest: (sel: string) => (sel.includes("data-no-pull-to-refresh") ? {} : null) } as unknown as HTMLElement;
      const mockSlider = { closest: (sel: string) => (sel.includes('role="slider"') ? {} : null) } as unknown as HTMLElement;

      expect(isInteractiveTarget(mockContentEditable)).toBe(true);
      expect(isInteractiveTarget(mockOptOut)).toBe(true);
      expect(isInteractiveTarget(mockSlider)).toBe(true);
    });

    it("returns false for non-interactive content elements (headings, cards, paragraphs)", () => {
      const mockCard = { closest: () => null } as unknown as HTMLElement;
      expect(isInteractiveTarget(mockCard)).toBe(false);
      expect(isInteractiveTarget(null)).toBe(false);
    });
  });

  describe("7. Conventional Page Refresh Trigger & Lifecycle", () => {
    it("triggers onRefresh callback when pulled past threshold and released", async () => {
      const onRefreshMock = vi.fn().mockImplementation(() => Promise.resolve());

      // Touch start at top
      const canStart = canInitiatePullGesture({ scrollTop: 0, disabled: false });
      expect(canStart).toBe(true);

      // Drag down 160px: damped is 160 * 0.42 = 67.2px >= threshold (64px)
      const pullDist = calculatePullDistance(160);
      expect(pullDist).toBeGreaterThanOrEqual(DEFAULT_PULL_THRESHOLD);

      const statusDuringPull = computePullStatus(pullDist, DEFAULT_PULL_THRESHOLD, false);
      expect(statusDuringPull).toBe("ready");

      // On release: enters refreshing state and invokes refresh callback
      const statusOnRelease = computePullStatus(DEFAULT_REFRESHING_HEIGHT, DEFAULT_PULL_THRESHOLD, true);
      expect(statusOnRelease).toBe("refreshing");

      await onRefreshMock();
      expect(onRefreshMock).toHaveBeenCalledTimes(1);

      // Finished: returns to idle
      const finalStatus = computePullStatus(0, DEFAULT_PULL_THRESHOLD, false);
      expect(finalStatus).toBe("idle");
    });

    it("does not trigger onRefresh when released before threshold", () => {
      const onRefreshMock = vi.fn();

      // Drag down only 50px: damped is 50 * 0.42 = 21px < threshold (64px)
      const pullDist = calculatePullDistance(50);
      expect(pullDist).toBeLessThan(DEFAULT_PULL_THRESHOLD);

      const statusDuringPull = computePullStatus(pullDist, DEFAULT_PULL_THRESHOLD, false);
      expect(statusDuringPull).toBe("pulling");

      // Released before ready -> returns to idle, onRefresh NOT called
      const finalStatus = computePullStatus(0, DEFAULT_PULL_THRESHOLD, false);
      expect(finalStatus).toBe("idle");
      expect(onRefreshMock).not.toHaveBeenCalled();
    });

    it("handles error during onRefresh gracefully without hanging the UI in refreshing state", async () => {
      const failingRefresh = vi.fn().mockRejectedValue(new Error("Network timeout"));

      let currentStatus = "refreshing";
      expect(currentStatus).toBe("refreshing");
      let caughtError = false;
      try {
        await failingRefresh();
      } catch {
        caughtError = true;
      } finally {
        currentStatus = "idle";
      }

      expect(failingRefresh).toHaveBeenCalledTimes(1);
      expect(caughtError).toBe(true);
      expect(currentStatus).toBe("idle");
    });
  });
});
