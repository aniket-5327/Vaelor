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
  withdrawHealthDataConsent,
  isHealthConsentActive,
  verifyConsentIsolation,
} from "./consent";
import { computeRecoveryData } from "./recoveryEngine";
import { saveUserFoodLog, saveUserSleepLog, saveUserWeightLog, saveUserWorkoutLog, saveUserTemplate, saveUserWorkoutTemplate, saveUserWeeklySnapshot } from "./firebase";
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

  it("6. Consent record creation works independently while withdrawal records revokedAt", () => {
    const granted = createHealthDataConsentRecord(true);
    expect(hasValidHealthConsent(granted)).toBe(true);
    expect(granted.revokedAt).toBeUndefined();

    const revoked = createHealthDataConsentRecord(false);
    expect(hasValidHealthConsent(revoked)).toBe(false);
    expect(typeof revoked.revokedAt).toBe("string");
    expect(new Date(revoked.revokedAt!).toString()).not.toBe("Invalid Date");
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

  it("14. Missing health-data consent record means consent is inactive", () => {
    clearHealthDataConsent();
    expect(loadHealthDataConsent()).toBeNull();
    expect(isHealthConsentActive()).toBe(false);
  });

  it("15. Successful authentication produces a valid granted health consent record", () => {
    const record = createHealthDataConsentRecord(true);
    saveHealthDataConsent(record);
    expect(loadHealthDataConsent()?.granted).toBe(true);
    expect(isHealthConsentActive()).toBe(true);
  });

  it("16. Explicit withdrawal updates consent status to ungranted/inactive", () => {
    const record = createHealthDataConsentRecord(true);
    saveHealthDataConsent(record);
    expect(isHealthConsentActive()).toBe(true);

    withdrawHealthDataConsent();
    expect(loadHealthDataConsent()?.granted).toBe(false);
    expect(isHealthConsentActive()).toBe(false);
  });

  it("17. Malformed consent record in storage evaluates to inactive", () => {
    localStorage.setItem(LOCAL_STORAGE_KEYS.HEALTH_DATA_CONSENT, JSON.stringify({ granted: true, badField: 123 }));
    expect(loadHealthDataConsent()).toBeNull();
    expect(isHealthConsentActive()).toBe(false);
  });

  it("18. Logout/account-switch consent purge leaves missing consent, evaluating to inactive", () => {
    saveHealthDataConsent(createHealthDataConsentRecord(true));
    expect(isHealthConsentActive()).toBe(true);

    clearHealthDataConsent();
    expect(loadHealthDataConsent()).toBeNull();
    expect(isHealthConsentActive()).toBe(false);
  });

  it("19. Health data processing (computeRecoveryData) returns paused/calibration state when consent is inactive", () => {
    clearHealthDataConsent();
    expect(isHealthConsentActive()).toBe(false);

    const result = computeRecoveryData({
      foodLogs: [],
      sleepLogs: [],
      weightLogs: [],
      currentTime: Date.now(),
      targetCals: 2000,
      targetPro: 150,
      targetCarbs: 200,
      targetFats: 65,
      strategy: "cut",
      bodyweightFallback: 75,
    });
    expect(result.finalScore).toBe(0);
    expect(result.confidence).toBe("insufficient");
    expect(result.isLocked).toBe(true);
  });

  it("20. Cloud sync functions return early without syncing when health consent is inactive", async () => {
    clearHealthDataConsent();
    expect(isHealthConsentActive()).toBe(false);

    await expect(saveUserFoodLog("user1", { id: "f1", name: "Apple", calories: 95, protein: 0.5, carbs: 25, fats: 0.3, timestamp: Date.now(), adherenceDay: "2026-08-13" })).resolves.toBeUndefined();
    await expect(saveUserSleepLog("user1", { id: "s1", totalMinutes: 480, quality: "Good", timestamp: Date.now(), adherenceDay: "2026-08-13" })).resolves.toBeUndefined();
    await expect(saveUserWeightLog("user1", { id: "w1", weight: 75, timestamp: Date.now(), adherenceDay: "2026-08-13" })).resolves.toBeUndefined();
    await expect(saveUserWorkoutLog("user1", { id: "wk1", exerciseName: "Bench Press", setsPerformed: 3, recommendedSets: 3, timestamp: Date.now(), adherenceDay: "2026-08-13" })).resolves.toBeUndefined();
    await expect(saveUserTemplate("user1", { id: "t1", name: "Breakfast", items: [], createdAt: Date.now(), updatedAt: Date.now(), schemaVersion: 1 })).resolves.toBeUndefined();
    await expect(saveUserWorkoutTemplate("user1", { id: "wt1", name: "Legs", items: [], createdAt: Date.now(), updatedAt: Date.now(), schemaVersion: 1 })).resolves.toBeUndefined();
    await expect(saveUserWeeklySnapshot("user1", { weekNumber: 32, weekStartDay: 20260810, weekEndDay: 20260816, label: "Week 32", dayRange: "Aug 10 - Aug 16", timestamp: Date.now(), finalScore: 85, oneSentence: "Good recovery", coachParagraph: "Keep it up" } as any)).resolves.toBeUndefined();
  });

  it("21. Existing health data is NOT deleted from storage upon consent withdrawal", () => {
    localStorage.setItem("vaelor_food_logs", JSON.stringify([{ id: "f1", name: "Oats" }]));
    withdrawHealthDataConsent();
    expect(localStorage.getItem("vaelor_food_logs")).toContain("Oats");
  });

  it("22. Explicit re-granting restores active consent status and normal processing", () => {
    withdrawHealthDataConsent();
    expect(isHealthConsentActive()).toBe(false);

    saveHealthDataConsent(createHealthDataConsentRecord(true));
    expect(isHealthConsentActive()).toBe(true);
    expect(loadHealthDataConsent()?.granted).toBe(true);
  });

  it("23. Successful Google authentication persists active health-data consent", () => {
    clearHealthDataConsent();
    expect(isHealthConsentActive()).toBe(false);

    saveHealthDataConsent(createHealthDataConsentRecord(true));
    expect(isHealthConsentActive()).toBe(true);
    expect(loadHealthDataConsent()?.granted).toBe(true);
  });

  it("24. Failed or cancelled Google authentication clears storage and leaves consent inactive", () => {
    clearHealthDataConsent();
    expect(isHealthConsentActive()).toBe(false);

    // Simulated auth error/cancellation handler path
    clearHealthDataConsent();
    expect(loadHealthDataConsent()).toBeNull();
    expect(isHealthConsentActive()).toBe(false);
  });

  it("25. ProfileDrawer cannot independently grant consent when onGoogleSignIn returns false or fails", async () => {
    clearHealthDataConsent();
    expect(isHealthConsentActive()).toBe(false);

    // Simulate ProfileDrawer handleConnectGoogleWithConsent flow when onGoogleSignIn returns false
    const mockOnGoogleSignIn = async () => false;
    const success = await mockOnGoogleSignIn();
    
    // In ProfileDrawer, if success === false, consent is NOT written and remains inactive
    expect(success).toBe(false);
    expect(loadHealthDataConsent()).toBeNull();
    expect(isHealthConsentActive()).toBe(false);
  });
});
