import { describe, it, expect, vi } from "vitest";
import { persistWeightLog } from "./weightLogPersistence";
import type { WeightLog } from "../types";

const SAMPLE_LOG: WeightLog = {
  id: "1798193000000",
  weight: 72.575,
  timestamp: new Date(2026, 11, 25, 15, 30, 0, 0).getTime(),
};

function createDeps(overrides: Partial<Parameters<typeof persistWeightLog>[1]> = {}) {
  return {
    isHealthConsentActive: vi.fn(() => true),
    getAdherenceDateStr: vi.fn(() => "Fri Dec 25 2026"),
    loadWeightLogs: vi.fn<() => WeightLog[] | null>(() => []),
    saveWeightLogs: vi.fn(() => true),
    setWeightLogs: vi.fn(),
    currentUserId: "uid-123",
    saveUserWeightLog: vi.fn(async () => {}),
    showSyncError: vi.fn(),
    ...overrides,
  };
}

describe("persistWeightLog (handleAddWeightLog logic)", () => {
  it("returns false and skips local/cloud writes when health consent is inactive", async () => {
    const deps = createDeps({ isHealthConsentActive: vi.fn(() => false) });

    const ok = await persistWeightLog(SAMPLE_LOG, deps);

    expect(ok).toBe(false);
    expect(deps.loadWeightLogs).not.toHaveBeenCalled();
    expect(deps.setWeightLogs).not.toHaveBeenCalled();
    expect(deps.saveWeightLogs).not.toHaveBeenCalled();
    expect(deps.saveUserWeightLog).not.toHaveBeenCalled();
    expect(deps.showSyncError).toHaveBeenCalledTimes(1);
  });

  it("returns false and skips cloud save when local storage is unreadable (null)", async () => {
    const deps = createDeps({ loadWeightLogs: vi.fn(() => null) });

    const ok = await persistWeightLog(SAMPLE_LOG, deps);

    expect(ok).toBe(false);
    expect(deps.setWeightLogs).not.toHaveBeenCalled();
    expect(deps.saveWeightLogs).not.toHaveBeenCalled();
    expect(deps.saveUserWeightLog).not.toHaveBeenCalled();
    expect(deps.showSyncError).toHaveBeenCalledWith("This entry could not be saved on this device.");
  });

  it("stamps adherenceDay, persists locally, syncs to cloud, and returns true", async () => {
    const existing: WeightLog = {
      id: "1",
      weight: 73.0,
      timestamp: SAMPLE_LOG.timestamp - 86400000,
      adherenceDay: "Thu Dec 24 2026",
    };
    const deps = createDeps({ loadWeightLogs: vi.fn(() => [existing]) });

    const ok = await persistWeightLog(SAMPLE_LOG, deps);

    const expectedStamped: WeightLog = { ...SAMPLE_LOG, adherenceDay: "Fri Dec 25 2026" };
    expect(ok).toBe(true);
    expect(deps.setWeightLogs).toHaveBeenCalledWith([existing, expectedStamped]);
    expect(deps.saveWeightLogs).toHaveBeenCalledWith([existing, expectedStamped]);
    expect(deps.saveUserWeightLog).toHaveBeenCalledWith("uid-123", expectedStamped);
    expect(deps.showSyncError).not.toHaveBeenCalled();
  });

  it("returns true when local save succeeds even if cloud sync throws", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = createDeps({
      saveUserWeightLog: vi.fn(async () => {
        throw new Error("offline");
      }),
    });

    const ok = await persistWeightLog(SAMPLE_LOG, deps);

    expect(ok).toBe(true);
    expect(deps.setWeightLogs).toHaveBeenCalledTimes(1);
    expect(deps.saveWeightLogs).toHaveBeenCalledTimes(1);
    expect(deps.showSyncError).toHaveBeenCalledWith(
      "Weight entry saved locally but could not sync to cloud. It will upload automatically on next login."
    );
    consoleSpy.mockRestore();
  });

  it("aborts state mutation and cloud write when saveWeightLogs returns false", async () => {
    const deps = createDeps({ saveWeightLogs: vi.fn(() => false) });

    const ok = await persistWeightLog(SAMPLE_LOG, deps);

    expect(ok).toBe(false);
    expect(deps.saveWeightLogs).toHaveBeenCalledTimes(1);
    expect(deps.setWeightLogs).not.toHaveBeenCalled();
    expect(deps.saveUserWeightLog).not.toHaveBeenCalled();
    expect(deps.showSyncError).toHaveBeenCalledWith("This entry could not be saved on this device.");
  });
});
