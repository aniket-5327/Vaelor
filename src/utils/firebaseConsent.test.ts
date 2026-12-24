import { beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeLocalStorage } from "../test/fakeLocalStorage";
import type { OnboardingAnalysis, OnboardingAnswers } from "../types";

const fsState = vi.hoisted(() => {
  const docs = new Map<string, Record<string, unknown>>();
  const setDocCalls: Array<{ path: string; data: Record<string, unknown>; options?: unknown }> = [];
  const deleteDocCalls: string[] = [];
  let deleteErrors: Record<string, { code: string; message: string }> = {};

  const makeSnap = (path: string) => ({
    exists: () => docs.has(path),
    data: () => docs.get(path),
    id: path.split("/").pop() ?? "",
    metadata: { fromCache: false },
  });

  return {
    docs,
    setDocCalls,
    deleteDocCalls,
    get deleteErrors() {
      return deleteErrors;
    },
    setDeleteErrors(next: Record<string, { code: string; message: string }>) {
      deleteErrors = next;
    },
    reset() {
      docs.clear();
      setDocCalls.length = 0;
      deleteDocCalls.length = 0;
      deleteErrors = {};
    },
    makeSnap,
  };
});

vi.mock("firebase/app", () => ({
  initializeApp: vi.fn(() => ({ name: "mock-app" })),
}));

vi.mock("firebase/auth", () => ({
  getAuth: vi.fn(() => ({ currentUser: { uid: "u1", email: "user@example.com", displayName: "Test User" } })),
  GoogleAuthProvider: class MockGoogleAuthProvider {},
  signInWithPopup: vi.fn(),
  signInWithCredential: vi.fn(),
  signOut: vi.fn(),
  deleteUser: vi.fn(),
  reauthenticateWithCredential: vi.fn(),
  reauthenticateWithPopup: vi.fn(),
  setPersistence: vi.fn(() => Promise.resolve()),
  inMemoryPersistence: {},
  browserLocalPersistence: {},
}));

vi.mock("firebase/firestore", () => ({
  getFirestore: vi.fn(() => ({})),
  doc: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join("/") })),
  collection: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join("/") })),
  query: vi.fn((col: { path: string }) => col),
  where: vi.fn(() => ({})),
  getDoc: vi.fn(async (ref: { path: string }) => fsState.makeSnap(ref.path)),
  getDocFromServer: vi.fn(async (ref: { path: string }) => fsState.makeSnap(ref.path)),
  getDocs: vi.fn(async () => ({ docs: [] })),
  setDoc: vi.fn(async (ref: { path: string }, data: Record<string, unknown>, options?: unknown) => {
    fsState.setDocCalls.push({ path: ref.path, data, options });
    const opts = options as { merge?: boolean } | undefined;
    if (opts?.merge && fsState.docs.has(ref.path)) {
      fsState.docs.set(ref.path, { ...fsState.docs.get(ref.path), ...data });
    } else {
      fsState.docs.set(ref.path, { ...data });
    }
  }),
  addDoc: vi.fn(async () => ({ id: "evt1" })),
  deleteDoc: vi.fn(async (ref: { path: string }) => {
    fsState.deleteDocCalls.push(ref.path);
    const err = fsState.deleteErrors[ref.path];
    if (err) throw err;
    fsState.docs.delete(ref.path);
  }),
  serverTimestamp: vi.fn(() => "SERVER_TS"),
  increment: vi.fn((n: number) => n),
}));

import {
  clearHealthDataConsent,
  createHealthDataConsentRecord,
  saveHealthDataConsent,
  withdrawHealthDataConsent,
} from "./consent";
import {
  deleteUserAccountData,
  saveUserHealthDataConsent,
  syncUserOnLogin,
  updateOnboardingProfile,
} from "./firebase";
import {
  MIN_USER_AGE,
  ONBOARDING_DRAFT_KEY,
  UNDER_18_MESSAGE,
  loadOnboardingDraft,
  validateEstimator,
} from "../components/OnboardingFlow";
import { MIN_PROFILE_AGE, UNDER_18_PROFILE_MESSAGE } from "../components/Profile/EditProfileMenu";

const SAMPLE_ANSWERS: OnboardingAnswers = {
  firstName: "Alex",
  goal: "Recomp",
  gender: "male",
  age: 26,
  height: 178,
  weight: 76,
  activityLevel: 4,
  bodyFatPercentage: 16,
  trainingExperience: "1–2 YEARS",
  biggestFrustrations: [],
  desiredPhysiqueStyle: "Athletic",
  weightUnit: "kg",
  heightUnit: "cm",
};

const SAMPLE_ANALYSIS: OnboardingAnalysis = {
  executiveSummary: "Summary",
  biologicalContext: "Context",
  scienceBasedRecommendations: ["Rec"],
  ffmiEvaluation: "FFMI",
  estimatedTimeframe: "12 weeks",
  weeklyFatLossOrTargetGain: "0.0 kg",
};

const MOCK_USER = {
  uid: "u1",
  email: "user@example.com",
  displayName: "Test User",
} as unknown as Parameters<typeof syncUserOnLogin>[0];

describe("Batch 1 compliance: 18+ age gate, consent persistence, and vaelorIds delete", () => {
  beforeEach(() => {
    installFakeLocalStorage();
    fsState.reset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  it("enforces minimum age 18 in OnboardingFlow draft loader, estimator validation, and EditProfileMenu", () => {
    expect(MIN_USER_AGE).toBe(18);
    expect(MIN_PROFILE_AGE).toBe(18);
    expect(UNDER_18_PROFILE_MESSAGE).toContain("18+");

    localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify({ version: 1, step: 4, age: 16 }));
    expect(loadOnboardingDraft().draft.age).toBe(28);

    localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify({ version: 1, step: 4, age: 17 }));
    expect(loadOnboardingDraft().draft.age).toBe(28);

    localStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify({ version: 1, step: 4, age: 18 }));
    expect(loadOnboardingDraft().draft.age).toBe(18);

    const estErrors17 = validateEstimator(
      { age: "17", height: "178", weight: "75", waist: "82", neck: "38", hip: "" },
      "male"
    );
    expect(estErrors17.age).toBe(UNDER_18_MESSAGE);

    const estErrors18 = validateEstimator(
      { age: "18", height: "178", weight: "75", waist: "82", neck: "38", hip: "" },
      "male"
    );
    expect(estErrors18.age).toBeUndefined();
  });

  it("does not write health/biometric fields to Firestore without active consent", async () => {
    clearHealthDataConsent();

    await updateOnboardingProfile("u1", SAMPLE_ANSWERS, SAMPLE_ANALYSIS);
    expect(fsState.setDocCalls).toHaveLength(0);

    const created = await syncUserOnLogin(MOCK_USER, SAMPLE_ANSWERS, SAMPLE_ANALYSIS);
    const userCreate = fsState.setDocCalls.find((c) => c.path === "users/u1");
    expect(userCreate).toBeDefined();
    expect(userCreate?.data.uid).toBe("u1");
    expect(userCreate?.data.profileCompleted).toBe(false);
    expect("onboardingAnswers" in (userCreate?.data ?? {})).toBe(false);
    expect("onboardingAnalysis" in (userCreate?.data ?? {})).toBe(false);
    expect(created.profileCompleted).toBe(false);
  });

  it("persists granted and revoked healthDataConsent to Firestore and syncs pending local consent", async () => {
    // Missing users/{uid} must not create a stub doc
    const granted = createHealthDataConsentRecord(true);
    await saveUserHealthDataConsent("u1", granted);
    expect(fsState.setDocCalls).toHaveLength(0);

    // Grant locally before first login -> syncUserOnLogin writes consent + profile atomically
    saveHealthDataConsent(granted);
    await syncUserOnLogin(MOCK_USER, SAMPLE_ANSWERS, SAMPLE_ANALYSIS);
    const userCreate = fsState.setDocCalls.find((c) => c.path === "users/u1");
    expect(userCreate?.data.healthDataConsent).toEqual(granted);
    expect(userCreate?.data.onboardingAnswers).toEqual(SAMPLE_ANSWERS);
    expect(userCreate?.data.profileCompleted).toBe(true);

    // Revoke -> persists granted: false + revokedAt to existing users/{uid}
    const revoked = withdrawHealthDataConsent();
    expect(revoked.granted).toBe(false);
    expect(typeof revoked.revokedAt).toBe("string");
    await saveUserHealthDataConsent("u1", revoked);
    expect(fsState.docs.get("users/u1")?.healthDataConsent).toEqual(revoked);

    // Once revoked, updateOnboardingProfile stops writing health fields
    fsState.setDocCalls.length = 0;
    await updateOnboardingProfile("u1", SAMPLE_ANSWERS, SAMPLE_ANALYSIS);
    expect(fsState.setDocCalls).toHaveLength(0);

    // Pending newer local consent syncs on login for an existing account
    fsState.docs.set("users/u1", {
      uid: "u1",
      name: "Test User",
      email: "user@example.com",
      createdAt: "2026-01-01T00:00:00.000Z",
      profileCompleted: false,
      healthDataConsent: {
        granted: false,
        version: "1.0",
        timestamp: "2026-01-01T00:00:00.000Z",
        revokedAt: "2026-01-01T00:00:00.000Z",
        type: "health_data_processing",
      },
      vaelorId: 12345678,
    });
    const regranted = {
      ...createHealthDataConsentRecord(true),
      timestamp: "2026-12-24T15:00:00.000Z",
    };
    saveHealthDataConsent(regranted);
    await syncUserOnLogin(MOCK_USER, null, null);
    expect(fsState.docs.get("users/u1")?.healthDataConsent).toEqual(regranted);
  });

  it("treats missing vaelorIds doc as deleted but rethrows real delete errors before deleting users/{uid}", async () => {
    fsState.docs.set("users/u1", { uid: "u1", vaelorId: 23456789 });
    fsState.setDeleteErrors({
      "vaelorIds/23456789": { code: "not-found", message: "No document to update" },
    });

    await expect(deleteUserAccountData("u1")).resolves.toBeUndefined();
    expect(fsState.deleteDocCalls).toContain("vaelorIds/23456789");
    expect(fsState.deleteDocCalls).toContain("users/u1");

    fsState.reset();
    fsState.docs.set("users/u1", { uid: "u1", vaelorId: 34567890 });
    fsState.setDeleteErrors({
      "vaelorIds/34567890": { code: "permission-denied", message: "Denied" },
    });

    await expect(deleteUserAccountData("u1")).rejects.toMatchObject({ code: "permission-denied" });
    expect(fsState.deleteDocCalls).not.toContain("users/u1");
    expect(fsState.docs.has("users/u1")).toBe(true);
  });

  it("completes account-deletion retry cleanly when vaelorIds/{id} was already removed in a prior partial attempt", async () => {
    // Simulate step 6 having already deleted vaelorIds/45678901 while step 7 failed
    fsState.docs.set("users/u1", { uid: "u1", vaelorId: 45678901 });
    fsState.setDeleteErrors({
      "users/u1": { code: "unavailable", message: "Transient network drop" },
    });
    await expect(deleteUserAccountData("u1")).rejects.toMatchObject({ code: "unavailable" });
    expect(fsState.docs.has("users/u1")).toBe(true);

    // Retry: vaelorIds/45678901 is absent (not-found / idempotent rule allow), users/u1 succeeds
    fsState.setDeleteErrors({
      "vaelorIds/45678901": { code: "not-found", message: "Already deleted" },
    });
    fsState.deleteDocCalls.length = 0;
    await expect(deleteUserAccountData("u1")).resolves.toBeUndefined();
    expect(fsState.deleteDocCalls).toContain("vaelorIds/45678901");
    expect(fsState.deleteDocCalls).toContain("users/u1");
    expect(fsState.docs.has("users/u1")).toBe(false);
  });
});
