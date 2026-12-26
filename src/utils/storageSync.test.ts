/**
 * Tests for the storage layer every screen in the app reads through.
 *
 * Two distinct rules are being pinned here, and they pull in opposite
 * directions on purpose:
 *
 *  1. A loader that COULD NOT READ returns `null` — "unknown". A key that was
 *     simply never written returns `[]` — "empty, and I am sure". Callers act
 *     on that difference; collapsing the two is what caused the data loss
 *     documented in templates.test.ts.
 *  2. A loader that read fine but found garbage INSIDE the payload drops the
 *     garbage and keeps the rest. Corruption in one food log must not cost the
 *     user the other 400.
 *
 * The nutrient ceilings are not arbitrary. Before they existed, a fat-fingered
 * `999999999` or a forged cloud document was accepted verbatim and wrecked
 * daily totals, macro bars, the adherence score and every chart's scaling.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLocalStorage, installFakeLocalStorage } from "../test/fakeLocalStorage";
import {
  DEFAULT_NOTIFICATION_PREFS,
  FOOD_LOG_LIMITS,
  LOCAL_STORAGE_KEYS,
  addToDeletedLogs,
  removeFromDeletedLogs,
  recoverCorruptLogKey,
  cleanFoodLogs,
  cleanSleepLogs,
  cleanWeightLogs,
  loadDeletedLogIds,
  loadFoodLogs,
  loadNotificationPrefs,
  loadSleepLogs,
  loadWeeklySnapshots,
  loadWeightLogs,
  loadWorkoutLogs,
  cleanWorkoutLogs,
  saveWorkoutLogs,
  saveSleepLogs,
  saveWeightLogs,
  hasAcknowledgedBarcodeBeta,
  setBarcodeBetaAcknowledged,
  mergeLogs,
  safeSetItem,
  saveFoodLogs,
} from "./storageSync";

let storage: FakeLocalStorage;

const validFoodLog = (id: string, timestamp = 1_700_000_000_000) => ({
  id,
  name: "Dal",
  calories: 200,
  protein: 12,
  carbs: 30,
  fats: 4,
  timestamp,
});

beforeEach(() => {
  storage = installFakeLocalStorage();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("loaders distinguish 'empty' from 'could not read'", () => {
  // Table-driven so a new loader added without this contract is obvious.
  const loaders: Array<[string, () => unknown, string]> = [
    ["loadFoodLogs", loadFoodLogs, LOCAL_STORAGE_KEYS.FOOD_LOGS],
    ["loadSleepLogs", loadSleepLogs, LOCAL_STORAGE_KEYS.SLEEP_LOGS],
    ["loadWeightLogs", loadWeightLogs, LOCAL_STORAGE_KEYS.WEIGHT_LOGS],
    ["loadWorkoutLogs", loadWorkoutLogs, LOCAL_STORAGE_KEYS.WORKOUT_LOGS],
    ["loadWeeklySnapshots", loadWeeklySnapshots, LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS],
  ];

  it.each(loaders)("%s returns [] when the key was never written", (_name, load) => {
    expect(load()).toEqual([]);
  });

  it.each(loaders)("%s returns null when storage throws", (_name, load) => {
    storage.failure = "read";
    expect(load()).toBeNull();
  });

  it.each(loaders)("%s returns null when the payload is corrupt", (_name, load, key) => {
    storage.seed(key, "{{{ truncated write");
    expect(load()).toBeNull();
  });
});

describe("notification prefs", () => {
  it("returns the defaults when nothing was ever saved", () => {
    expect(loadNotificationPrefs()).toEqual(DEFAULT_NOTIFICATION_PREFS);
  });

  it("returns null — not the defaults — when storage is unreadable", () => {
    // This distinction matters: silently handing back defaults would let a
    // caller persist them over the user's real, still-intact settings.
    storage.failure = "read";
    expect(loadNotificationPrefs()).toBeNull();
  });

  it("repairs individual bad fields instead of discarding the whole object", () => {
    storage.seed(LOCAL_STORAGE_KEYS.NOTIFICATION_PREFS, {
      breakfast: { enabled: false, hour: 7, minute: 30 },
      lunch: { enabled: true, hour: 99, minute: 15 },   // hour out of range
      dinner: "not an object",
    });

    const prefs = loadNotificationPrefs();

    expect(prefs?.breakfast).toEqual({ enabled: false, hour: 7, minute: 30 });
    expect(prefs?.lunch).toEqual({ enabled: true, hour: DEFAULT_NOTIFICATION_PREFS.lunch.hour, minute: 15 });
    expect(prefs?.dinner).toEqual(DEFAULT_NOTIFICATION_PREFS.dinner);
  });
});

describe("cleanFoodLogs rejects impossible nutrition without dropping the good rows", () => {
  it("keeps a valid log", () => {
    expect(cleanFoodLogs([validFoodLog("a")])).toHaveLength(1);
  });

  it.each([
    ["calories above the 10,000 kcal ceiling", { calories: 999_999_999 }],
    ["negative protein", { protein: -1 }],
    ["macros above the 1,000 g ceiling", { carbs: 5_000 }],
    ["Infinity", { fats: Number.POSITIVE_INFINITY }],
    ["NaN timestamp", { timestamp: Number.NaN }],
    ["a numeric id", { id: 7 }],
  ])("drops a log with %s", (_label, patch) => {
    const logs = cleanFoodLogs([{ ...validFoodLog("bad"), ...patch }, validFoodLog("good")]);
    expect(logs.map((l) => l.id)).toEqual(["good"]);
  });

  it("survives null, undefined and primitives in the array", () => {
    expect(cleanFoodLogs([null, undefined, 42, "x", validFoodLog("good")]).map((l) => l.id)).toEqual(["good"]);
  });

  it("returns [] rather than throwing when handed a non-array", () => {
    expect(cleanFoodLogs("not an array" as unknown as unknown[])).toEqual([]);
  });
});

describe("cleanSleepLogs", () => {
  it("migrates the legacy durationHours field to totalMinutes", () => {
    const [log] = cleanSleepLogs([
      { id: "a", durationHours: 7.5, quality: "Good", timestamp: 1_700_000_000_000 },
    ]);
    expect(log.totalMinutes).toBe(450);
  });

  it("rejects durations outside 30–960 minutes and unknown quality values", () => {
    const logs = cleanSleepLogs([
      { id: "short", totalMinutes: 10, quality: "Good", timestamp: 1 },
      { id: "long", totalMinutes: 1_500, quality: "Good", timestamp: 1 },
      { id: "quality", totalMinutes: 400, quality: "Amazing", timestamp: 1 },
      { id: "ok", totalMinutes: 400, quality: "Optimal", timestamp: 1 },
    ]);
    expect(logs.map((l) => l.id)).toEqual(["ok"]);
  });
});

describe("cleanWeightLogs", () => {
  it("rejects weights outside 20–500 and keeps plausible ones", () => {
    const logs = cleanWeightLogs([
      { id: "low", weight: 5, timestamp: 1 },
      { id: "high", weight: 900, timestamp: 1 },
      { id: "ok", weight: 74.5, timestamp: 1 },
    ]);
    expect(logs.map((l) => l.id)).toEqual(["ok"]);
  });
});

describe("cleanWorkoutLogs validates setLoads and preserves backward compatibility", () => {
  const validWorkoutLog = (id: string, setsPerformed = 3, setLoads?: number[]) => ({
    id,
    exerciseName: "Barbell Bench Press",
    setsPerformed,
    recommendedSets: 3,
    timestamp: 1_700_000_000_000,
    ...(setLoads !== undefined ? { setLoads } : {}),
  });

  it("preserves valid 0.5 kg increments and 0 kg bodyweight loads", () => {
    const logs = cleanWorkoutLogs([
      validWorkoutLog("w1", 3, [0, 0.5, 82.5]),
      validWorkoutLog("w2", 1, [0]),
      validWorkoutLog("w3", 2, [142.5, 145.0]),
    ]);
    expect(logs).toHaveLength(3);
    expect(logs[0].setLoads).toEqual([0, 0.5, 82.5]);
    expect(logs[1].setLoads).toEqual([0]);
    expect(logs[2].setLoads).toEqual([142.5, 145.0]);
  });

  it("preserves legacy WorkoutLog records without setLoads", () => {
    const legacy = validWorkoutLog("legacy", 4);
    const logs = cleanWorkoutLogs([legacy]);
    expect(logs).toHaveLength(1);
    expect(logs[0].setLoads).toBeUndefined();
    expect(logs[0].setsPerformed).toBe(4);
  });

  it("preserves boundary loads up to 500 kg (400 kg accepted, 500 kg accepted)", () => {
    const logs = cleanWorkoutLogs([
      validWorkoutLog("w400", 1, [400]),
      validWorkoutLog("w500", 1, [500]),
    ]);
    expect(logs).toHaveLength(2);
    expect(logs[0].setLoads).toEqual([400]);
    expect(logs[1].setLoads).toEqual([500]);
  });

  it("validates intensity rating (1-5 accepted, out-of-range/non-integers dropped, undefined preserved)", () => {
    const valid1 = { ...validWorkoutLog("v1", 1, [100]), intensity: 1 as const };
    const valid5 = { ...validWorkoutLog("v5", 1, [100]), intensity: 5 as const };
    const validUndef = validWorkoutLog("vUndef", 1, [100]);
    const bad0 = { ...validWorkoutLog("b0", 1, [100]), intensity: 0 as any };
    const bad6 = { ...validWorkoutLog("b6", 1, [100]), intensity: 6 as any };
    const badFloat = { ...validWorkoutLog("bFloat", 1, [100]), intensity: 3.5 as any };
    const badStr = { ...validWorkoutLog("bStr", 1, [100]), intensity: "4" as any };

    const cleaned = cleanWorkoutLogs([valid1, valid5, validUndef, bad0, bad6, badFloat, badStr]);
    expect(cleaned.map((l) => l.id)).toEqual(["v1", "v5", "vUndef"]);
    expect(cleaned[0].intensity).toBe(1);
    expect(cleaned[1].intensity).toBe(5);
    expect(cleaned[2].intensity).toBeUndefined();
  });

  it("preserves lbs-converted loads at 0.01 kg precision (100, 135, 225, 315 lbs)", () => {
    const logs = cleanWorkoutLogs([
      validWorkoutLog("lbs1", 3, [45.36, 61.24, 102.06]),
      validWorkoutLog("lbs2", 1, [142.88]),
      validWorkoutLog("lbs3", 2, [80.3, 80.35]),
    ]);
    expect(logs.map((l) => l.id)).toEqual(["lbs1", "lbs2", "lbs3"]);
    expect(logs[0].setLoads).toEqual([45.36, 61.24, 102.06]);
    expect(logs[1].setLoads).toEqual([142.88]);
    expect(logs[2].setLoads).toEqual([80.3, 80.35]);
  });

  it.each([
    ["invalid fractional increments beyond 0.01 kg such as 80.335", [80.0, 80.335, 80.0]],
    ["negative load values", [-0.5, 60, 60]],
    ["loads exceeding 500 kg UI/safety ceiling (e.g. 500.5 kg rejected)", [60, 500.5, 60]],
    ["non-finite loads (Infinity)", [60, Number.POSITIVE_INFINITY, 60]],
    ["NaN loads", [60, Number.NaN, 60]],
    ["mismatched setLoads array length (2 loads for 3 sets)", [60, 60]],
    ["mismatched setLoads array length (4 loads for 3 sets)", [60, 60, 60, 60]],
    ["non-numeric elements in setLoads", [60, "80" as any, 60]],
    ["non-array setLoads payload", "80kg" as any],
  ])("drops workout log with %s", (_label, badSetLoads) => {
    const bad = {
      ...validWorkoutLog("bad", 3),
      setLoads: badSetLoads,
    };
    const good = validWorkoutLog("good", 3, [80, 80, 80]);
    const logs = cleanWorkoutLogs([bad, good]);
    expect(logs.map((l) => l.id)).toEqual(["good"]);
  });

  it("saveWorkoutLogs cleans setLoads before persisting", () => {
    saveWorkoutLogs([
      validWorkoutLog("good", 2, [50, 52.5]),
      validWorkoutLog("goodLbs", 2, [45.36, 61.24]),
      { ...validWorkoutLog("bad", 2), setLoads: [50, 50.335] },
    ]);
    expect(storage.peekJson<Array<{ id: string }>>(LOCAL_STORAGE_KEYS.WORKOUT_LOGS)?.map((l) => l.id)).toEqual(["good", "goodLbs"]);
  });

  it("mergeLogs preserves setLoads for both local and cloud logs", () => {
    const merged = mergeLogs(
      [validWorkoutLog("local", 2, [60, 62.5])],
      [validWorkoutLog("cloud", 3, [100, 100, 105])],
    );
    expect(merged).toHaveLength(2);
    expect(merged.find((l) => l.id === "local")?.setLoads).toEqual([60, 62.5]);
    expect(merged.find((l) => l.id === "cloud")?.setLoads).toEqual([100, 100, 105]);
  });
});

describe("safeSetItem never throws, and says whether it worked", () => {
  it("returns true on success and actually stores the value", () => {
    expect(safeSetItem("k", "v")).toBe(true);
    expect(storage.peek("k")).toBe("v");
  });

  it("returns false instead of throwing when the write fails", () => {
    storage.failure = "write";
    expect(() => safeSetItem("k", "v")).not.toThrow();
    expect(safeSetItem("k", "v")).toBe(false);
  });

  it("saveFoodLogs cleans before persisting, so corruption cannot round-trip", () => {
    saveFoodLogs([validFoodLog("good"), { ...validFoodLog("bad"), calories: 999_999_999 }]);
    expect(storage.peekJson<Array<{ id: string }>>(LOCAL_STORAGE_KEYS.FOOD_LOGS)?.map((l) => l.id)).toEqual(["good"]);
  });

  it("tells the user exactly once, no matter how many writes fail after that", async () => {
    // The handler is one-shot by design (App.tsx shows a toast). A fresh module
    // instance is required because `hasReportedFailure` is module-level state
    // that survives between tests in the same file.
    vi.resetModules();
    const fresh = await import("./storageSync");
    const onFailure = vi.fn();
    fresh.setStorageFailureHandler(onFailure);

    storage.failure = "write";
    fresh.safeSetItem("a", "1");
    fresh.safeSetItem("b", "2");
    fresh.safeSetItem("c", "3");

    expect(onFailure).toHaveBeenCalledTimes(1);
    expect(onFailure.mock.calls[0][0]).toBe("a");
  });

  it("a throwing handler cannot break the write path", async () => {
    vi.resetModules();
    const fresh = await import("./storageSync");
    fresh.setStorageFailureHandler(() => {
      throw new Error("the toast component blew up");
    });

    storage.failure = "write";
    expect(() => fresh.safeSetItem("k", "v")).not.toThrow();
    expect(fresh.safeSetItem("k", "v")).toBe(false);
  });
});

describe("tombstones — a deleted log must not come back from the cloud", () => {
  it("loadDeletedLogIds returns an empty Set when nothing was deleted", () => {
    expect(loadDeletedLogIds()).toEqual(new Set());
  });

  it("returns null when storage is unreadable, not an empty Set", () => {
    // An empty Set would tell mergeLogs nothing was ever deleted, and every
    // deleted log would be resurrected on the next sync.
    storage.failure = "read";
    expect(loadDeletedLogIds()).toBeNull();
  });

  it("returns null when the payload is not an array", () => {
    storage.seed(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS, { id: "a" });
    expect(loadDeletedLogIds()).toBeNull();
  });

  it("mergeLogs drops tombstoned ids from both sides", () => {
    storage.seed(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS, ["dead"]);

    const merged = mergeLogs(
      [validFoodLog("local", 1_000), validFoodLog("dead", 900)],
      [validFoodLog("cloud", 2_000), validFoodLog("dead", 3_000)],
    );

    expect(merged.map((l) => l.id)).toEqual(["local", "cloud"]);
  });

  it("mergeLogs returns local-only when the tombstone list is unreadable", () => {
    // Fail closed: without the tombstone list we cannot tell which cloud entries
    // were deleted offline, so we admit none of them rather than resurrect them.
    storage.seed(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS, "{corrupt");

    const merged = mergeLogs([validFoodLog("local", 1_000)], [validFoodLog("cloud", 2_000)]);

    expect(merged.map((l) => l.id)).toEqual(["local"]);
  });

  it("mergeLogs dedupes by id, keeping the newer timestamp, sorted ascending", () => {
    const merged = mergeLogs(
      [validFoodLog("a", 3_000), validFoodLog("both", 1_000)],
      [validFoodLog("b", 2_000), { ...validFoodLog("both", 5_000), name: "newer" }],
    );

    expect(merged.map((l) => l.id)).toEqual(["b", "a", "both"]);
    expect(merged.find((l) => l.id === "both")?.name).toBe("newer");
  });

  it("addToDeletedLogs preserves a corrupt payload instead of overwriting it", () => {
    storage.seed(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS, "{corrupt");

    addToDeletedLogs("x");

    expect(storage.writesTo(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS)).toBe(0);
    expect(storage.peek(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS)).toBe("{corrupt");
  });

  it("addToDeletedLogs caps the list at 500 ids, evicting the oldest", () => {
    // Unbounded, this list is JSON-parsed on every mergeLogs call at every login
    // and grows forever for a long-lived account.
    storage.seed(
      LOCAL_STORAGE_KEYS.DELETED_LOG_IDS,
      Array.from({ length: 500 }, (_, i) => `id-${i}`),
    );

    addToDeletedLogs("newest");

    const ids = loadDeletedLogIds();
    expect(ids?.size).toBe(500);
    expect(ids?.has("id-0")).toBe(false);
    expect(ids?.has("newest")).toBe(true);
  });
});

describe("Barcode Scanner Beta First-Use Persistence", () => {
  it("defaults to unacknowledged (false)", () => {
    expect(hasAcknowledgedBarcodeBeta()).toBe(false);
  });

  it("persists acknowledgement cleanly via setBarcodeBetaAcknowledged", () => {
    setBarcodeBetaAcknowledged();
    expect(hasAcknowledgedBarcodeBeta()).toBe(true);
  });
});

describe("FOOD_LOG_LIMITS boundaries and firestore.rules parity", () => {
  it("exports aligned limits and accepts values at the ceiling while rejecting values above it", () => {
    expect(FOOD_LOG_LIMITS.MAX_CALORIES).toBe(10000);
    expect(FOOD_LOG_LIMITS.MAX_MACRO_GRAMS).toBe(1000);
    expect(FOOD_LOG_LIMITS.MANUAL_MAX_CALORIES).toBe(5000);
    expect(FOOD_LOG_LIMITS.MANUAL_MAX_MACRO_GRAMS).toBe(500);

    const cleaned = cleanFoodLogs([
      {
        ...validFoodLog("at-limit"),
        calories: FOOD_LOG_LIMITS.MAX_CALORIES,
        protein: FOOD_LOG_LIMITS.MAX_MACRO_GRAMS,
        carbs: FOOD_LOG_LIMITS.MAX_MACRO_GRAMS,
        fats: FOOD_LOG_LIMITS.MAX_MACRO_GRAMS,
      },
      { ...validFoodLog("over-cal"), calories: FOOD_LOG_LIMITS.MAX_CALORIES + 1 },
      { ...validFoodLog("over-pro"), protein: FOOD_LOG_LIMITS.MAX_MACRO_GRAMS + 1 },
      { ...validFoodLog("over-carb"), carbs: FOOD_LOG_LIMITS.MAX_MACRO_GRAMS + 1 },
      { ...validFoodLog("over-fat"), fats: FOOD_LOG_LIMITS.MAX_MACRO_GRAMS + 1 },
    ]);

    expect(cleaned.map((log) => log.id)).toEqual(["at-limit"]);
  });

  it("matches foodLogValid() ceilings in firestore.rules", () => {
    const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
    const fnMatch = rules.match(/function foodLogValid\(\)\s*\{([\s\S]*?)\n {4}\}/);
    expect(fnMatch, "foodLogValid function must exist in firestore.rules").not.toBeNull();
    const body = fnMatch![1];

    expect(body).toContain(`request.resource.data.calories <= ${FOOD_LOG_LIMITS.MAX_CALORIES}`);
    expect(body).toContain(`request.resource.data.protein <= ${FOOD_LOG_LIMITS.MAX_MACRO_GRAMS}`);
    expect(body).toContain(`request.resource.data.carbs <= ${FOOD_LOG_LIMITS.MAX_MACRO_GRAMS}`);
    expect(body).toContain(`request.resource.data.fats <= ${FOOD_LOG_LIMITS.MAX_MACRO_GRAMS}`);
  });
});

describe("save*Logs return signals, tombstone pruning, corrupt recovery, and quota ordering", () => {
  it("saveFoodLogs/saveSleepLogs/saveWeightLogs/saveWorkoutLogs return true on success and false on write failure", () => {
    expect(saveFoodLogs([validFoodLog("f1")])).toBe(true);
    expect(saveSleepLogs([{ id: "s1", totalMinutes: 480, quality: "Good", timestamp: 1 }])).toBe(true);
    expect(saveWeightLogs([{ id: "w1", weight: 75, timestamp: 1 }])).toBe(true);
    expect(saveWorkoutLogs([{ id: "wo1", exerciseName: "Squat", setsPerformed: 3, recommendedSets: 3, timestamp: 1 }])).toBe(true);

    storage.failure = "write";
    expect(saveFoodLogs([validFoodLog("f2")])).toBe(false);
    expect(saveSleepLogs([{ id: "s2", totalMinutes: 480, quality: "Good", timestamp: 1 }])).toBe(false);
    expect(saveWeightLogs([{ id: "w2", weight: 75, timestamp: 1 }])).toBe(false);
    expect(saveWorkoutLogs([{ id: "wo2", exerciseName: "Squat", setsPerformed: 3, recommendedSets: 3, timestamp: 1 }])).toBe(false);
  });

  it("removeFromDeletedLogs prunes confirmed tombstones and preserves corrupt payloads", () => {
    storage.seed(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS, ["a", "b"]);
    expect(removeFromDeletedLogs("a")).toBe(true);
    expect(Array.from(loadDeletedLogIds() ?? [])).toEqual(["b"]);
    expect(removeFromDeletedLogs("missing")).toBe(true);

    storage.seed(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS, "{corrupt");
    expect(removeFromDeletedLogs("b")).toBe(false);
    expect(storage.peek(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS)).toBe("{corrupt");
  });

  it("recoverCorruptLogKey recovers only on confirmed online fetch and filters tombstones", () => {
    storage.seed(LOCAL_STORAGE_KEYS.DELETED_LOG_IDS, ["dead"]);
    const cloud = [validFoodLog("alive"), validFoodLog("dead")];

    expect(
      recoverCorruptLogKey(null, cloud, { cloudFetchSucceeded: false, isOnline: true, saveLogs: saveFoodLogs })
    ).toEqual({ recovered: false, logs: null });

    expect(
      recoverCorruptLogKey(null, cloud, { cloudFetchSucceeded: true, isOnline: false, saveLogs: saveFoodLogs })
    ).toEqual({ recovered: false, logs: null });

    const recovered = recoverCorruptLogKey(null, cloud, {
      cloudFetchSucceeded: true,
      isOnline: true,
      saveLogs: saveFoodLogs,
    });
    expect(recovered.recovered).toBe(true);
    expect(recovered.logs?.map((l) => l.id)).toEqual(["alive"]);
    expect(loadFoodLogs()?.map((l) => l.id)).toEqual(["alive"]);
  });

  it("handleAddFoodLog in App.tsx checks loadFoodLogs() === null before tryConsumeUsage('foodLog')", () => {
    const appSource = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
    const fnStart = appSource.indexOf("const handleAddFoodLog = async");
    expect(fnStart).toBeGreaterThan(-1);
    const fnBody = appSource.slice(fnStart, fnStart + 1800);
    const localNullCheckIdx = fnBody.indexOf("if (localFood === null)");
    const quotaIdx = fnBody.indexOf('tryConsumeUsage("foodLog")');

    expect(localNullCheckIdx).toBeGreaterThan(-1);
    expect(quotaIdx).toBeGreaterThan(-1);
    expect(localNullCheckIdx).toBeLessThan(quotaIdx);
  });
});
