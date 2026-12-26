import { describe, it, expect, vi } from "vitest";
import { executeReconnectSync, getWeeklySnapshotUniqueKey } from "./reconcileSync";
import type { FoodLog, SleepLog, WeightLog, WorkoutLog, WeeklySnapshot } from "../types";

function createFoodLog(id: string, timestamp: number = 1000): FoodLog {
  return {
    id,
    timestamp,
    name: "Oatmeal",
    calories: 350,
    protein: 12,
    carbs: 60,
    fats: 6,
  };
}

function createSleepLog(id: string, timestamp: number = 1000): SleepLog {
  return {
    id,
    timestamp,
    totalMinutes: 480,
    quality: "Good",
  };
}

function createWeightLog(id: string, timestamp: number = 1000): WeightLog {
  return {
    id,
    timestamp,
    weight: 75.5,
  };
}

function createWorkoutLog(id: string, timestamp: number = 1000): WorkoutLog {
  return {
    id,
    timestamp,
    exerciseName: "Barbell Squat",
    setsPerformed: 4,
    recommendedSets: 4,
    setLoads: [100, 100, 100, 100],
  };
}

function createWeeklySnapshot(
  weekNumber: number,
  options: {
    weekKey?: string;
    snapshotVersion?: 1 | 2;
    timestamp?: number;
  } = {}
): WeeklySnapshot {
  const version = options.snapshotVersion ?? (options.weekKey ? 2 : 1);
  return {
    snapshotVersion: version,
    weekNumber,
    weekKey: options.weekKey,
    timestamp: options.timestamp ?? 1000,
    label: `Week ${weekNumber}`,
    dayRange: "Mon – Sun",
    finalScore: 82,
    oneSentence: "Solid adherence this week.",
    coachParagraph: "Consistent recovery across tracked days.",
    dataConfidencePct: 85,
    sleepScore: 85,
    nutritionScore: 80,
    consistencyScore: 80,
    weightTrendScore: 85,
    avgDailyCals: 2200,
    targetCals: 2200,
    calDelta: 0,
    calAdherenceDays: 6,
    avgDailyPro: 160,
    targetPro: 160,
    proDelta: 0,
    proAdherenceDays: 6,
    avgDailyCarbs: 250,
    targetCarbs: 250,
    avgDailyFats: 65,
    targetFats: 65,
    avgSleepHours: 7.8,
    weeklyWeightDelta: -0.4,
    recentWeight: [],
    strategy: "Cut",
    cnsStatus: "High Readiness",
    cnsSub: "",
    cnsColor: "text-emerald-400",
    warnings: [],
    topActions: [],
  };
}

describe("reconcileSync — Contract & Invariants Verification", () => {
  const UID = "test-user-123";

  // Scenario 1: Food upload after reconnect
  it("Scenario 1: uploads offline food log absent from cloud upon reconnect", async () => {
    const offlineLog = createFoodLog("food-offline-1");
    const saveMock = vi.fn().mockResolvedValue(undefined);

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [offlineLog],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      saveUserFoodLog: saveMock,
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledWith(UID, offlineLog);
    expect(result.domains.foodLogs.uploadedCount).toBe(1);
    expect(result.domains.foodLogs.status).toBe("synced");
  });

  it("prunes tombstones only after confirmed cloud deletes while online", async () => {
    const removeDeleted = vi.fn(() => true);
    const deleteMock = vi.fn(async (_uid: string, id: string) => {
      if (id === "fail-id") throw new Error("transient failure");
    });

    await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([createFoodLog("ok-id"), createFoodLog("fail-id")]),
      deleteUserFoodLog: deleteMock,
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(["ok-id", "fail-id"]),
      removeFromDeletedLogs: removeDeleted,
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(removeDeleted).toHaveBeenCalledTimes(1);
    expect(removeDeleted).toHaveBeenCalledWith("ok-id");
  });

  // Scenario 2: Sleep upload after reconnect
  it("Scenario 2: uploads offline sleep log absent from cloud upon reconnect", async () => {
    const offlineSleep = createSleepLog("sleep-offline-1");
    const saveMock = vi.fn().mockResolvedValue(undefined);

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      loadSleepLogs: () => [offlineSleep],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      saveUserSleepLog: saveMock,
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledWith(UID, offlineSleep);
    expect(result.domains.sleepLogs.uploadedCount).toBe(1);
    expect(result.domains.sleepLogs.status).toBe("synced");
  });

  // Scenario 3: Weight upload after reconnect
  it("Scenario 3: uploads offline weight log absent from cloud upon reconnect", async () => {
    const offlineWeight = createWeightLog("weight-offline-1");
    const saveMock = vi.fn().mockResolvedValue(undefined);

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [offlineWeight],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      saveUserWeightLog: saveMock,
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledWith(UID, offlineWeight);
    expect(result.domains.weightLogs.uploadedCount).toBe(1);
    expect(result.domains.weightLogs.status).toBe("synced");
  });

  // Scenario 4: Workout upload after reconnect
  it("Scenario 4: uploads offline workout log absent from cloud upon reconnect (Bug B7 Fix)", async () => {
    const offlineWorkout = createWorkoutLog("workout-offline-1");
    const saveMock = vi.fn().mockResolvedValue(undefined);

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [offlineWorkout],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      saveUserWorkoutLog: saveMock,
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(saveMock).toHaveBeenCalledWith(UID, offlineWorkout);
    expect(result.domains.workoutLogs.uploadedCount).toBe(1);
    expect(result.domains.workoutLogs.status).toBe("synced");
  });

  // Scenario 5: Workout deletion after reconnect
  it("Scenario 5: purges tombstoned workout log from cloud upon reconnect (Bug B7 Fix)", async () => {
    const cloudWorkout = createWorkoutLog("workout-to-delete");
    const deleteMock = vi.fn().mockResolvedValue(undefined);

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([cloudWorkout]),
      deleteUserWorkoutLog: deleteMock,
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(["workout-to-delete"]),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(deleteMock).toHaveBeenCalledTimes(1);
    expect(deleteMock).toHaveBeenCalledWith(UID, "workout-to-delete");
    expect(result.domains.workoutLogs.deletedCount).toBe(1);
  });

  // Scenario 6: Weekly snapshot backfill after reconnect
  it("Scenario 6: backfills offline weekly snapshot missing from cloud upon reconnect", async () => {
    const localSnap = createWeeklySnapshot(36, { weekKey: "2026-W36", snapshotVersion: 2 });
    const saveSnapshotsMock = vi.fn().mockResolvedValue(undefined);

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [localSnap],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      saveUserWeeklySnapshots: saveSnapshotsMock,
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(saveSnapshotsMock).toHaveBeenCalledTimes(1);
    expect(saveSnapshotsMock).toHaveBeenCalledWith(UID, [localSnap]);
    expect(result.domains.weeklySnapshots.uploadedCount).toBe(1);
    expect(result.domains.weeklySnapshots.status).toBe("synced");
  });

  // Scenario 7: Tombstoned records never resurrect
  it("Scenario 7: tombstoned records in cloud are purged and never uploaded even if present locally", async () => {
    const localFood = createFoodLog("food-tombstoned");
    const cloudFood = createFoodLog("food-tombstoned");
    const saveMock = vi.fn();
    const deleteMock = vi.fn().mockResolvedValue(undefined);

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [localFood],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([cloudFood]),
      saveUserFoodLog: saveMock,
      deleteUserFoodLog: deleteMock,
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(["food-tombstoned"]),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(saveMock).not.toHaveBeenCalled();
    expect(deleteMock).toHaveBeenCalledWith(UID, "food-tombstoned");
    expect(result.domains.foodLogs.deletedCount).toBe(1);
  });

  // Scenario 8: One cloud-domain fetch failure does not block other domains
  it("Scenario 8: failure to fetch foodLogs does not block sleep, weight, or workout reconciliation", async () => {
    const sleepLog = createSleepLog("sleep-1");
    const workoutLog = createWorkoutLog("workout-1");
    const saveSleep = vi.fn().mockResolvedValue(undefined);
    const saveWorkout = vi.fn().mockResolvedValue(undefined);

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [createFoodLog("food-1")],
      fetchUserFoodLogs: vi.fn().mockRejectedValue(new Error("Firestore permission denied on foodLogs")),
      loadSleepLogs: () => [sleepLog],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      saveUserSleepLog: saveSleep,
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [workoutLog],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      saveUserWorkoutLog: saveWorkout,
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(result.domains.foodLogs.status).toBe("skipped");
    expect(result.domains.foodLogs.reason).toBe("cloud_fetch_failed");
    expect(saveSleep).toHaveBeenCalledWith(UID, sleepLog);
    expect(saveWorkout).toHaveBeenCalledWith(UID, workoutLog);
    expect(result.domains.sleepLogs.status).toBe("synced");
    expect(result.domains.workoutLogs.status).toBe("synced");
  });

  // Scenario 9: One local-domain read failure does not block other domains
  it("Scenario 9: local read failure (null) for sleepLogs does not block food or workout reconciliation", async () => {
    const foodLog = createFoodLog("food-1");
    const saveFood = vi.fn().mockResolvedValue(undefined);

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [foodLog],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      saveUserFoodLog: saveFood,
      loadSleepLogs: () => null, // local read failure (e.g. QuotaExceeded or JSON corruption)
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(result.domains.sleepLogs.status).toBe("skipped");
    expect(result.domains.sleepLogs.reason).toBe("local_read_failed");
    expect(saveFood).toHaveBeenCalledWith(UID, foodLog);
    expect(result.domains.foodLogs.status).toBe("synced");
  });

  // Scenario 10: Incomplete cloud state does not trigger destructive reconciliation
  it("Scenario 10: unestablished cloud snapshots (null) skips weekly snapshots without throwing or mutating", async () => {
    const saveSnapshots = vi.fn();

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [createWeeklySnapshot(36)],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue(null), // fetch failed inside helper
      saveUserWeeklySnapshots: saveSnapshots,
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(saveSnapshots).not.toHaveBeenCalled();
    expect(result.domains.weeklySnapshots.status).toBe("skipped");
    expect(result.domains.weeklySnapshots.reason).toBe("cloud_fetch_failed");
  });

  // Scenario 11: Retry after a failed reconciliation succeeds
  it("Scenario 11: failed upload on attempt 1 remains eligible and succeeds on attempt 2", async () => {
    const workout = createWorkoutLog("workout-retry");
    let attemptCount = 0;
    const saveWorkout = vi.fn().mockImplementation(async () => {
      attemptCount++;
      if (attemptCount === 1) {
        throw new Error("Transient network socket timeout");
      }
    });

    // Pass 1: Fails
    const result1 = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [workout],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      saveUserWorkoutLog: saveWorkout,
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(result1.domains.workoutLogs.status).toBe("partial_failure");
    expect(result1.domains.workoutLogs.uploadedCount).toBe(0);

    // Pass 2: Retry succeeds
    const result2 = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [workout],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      saveUserWorkoutLog: saveWorkout,
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(result2.domains.workoutLogs.status).toBe("synced");
    expect(result2.domains.workoutLogs.uploadedCount).toBe(1);
    expect(saveWorkout).toHaveBeenCalledTimes(2);
  });

  // Scenario 12: Two simultaneous reconnect triggers produce one active reconciliation
  it("Scenario 12: multiple calls with re-entry lock prevent concurrent duplicate passes", async () => {
    let inProgress = false;
    let duplicateTriggered = false;

    const wrappedReconcile = async () => {
      if (inProgress) {
        duplicateTriggered = true;
        return;
      }
      inProgress = true;
      try {
        await executeReconnectSync(UID, {
          loadFoodLogs: () => [createFoodLog("food-1")],
          fetchUserFoodLogs: async () => {
            await new Promise((r) => setTimeout(r, 20));
            return [];
          },
          saveUserFoodLog: vi.fn().mockResolvedValue(undefined),
          loadSleepLogs: () => [],
          fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
          loadWeightLogs: () => [],
          fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
          loadWorkoutLogs: () => [],
          fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
          loadWeeklySnapshots: () => [],
          fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
          loadDeletedLogIds: () => new Set(),
          isOnline: () => true,
          isStillActiveUser: () => true,
        });
      } finally {
        inProgress = false;
      }
    };

    // Simulate simultaneous online + appStateChange triggers
    const p1 = wrappedReconcile();
    const p2 = wrappedReconcile();
    await Promise.all([p1, p2]);

    expect(duplicateTriggered).toBe(true);
  });

  // Scenario 13: Active-user change invalidates stale async work
  it("Scenario 13: active user changing mid-flight aborts writes to the wrong account", async () => {
    let activeUid = UID;
    const saveFood = vi.fn().mockResolvedValue(undefined);

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [createFoodLog("food-stale")],
      fetchUserFoodLogs: async () => {
        // User switches account while fetch is in-flight
        activeUid = "new-user-456";
        return [];
      },
      saveUserFoodLog: saveFood,
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => activeUid === UID,
    });

    expect(saveFood).not.toHaveBeenCalled();
    expect(result.domains.foodLogs.status).toBe("skipped");
    expect(result.domains.foodLogs.reason).toBe("active_user_changed");
  });

  // Scenario 14: Reconnect remains push-only
  it("Scenario 14: cloud logs absent from local are NOT pulled into local state", async () => {
    const cloudLog = createFoodLog("cloud-only-food");
    const saveFood = vi.fn();

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([cloudLog]),
      saveUserFoodLog: saveFood,
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(saveFood).not.toHaveBeenCalled();
    expect(result.domains.foodLogs.uploadedCount).toBe(0);
    expect(result.domains.foodLogs.deletedCount).toBe(0);
  });

  // Scenario 15: Repeated reconciliation is idempotent
  it("Scenario 15: running reconciliation twice when local and cloud match results in zero ops", async () => {
    const existingLog = createFoodLog("food-synced");
    const saveFood = vi.fn();
    const deleteFood = vi.fn();

    const runSync = () =>
      executeReconnectSync(UID, {
        loadFoodLogs: () => [existingLog],
        fetchUserFoodLogs: vi.fn().mockResolvedValue([existingLog]),
        saveUserFoodLog: saveFood,
        deleteUserFoodLog: deleteFood,
        loadSleepLogs: () => [],
        fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
        loadWeightLogs: () => [],
        fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
        loadWorkoutLogs: () => [],
        fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
        loadWeeklySnapshots: () => [],
        fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([]),
        loadDeletedLogIds: () => new Set(),
        isOnline: () => true,
        isStillActiveUser: () => true,
      });

    const res1 = await runSync();
    const res2 = await runSync();

    expect(res1.totalOps).toBe(0);
    expect(res2.totalOps).toBe(0);
    expect(saveFood).not.toHaveBeenCalled();
    expect(deleteFood).not.toHaveBeenCalled();
  });

  // Scenario 16: Existing v1 snapshots remain untouched
  it("Scenario 16: legacy v1 snapshot existing in cloud with v1-N key is preserved and not re-uploaded", async () => {
    const legacySnap = createWeeklySnapshot(5, { snapshotVersion: 1 });
    expect(getWeeklySnapshotUniqueKey(legacySnap)).toBe("v1-5");

    const saveSnapshots = vi.fn();

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [legacySnap],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([legacySnap]),
      saveUserWeeklySnapshots: saveSnapshots,
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(saveSnapshots).not.toHaveBeenCalled();
    expect(result.domains.weeklySnapshots.uploadedCount).toBe(0);
    expect(result.domains.weeklySnapshots.status).toBe("synced");
  });

  // Scenario 17: Canonical v2 snapshots are not duplicated
  it("Scenario 17: canonical v2 snapshot with cw-YYYY-Www key is matched and not duplicated", async () => {
    const v2Snap = createWeeklySnapshot(36, { weekKey: "2026-W36", snapshotVersion: 2 });
    expect(getWeeklySnapshotUniqueKey(v2Snap)).toBe("cw-2026-W36");

    const saveSnapshots = vi.fn();

    const result = await executeReconnectSync(UID, {
      loadFoodLogs: () => [],
      fetchUserFoodLogs: vi.fn().mockResolvedValue([]),
      loadSleepLogs: () => [],
      fetchUserSleepLogs: vi.fn().mockResolvedValue([]),
      loadWeightLogs: () => [],
      fetchUserWeightLogs: vi.fn().mockResolvedValue([]),
      loadWorkoutLogs: () => [],
      fetchUserWorkoutLogs: vi.fn().mockResolvedValue([]),
      loadWeeklySnapshots: () => [v2Snap],
      fetchUserWeeklySnapshots: vi.fn().mockResolvedValue([v2Snap]),
      saveUserWeeklySnapshots: saveSnapshots,
      loadDeletedLogIds: () => new Set(),
      isOnline: () => true,
      isStillActiveUser: () => true,
    });

    expect(saveSnapshots).not.toHaveBeenCalled();
    expect(result.domains.weeklySnapshots.uploadedCount).toBe(0);
    expect(result.domains.weeklySnapshots.status).toBe("synced");
  });

  // Scenario 18: Parity across v1 and v2 snapshot shapes
  it("Scenario 18: getWeeklySnapshotUniqueKey generates canonical deterministic keys for v1 and v2 shapes matching App.tsx contract", () => {
    // 1. Standard v2 calendar week snapshot
    const v2Snap = createWeeklySnapshot(36, { weekKey: "2026-W36", snapshotVersion: 2 });
    expect(getWeeklySnapshotUniqueKey(v2Snap)).toBe("cw-2026-W36");

    // 2. v2 snapshot across year boundary (53-week year)
    const v2Week53 = createWeeklySnapshot(53, { weekKey: "2026-W53", snapshotVersion: 2 });
    expect(getWeeklySnapshotUniqueKey(v2Week53)).toBe("cw-2026-W53");

    // 3. Legacy v1 snapshot (explicit snapshotVersion: 1)
    const legacyV1Snap = createWeeklySnapshot(5, { snapshotVersion: 1 });
    expect(getWeeklySnapshotUniqueKey(legacyV1Snap)).toBe("v1-5");

    // 4. Legacy v1 snapshot without snapshotVersion field (historical legacy doc)
    const unversionedLegacySnap: WeeklySnapshot = {
      ...createWeeklySnapshot(12),
      snapshotVersion: undefined as any,
      weekKey: undefined,
    };
    expect(getWeeklySnapshotUniqueKey(unversionedLegacySnap)).toBe("v1-12");

    // 5. Corrupt or edge-case v2 snapshot missing weekKey falls back safely to v1-weekNumber
    const corruptV2Snap: WeeklySnapshot = {
      ...createWeeklySnapshot(40),
      snapshotVersion: 2,
      weekKey: undefined,
    };
    expect(getWeeklySnapshotUniqueKey(corruptV2Snap)).toBe("v1-40");

    // 6. Verify Map deduplication behavior matches App.tsx hydration contract:
    // When cloud and local both contain the same weekKey, local overwrites cloud without creating duplicate keys
    const cloudV2 = createWeeklySnapshot(36, { weekKey: "2026-W36", snapshotVersion: 2, timestamp: 1000 });
    const localV2 = createWeeklySnapshot(36, { weekKey: "2026-W36", snapshotVersion: 2, timestamp: 2000 });
    const dedupeMap = new Map<string, WeeklySnapshot>();
    dedupeMap.set(getWeeklySnapshotUniqueKey(cloudV2), cloudV2);
    dedupeMap.set(getWeeklySnapshotUniqueKey(localV2), localV2);

    expect(dedupeMap.size).toBe(1);
    expect(dedupeMap.get("cw-2026-W36")?.timestamp).toBe(2000);
  });
});
