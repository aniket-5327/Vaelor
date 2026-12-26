import { describe, it, expect, vi } from "vitest";
import { persistSleepLog, persistWorkoutLog, persistTemplate } from "./logPersistence";
import type { SleepLog, WorkoutLog } from "../types";
import type { WorkoutTemplate } from "./workoutTemplates";

const SAMPLE_SLEEP: SleepLog = {
  id: "s1",
  totalMinutes: 480,
  quality: "Good",
  timestamp: new Date(2026, 11, 25, 8, 0, 0, 0).getTime(),
};

const SAMPLE_WORKOUT: WorkoutLog = {
  id: "w1",
  exerciseName: "Barbell Bench Press",
  setsPerformed: 3,
  recommendedSets: 3,
  timestamp: new Date(2026, 11, 25, 16, 0, 0, 0).getTime(),
  setLoads: [61.24, 61.24, 61.24],
  intensity: 4,
};

function makeLogDeps<T>(overrides: Partial<Parameters<typeof persistSleepLog>[1]> = {}) {
  return {
    isHealthConsentActive: vi.fn(() => true),
    getAdherenceDateStr: vi.fn(() => "Fri Dec 25 2026"),
    loadLogs: vi.fn<() => T[] | null>(() => []),
    saveLogs: vi.fn(() => true),
    setLogs: vi.fn(),
    currentUserId: "uid-123",
    saveUserLog: vi.fn(async () => {}),
    showSyncError: vi.fn(),
    ...(overrides as object),
  };
}

describe("persistSleepLog", () => {
  it("returns false without cloud write when consent is inactive", async () => {
    const deps = makeLogDeps<SleepLog>({ isHealthConsentActive: vi.fn(() => false) });
    const ok = await persistSleepLog(SAMPLE_SLEEP, deps);

    expect(ok).toBe(false);
    expect(deps.loadLogs).not.toHaveBeenCalled();
    expect(deps.saveLogs).not.toHaveBeenCalled();
    expect(deps.setLogs).not.toHaveBeenCalled();
    expect(deps.saveUserLog).not.toHaveBeenCalled();
    expect(deps.showSyncError).toHaveBeenCalledTimes(1);
  });

  it("returns false without cloud write when local storage returns null", async () => {
    const deps = makeLogDeps<SleepLog>({ loadLogs: vi.fn(() => null) });
    const ok = await persistSleepLog(SAMPLE_SLEEP, deps);

    expect(ok).toBe(false);
    expect(deps.saveLogs).not.toHaveBeenCalled();
    expect(deps.setLogs).not.toHaveBeenCalled();
    expect(deps.saveUserLog).not.toHaveBeenCalled();
    expect(deps.showSyncError).toHaveBeenCalledWith("This entry could not be saved on this device.");
  });

  it("stamps adherenceDay, writes locally before state, syncs cloud, and returns true", async () => {
    const deps = makeLogDeps<SleepLog>();
    const ok = await persistSleepLog(SAMPLE_SLEEP, deps);
    const stamped = { ...SAMPLE_SLEEP, adherenceDay: "Fri Dec 25 2026" };

    expect(ok).toBe(true);
    expect(deps.saveLogs).toHaveBeenCalledWith([stamped]);
    expect(deps.setLogs).toHaveBeenCalledWith([stamped]);
    expect(deps.saveUserLog).toHaveBeenCalledWith("uid-123", stamped);
    expect(deps.showSyncError).not.toHaveBeenCalled();
  });

  it("aborts state mutation and cloud write when saveLogs returns false", async () => {
    const deps = makeLogDeps<SleepLog>({ saveLogs: vi.fn(() => false) });
    const ok = await persistSleepLog(SAMPLE_SLEEP, deps);

    expect(ok).toBe(false);
    expect(deps.saveLogs).toHaveBeenCalledTimes(1);
    expect(deps.setLogs).not.toHaveBeenCalled();
    expect(deps.saveUserLog).not.toHaveBeenCalled();
    expect(deps.showSyncError).toHaveBeenCalledWith("This entry could not be saved on this device.");
  });
});

describe("persistWorkoutLog", () => {
  it("returns false without cloud write when consent is inactive", async () => {
    const deps = makeLogDeps<WorkoutLog>({ isHealthConsentActive: vi.fn(() => false) });
    const ok = await persistWorkoutLog(SAMPLE_WORKOUT, deps);

    expect(ok).toBe(false);
    expect(deps.saveLogs).not.toHaveBeenCalled();
    expect(deps.setLogs).not.toHaveBeenCalled();
    expect(deps.saveUserLog).not.toHaveBeenCalled();
    expect(deps.showSyncError).toHaveBeenCalledTimes(1);
  });

  it("returns false without cloud write when local storage returns null", async () => {
    const deps = makeLogDeps<WorkoutLog>({ loadLogs: vi.fn(() => null) });
    const ok = await persistWorkoutLog(SAMPLE_WORKOUT, deps);

    expect(ok).toBe(false);
    expect(deps.saveLogs).not.toHaveBeenCalled();
    expect(deps.setLogs).not.toHaveBeenCalled();
    expect(deps.saveUserLog).not.toHaveBeenCalled();
    expect(deps.showSyncError).toHaveBeenCalledWith("This entry could not be saved on this device.");
  });

  it("returns true when local save succeeds even if cloud write throws", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const deps = makeLogDeps<WorkoutLog>({
      saveUserLog: vi.fn(async () => {
        throw new Error("offline");
      }),
    });
    const ok = await persistWorkoutLog(SAMPLE_WORKOUT, deps);

    expect(ok).toBe(true);
    expect(deps.saveLogs).toHaveBeenCalledTimes(1);
    expect(deps.setLogs).toHaveBeenCalledTimes(1);
    expect(deps.showSyncError).toHaveBeenCalledWith(
      "Workout entry saved locally but could not sync to cloud. It will upload automatically on next login."
    );
    consoleSpy.mockRestore();
  });

  it("aborts state mutation and cloud write when saveLogs returns false", async () => {
    const deps = makeLogDeps<WorkoutLog>({ saveLogs: vi.fn(() => false) });
    const ok = await persistWorkoutLog(SAMPLE_WORKOUT, deps);

    expect(ok).toBe(false);
    expect(deps.saveLogs).toHaveBeenCalledTimes(1);
    expect(deps.setLogs).not.toHaveBeenCalled();
    expect(deps.saveUserLog).not.toHaveBeenCalled();
    expect(deps.showSyncError).toHaveBeenCalledWith("This entry could not be saved on this device.");
  });
});

describe("persistTemplate", () => {
  const sampleTemplate: WorkoutTemplate = {
    id: "wtpl_1",
    name: "Push Day",
    createdAt: 100,
    updatedAt: 100,
    items: [{ exerciseName: "Barbell Bench Press", targetSets: 3 }],
    schemaVersion: 1,
  };

  it("returns false without cloud write when consent is inactive or saveLocal returns null", async () => {
    const saveCloud = vi.fn(async () => {});
    const showSyncError = vi.fn();
    const setTemplates = vi.fn();

    const noConsent = await persistTemplate(sampleTemplate, {
      isHealthConsentActive: () => false,
      saveLocal: () => [sampleTemplate],
      setTemplates,
      cloudSyncEnabled: true,
      currentUserId: "uid-123",
      saveCloud,
      showSyncError,
      consentMessage: "Consent needed",
      cloudErrorMessage: "Cloud failed",
      logPrefix: "[WorkoutTemplates]",
    });
    expect(noConsent).toBe(false);
    expect(saveCloud).not.toHaveBeenCalled();

    const localFail = await persistTemplate(sampleTemplate, {
      isHealthConsentActive: () => true,
      saveLocal: () => null,
      setTemplates,
      cloudSyncEnabled: true,
      currentUserId: "uid-123",
      saveCloud,
      showSyncError,
      consentMessage: "Consent needed",
      cloudErrorMessage: "Cloud failed",
      logPrefix: "[WorkoutTemplates]",
    });
    expect(localFail).toBe(false);
    expect(saveCloud).not.toHaveBeenCalled();
    expect(setTemplates).not.toHaveBeenCalled();
  });
});
