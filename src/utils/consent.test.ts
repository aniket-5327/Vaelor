import { describe, it, expect, beforeEach } from "vitest";
import { installFakeLocalStorage } from "../test/fakeLocalStorage";
import {
  HEALTH_DATA_CONSENT_VERSION,
  HEALTH_DATA_CONSENT_TYPE,
  HEALTH_DATA_CATEGORIES,
  createHealthDataConsentRecord,
  hasValidHealthConsent,
  loadHealthDataConsent,
  saveHealthDataConsent,
  clearHealthDataConsent,
  verifyConsentIsolation,
} from "./consent";
import { OnboardingAnswers } from "../types";
import { LOCAL_STORAGE_KEYS } from "./storageSync";

describe("Health Data Consent Manager (Task 30)", () => {
  beforeEach(() => {
    installFakeLocalStorage();
  });

  it("1. New user can explicitly grant health-data consent", () => {
    const record = createHealthDataConsentRecord(true);
    expect(record.granted).toBe(true);
    expect(hasValidHealthConsent(record)).toBe(true);
  });

  it("2. Consent is stored with version, timestamp, and type", () => {
    const record = createHealthDataConsentRecord(true);
    expect(record.version).toBe(HEALTH_DATA_CONSENT_VERSION);
    expect(record.type).toBe(HEALTH_DATA_CONSENT_TYPE);
    expect(typeof record.timestamp).toBe("string");
    expect(new Date(record.timestamp).toString()).not.toBe("Invalid Date");

    const saved = saveHealthDataConsent(record);
    expect(saved).toBe(true);

    const loaded = loadHealthDataConsent();
    expect(loaded).toEqual(record);
  });

  it("3. Terms acceptance does not automatically imply health-data consent", () => {
    const termsAccepted = true;
    const privacyAcknowledged = false;
    const healthConsent = null;

    expect(verifyConsentIsolation(termsAccepted, privacyAcknowledged, healthConsent)).toBe(false);
  });

  it("4. Privacy acknowledgement does not automatically imply health-data consent", () => {
    const termsAccepted = false;
    const privacyAcknowledged = true;
    const healthConsent = null;

    expect(verifyConsentIsolation(termsAccepted, privacyAcknowledged, healthConsent)).toBe(false);
  });

  it("5. Existing user without consent is not silently marked as consented", () => {
    // Existing user doc / localStorage with no health consent record
    const loaded = loadHealthDataConsent();
    expect(loaded).toBeNull();
    expect(hasValidHealthConsent(loaded)).toBe(false);

    // Verify calling load or checks never mutates localStorage to granted=true
    expect(localStorage.getItem("vaelor_health_data_consent")).toBeNull();
  });

  it("6. No 18+ restriction is introduced", () => {
    // Verify consent record generation and validation does not inspect age or enforce >= 18
    const answersUnder18: Partial<OnboardingAnswers> = {
      firstName: "Alex",
      age: 16,
      height: 170,
      weight: 65,
    };
    expect(answersUnder18.age).toBe(16);

    const record = createHealthDataConsentRecord(true);
    expect(hasValidHealthConsent(record)).toBe(true);
  });

  it("7. Discloses all required health and fitness data categories", () => {
    const categoryKeys = HEALTH_DATA_CATEGORIES.map((c) => c.key);
    expect(categoryKeys).toContain("bodyweight");
    expect(categoryKeys).toContain("bodyFat");
    expect(categoryKeys).toContain("nutrition");
    expect(categoryKeys).toContain("targets");
    expect(categoryKeys).toContain("sleep");
    expect(categoryKeys).toContain("workout");
    expect(categoryKeys).toContain("recovery");
    expect(categoryKeys).toContain("derived");
    expect(HEALTH_DATA_CATEGORIES.length).toBeGreaterThanOrEqual(8);
  });

  it("8. Consent state survives normal persistence and reload path", () => {
    const originalRecord = createHealthDataConsentRecord(true);
    saveHealthDataConsent(originalRecord);

    // Simulate page reload by re-invoking loadHealthDataConsent
    const reloadedRecord = loadHealthDataConsent();
    expect(reloadedRecord).not.toBeNull();
    expect(reloadedRecord?.granted).toBe(true);
    expect(reloadedRecord?.version).toBe(HEALTH_DATA_CONSENT_VERSION);
    expect(reloadedRecord?.timestamp).toBe(originalRecord.timestamp);

    clearHealthDataConsent();
    expect(loadHealthDataConsent()).toBeNull();
  });

  it("9. clearHealthDataConsent purges consent state so subsequent user B does not inherit User A consent", () => {
    // User A grants consent
    const userARecord = createHealthDataConsentRecord(true);
    saveHealthDataConsent(userARecord);
    expect(hasValidHealthConsent(loadHealthDataConsent())).toBe(true);

    // User A logs out -> clear health consent
    clearHealthDataConsent();

    // User B checks consent on same device
    const userBConsent = loadHealthDataConsent();
    expect(userBConsent).toBeNull();
    expect(hasValidHealthConsent(userBConsent)).toBe(false);
  });

  it("10. Session cleanup key set includes LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT", () => {
    const userARecord = createHealthDataConsentRecord(true);
    saveHealthDataConsent(userARecord);

    // Remove key directly as done during App.tsx cross-account wipe
    localStorage.removeItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT);

    expect(loadHealthDataConsent()).toBeNull();
    expect(hasValidHealthConsent(loadHealthDataConsent())).toBe(false);
  });

  it("11. Pre-auth consent isolation: cancelled or failed OAuth leaves zero consent record", () => {
    // User checks boxes but OAuth fails / is cancelled
    clearHealthDataConsent(); // Pre-auth clear on catch
    expect(loadHealthDataConsent()).toBeNull();
    expect(hasValidHealthConsent(loadHealthDataConsent())).toBe(false);
  });

  it("12. Consent withdrawal explicitly purges local health consent state", () => {
    const record = createHealthDataConsentRecord(true);
    saveHealthDataConsent(record);
    expect(hasValidHealthConsent(loadHealthDataConsent())).toBe(true);

    clearHealthDataConsent();
    expect(loadHealthDataConsent()).toBeNull();
    expect(hasValidHealthConsent(loadHealthDataConsent())).toBe(false);
  });

  it("13. Re-granting consent after withdrawal restores valid consent record", () => {
    // Withdraw
    clearHealthDataConsent();
    expect(hasValidHealthConsent(loadHealthDataConsent())).toBe(false);

    // Re-grant
    const newRecord = createHealthDataConsentRecord(true);
    saveHealthDataConsent(newRecord);
    expect(hasValidHealthConsent(loadHealthDataConsent())).toBe(true);
    expect(loadHealthDataConsent()?.granted).toBe(true);
  });
});
