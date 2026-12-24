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
  const now = new Date().toISOString();
  if (!granted) {
    return {
      granted: false,
      version: HEALTH_DATA_CONSENT_VERSION,
      timestamp: now,
      revokedAt: now,
      type: HEALTH_DATA_CONSENT_TYPE,
    };
  }
  return {
    granted: true,
    version: HEALTH_DATA_CONSENT_VERSION,
    timestamp: now,
    type: HEALTH_DATA_CONSENT_TYPE,
  };
}

/**
 * Validate that a consent record is well-formed and granted.
 */
export function hasValidHealthConsent(record: unknown): record is HealthDataConsentRecord {
  return (
    typeof record === "object" &&
    record !== null &&
    (record as HealthDataConsentRecord).granted === true &&
    (record as HealthDataConsentRecord).version === HEALTH_DATA_CONSENT_VERSION &&
    typeof (record as HealthDataConsentRecord).timestamp === "string" &&
    (record as HealthDataConsentRecord).timestamp.length > 0 &&
    (record as HealthDataConsentRecord).type === HEALTH_DATA_CONSENT_TYPE
  );
}

export function hasValidConsentRecordFormat(record: unknown): record is HealthDataConsentRecord {
  return (
    typeof record === "object" &&
    record !== null &&
    typeof (record as HealthDataConsentRecord).granted === "boolean" &&
    (record as HealthDataConsentRecord).version === HEALTH_DATA_CONSENT_VERSION &&
    typeof (record as HealthDataConsentRecord).timestamp === "string" &&
    (record as HealthDataConsentRecord).timestamp.length > 0 &&
    (record as HealthDataConsentRecord).type === HEALTH_DATA_CONSENT_TYPE &&
    ((record as HealthDataConsentRecord).revokedAt === undefined ||
      (typeof (record as HealthDataConsentRecord).revokedAt === "string" &&
        (record as HealthDataConsentRecord).revokedAt!.length > 0))
  );
}

/**
 * Load stored health-data consent record from localStorage.
 */
export function loadHealthDataConsent(): HealthDataConsentRecord | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (hasValidConsentRecordFormat(parsed)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Persist health-data consent record to localStorage.
 */
export function saveHealthDataConsent(record: HealthDataConsentRecord): boolean {
  if (!hasValidConsentRecordFormat(record)) return false;
  return safeSetItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT, JSON.stringify(record));
}

/**
 * Clear local health-data consent record.
 */
export function clearHealthDataConsent(): void {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT);
    }
  } catch {
    // Non-fatal
  }
}

/**
 * Explicitly withdraw health-data consent by persisting a granted=false consent record.
 */
export function withdrawHealthDataConsent(): HealthDataConsentRecord {
  const record = createHealthDataConsentRecord(false);
  saveHealthDataConsent(record);
  return record;
}

/**
 * Authoritative check whether explicit health-data consent is currently active.
 * MUST return true ONLY when a valid health-data consent record exists with granted === true.
 * Returns false if consent record is missing, null, malformed, expired/invalid, or has granted === false.
 */
export function isHealthConsentActive(): boolean {
  const record = loadHealthDataConsent();
  return hasValidHealthConsent(record);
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
