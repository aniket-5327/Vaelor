import { beforeEach, describe, expect, it } from "vitest";
import { FakeLocalStorage, installFakeLocalStorage } from "../test/fakeLocalStorage";
import { LOCAL_STORAGE_KEYS } from "./storageSync";
import { MEAL_TEMPLATES_KEY } from "./templates";
import { WORKOUT_TEMPLATES_KEY } from "./workoutTemplates";
import { RECENT_FOODS_KEY } from "./recentFoods";
import {
  clearAllUserLocalState,
  DELETE_IN_PROGRESS_KEY,
  ERASE_IN_PROGRESS_KEY,
} from "./userLocalState";

let storage: FakeLocalStorage;

beforeEach(() => {
  storage = installFakeLocalStorage();
});

describe("clearAllUserLocalState", () => {
  it("wipes all static user keys and dynamic prefixes while preserving unrelated keys", () => {
    const userStaticKeys = [
      LOCAL_STORAGE_KEYS.ONBOARDING_ANSWERS,
      LOCAL_STORAGE_KEYS.ONBOARDING_ANALYSIS,
      LOCAL_STORAGE_KEYS.FOOD_LOGS,
      LOCAL_STORAGE_KEYS.SLEEP_LOGS,
      LOCAL_STORAGE_KEYS.WEIGHT_LOGS,
      LOCAL_STORAGE_KEYS.WORKOUT_LOGS,
      LOCAL_STORAGE_KEYS.WEEKLY_SNAPSHOTS,
      LOCAL_STORAGE_KEYS.JOURNEY_START,
      LOCAL_STORAGE_KEYS.SUBSCRIPTION_STATE,
      LOCAL_STORAGE_KEYS.DELETED_LOG_IDS,
      LOCAL_STORAGE_KEYS.USAGE_REFERENCE_TIMEZONE,
      LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT,
      MEAL_TEMPLATES_KEY,
      WORKOUT_TEMPLATES_KEY,
      RECENT_FOODS_KEY,
      "vaelor_onboarding_draft",
      "hasSeenTrialActivation",
      "hasSeenIntro",
      "hasCompletedOnboarding",
      "hasCreatedProfile",
      "vaelor_session_active",
    ];

    const userDynamicKeys = [
      "vaelor_sleep_checkin_dismissed_uidA_Fri Dec 25 2026",
      "vaelor_daily_usage_uidA_2026-12-25",
      "vaelor_daily_usage_guard_uidA",
      "vaelor_vaelor_id_uidA",
      "vaelor_cache_owner_uid",
      "vaelor_cache_owner_email",
    ];

    for (const k of [...userStaticKeys, ...userDynamicKeys]) {
      storage.seed(k, "value");
    }

    // Unrelated device-level keys that must remain intact
    storage.seed("vaelor_theme", "dark");
    storage.seed(LOCAL_STORAGE_KEYS.BARCODE_BETA_ACKNOWLEDGED, "true");
    storage.seed("vaelor_barcode_12345678", "{}");

    clearAllUserLocalState();

    for (const k of [...userStaticKeys, ...userDynamicKeys]) {
      expect(localStorage.getItem(k), `expected ${k} to be cleared`).toBeNull();
    }

    expect(localStorage.getItem("vaelor_theme")).toBe("dark");
    expect(localStorage.getItem(LOCAL_STORAGE_KEYS.BARCODE_BETA_ACKNOWLEDGED)).toBe("true");
    expect(localStorage.getItem("vaelor_barcode_12345678")).toBe("{}");
  });

  it("preserves caller-specified recovery/owner keys and optionally sets session inactive", () => {
    storage.seed(DELETE_IN_PROGRESS_KEY, "1");
    storage.seed(ERASE_IN_PROGRESS_KEY, "1");
    storage.seed("vaelor_cache_owner_uid", "uidA");
    storage.seed(LOCAL_STORAGE_KEYS.FOOD_LOGS, "[]");

    clearAllUserLocalState({
      preserveKeys: [DELETE_IN_PROGRESS_KEY, ERASE_IN_PROGRESS_KEY, "vaelor_cache_owner_uid"],
      setSessionInactive: true,
    });

    expect(localStorage.getItem(DELETE_IN_PROGRESS_KEY)).toBe("1");
    expect(localStorage.getItem(ERASE_IN_PROGRESS_KEY)).toBe("1");
    expect(localStorage.getItem("vaelor_cache_owner_uid")).toBe("uidA");
    expect(localStorage.getItem(LOCAL_STORAGE_KEYS.FOOD_LOGS)).toBeNull();
    expect(localStorage.getItem("vaelor_session_active")).toBe("false");
  });
});
