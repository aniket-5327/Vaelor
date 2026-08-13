import { HealthDataConsentRecord } from "../types";
import { safeSetItem, LOCAL_STORAGE_KEYS } from "./storageSync";

export const HEALTH_DATA_CONSENT_VERSION = "1.0";
export const HEALTH_DATA_CONSENT_TYPE = "health_data_processing" as const;

export interface DisclosedHealthDataCategory {
  key: string;
  label: string;
  description: string;
}

/**
 * Exact enumeration of personal health, fitness, and recovery data categories
 * collected, stored, derived, and processed by Vaelor.
 */
export const HEALTH_DATA_CATEGORIES: readonly DisclosedHealthDataCategory[] = [
  {
    key: "bodyweight",
    label: "Bodyweight & Measurements",
    description: "Logged bodyweight entries, height, weight trends, and target weight calculations.",
  },
  {
    key: "bodyFat",
    label: "Body Composition & Body Fat %",
    description: "Body fat percentage estimates, Navy tape circumferences, and FFMI evaluation.",
  },
  {
    key: "nutrition",
    label: "Nutrition & Food Logs",
    description: "Daily food entries, meal items, barcode lookups, and calorie/macronutrient totals.",
  },
  {
    key: "targets",
    label: "Calorie & Macro Targets",
    description: "Calculated TDEE, calorie targets, protein, carbs, and fat distributions.",
  },
  {
    key: "sleep",
    label: "Sleep Duration & Quality",
    description: "Logged sleep duration, quality ratings, and multi-day sleep consistency trends.",
  },
  {
    key: "workout",
    label: "Workout & Training Data",
    description: "Logged exercise sessions, sets performed, recommended sets, and training templates.",
  },
  {
    key: "recovery",
    label: "Recovery Metrics & Indicators",
    description: "Calculated recovery score, weekly adherence reports, and physiological fatigue signals.",
  },
  {
    key: "derived",
    label: "Derived Analytics & Intelligence",
    description: "Deterministic physique intelligence calculations and goal timeframe projections.",
  },
] as const;

/**
 * Create an explicit, auditable health-data consent record.
 */
export function createHealthDataConsentRecord(granted = true): HealthDataConsentRecord {
  return {
    granted,
    version: HEALTH_DATA_CONSENT_VERSION,
    timestamp: new Date().toISOString(),
    type: HEALTH_DATA_CONSENT_TYPE,
  };
}

/**
 * Validate that a consent record is well-formed and granted.
 */
export function hasValidHealthConsent(record: HealthDataConsentRecord | null | undefined): boolean {
  if (!record || typeof record !== "object") return false;
  return (
    record.granted === true &&
    typeof record.version === "string" &&
    record.version.length > 0 &&
    typeof record.timestamp === "string" &&
    record.timestamp.length > 0 &&
    record.type === HEALTH_DATA_CONSENT_TYPE
  );
}

/**
 * Load stored health-data consent record from localStorage.
 */
export function loadHealthDataConsent(): HealthDataConsentRecord | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (hasValidHealthConsent(parsed)) {
      return parsed;
    }
    return null;
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

/**
 * Persist health-data consent record to localStorage.
 */
export function saveHealthDataConsent(record: HealthDataConsentRecord): boolean {
  if (!hasValidHealthConsent(record)) return false;
  return safeSetItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT, JSON.stringify(record));
}

/**
 * Clear local health-data consent record.
 */
export function clearHealthDataConsent(): void {
  try {
    localStorage.removeItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT);
  } catch {
    // Non-fatal
  }
}

/**
 * Explicitly withdraw health-data consent by clearing local consent state.
 */
export function withdrawHealthDataConsent(): void {
  clearHealthDataConsent();
}

/**
 * Verifies that Terms acceptance or Privacy Policy acknowledgement alone
 * does NOT imply health-data consent.
 */
export function verifyConsentIsolation(
  _termsAccepted: boolean,
  _privacyAcknowledged: boolean,
  healthConsent: HealthDataConsentRecord | null | undefined
): boolean {
  // Health consent is granted ONLY if the explicit healthConsent record is valid and granted.
  // Neither termsAccepted=true nor privacyAcknowledged=true automatically satisfies health consent.
  return hasValidHealthConsent(healthConsent);
}
