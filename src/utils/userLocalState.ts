import { clearHealthDataConsent } from "./consent";
import { RECENT_FOODS_KEY } from "./recentFoods";
import { LOCAL_STORAGE_KEYS, safeSetItem, VAELOR_ID_KEY_PREFIX } from "./storageSync";
import { MEAL_TEMPLATES_KEY } from "./templates";
import { WORKOUT_TEMPLATES_KEY } from "./workoutTemplates";

export const ERASE_IN_PROGRESS_KEY = "vaelor_erase_in_progress";
export const DELETE_IN_PROGRESS_KEY = "vaelor_delete_in_progress";

/**
 * Literal key matching ONBOARDING_DRAFT_KEY in OnboardingFlow.tsx.
 * Kept as a literal so App.tsx does not statically pull in the lazy OnboardingFlow chunk.
 */
const ONBOARDING_DRAFT_KEY = "vaelor_onboarding_draft";

const USER_SCOPED_STATIC_KEYS: readonly string[] = [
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
  ONBOARDING_DRAFT_KEY,
  "hasSeenTrialActivation",
  "hasSeenIntro",
  "hasCompletedOnboarding",
  "hasCreatedProfile",
  "vaelor_session_active",
  "vaelor_last_active_date",
  "vaelor_last_reset_date",
];

const USER_SCOPED_DYNAMIC_PREFIXES: readonly string[] = [
  "vaelor_sleep_checkin_dismissed_",
  "vaelor_daily_usage_",
  "vaelor_daily_usage_guard_",
  VAELOR_ID_KEY_PREFIX,
  "vaelor_cache_owner_",
];

export interface ClearAllUserLocalStateOptions {
  /** Keys to skip removing (e.g., in-progress erase/delete marker or active owner during content erase). */
  preserveKeys?: readonly string[];
  /** When true, stamps `vaelor_session_active = "false"` after wiping. */
  setSessionInactive?: boolean;
}

/**
 * Wipes every user-scoped static key and dynamic prefix from localStorage so
 * account switching, logout, reset, erase, and account deletion cannot leak
 * residual state across accounts on a shared device.
 */
export function clearAllUserLocalState(options: ClearAllUserLocalStateOptions = {}): void {
  const preserve = new Set(options.preserveKeys ?? []);

  if (!preserve.has(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT)) {
    clearHealthDataConsent();
  }

  try {
    if (typeof localStorage === "undefined") return;

    for (const key of USER_SCOPED_STATIC_KEYS) {
      if (preserve.has(key)) continue;
      localStorage.removeItem(key);
    }

    const dynamicKeysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || preserve.has(key)) continue;
      if (USER_SCOPED_DYNAMIC_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        dynamicKeysToRemove.push(key);
      }
    }
    for (const key of dynamicKeysToRemove) {
      localStorage.removeItem(key);
    }

    if (options.setSessionInactive && !preserve.has("vaelor_session_active")) {
      safeSetItem("vaelor_session_active", "false");
    }
  } catch (e) {
    console.warn("[Vaelor Storage] Failed to clear one or more user localStorage keys:", e);
  }
}
