/**
 * Daily free-tier counters.
 *
 * Two things are worth pinning here, and only one of them is the cap itself.
 *
 * THE CAP. Guests and offline sessions are metered purely from localStorage,
 * so these tests are the only place that enforcement is checked at all.
 *
 * WHICH COUNTER DECIDED (the `enforcement` field, added in 75da174). When the
 * Firestore transaction throws, the code deliberately falls back to the local
 * counter — a network blip should not block a paying user. But the two results
 * used to be byte-identical, so a gate could silently stop being authoritative
 * with nothing anywhere recording it. `enforcement: "local"` is the record.
 * It is easy to drop that field in a refactor and impossible to notice by
 * reading the UI, which is exactly why it is asserted.
 *
 * Firestore is mocked, not stubbed out: the cloud path runs its real
 * read-modify-write logic against a fake transaction.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLocalStorage, installFakeLocalStorage } from "../test/fakeLocalStorage";
import { DailyUsage } from "../types";

// vi.hoisted, because vi.mock's factory is lifted above the imports and would
// otherwise reference this before it exists.
const fb = vi.hoisted(() => ({
  db: {},
  auth: { currentUser: null as { uid: string } | null },
  CLOUD_SYNC_ENABLED: true,
  ensureFirestoreReady: vi.fn(),
}));

vi.mock("./firebase", () => fb);

import { FREE_TIER_DAILY_LIMITS } from "./subscription";
import {
  getCachedUsage,
  getLocalDateKey,
  isLimitReached,
  remainingToday,
  tryConsumeUsage,
} from "./usageLimits";

let storage: FakeLocalStorage;

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 7, 5, 12, 0, 0); // 2026-08-05T12:00Z — midday everywhere

const cacheKeyFor = (uid: string, dateKey: string) => `vaelor_daily_usage_${uid}_${dateKey}`;
const guardKeyFor = (uid: string) => `vaelor_daily_usage_guard_${uid}`;

const usage = (date: string, foodLogCount = 0, barcodeScanCount = 0): DailyUsage => ({
  date,
  foodLogCount,
  barcodeScanCount,
});

beforeEach(() => {
  storage = installFakeLocalStorage();
  fb.auth.currentUser = null;
  fb.ensureFirestoreReady.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("getLocalDateKey", () => {
  it("computes the date inside the given timezone, not the device's", () => {
    // 20:30 UTC is already the next calendar day in Kolkata (+05:30).
    const evening = Date.UTC(2026, 7, 4, 20, 30, 0);
    expect(getLocalDateKey(evening, "Asia/Kolkata")).toBe("2026-08-05");
    expect(getLocalDateKey(evening, "UTC")).toBe("2026-08-04");
  });

  it("always produces YYYY-MM-DD, zero-padded", () => {
    expect(getLocalDateKey(Date.UTC(2026, 0, 9, 12), "UTC")).toBe("2026-01-09");
  });

  it("falls back to device-local time for an invalid zone instead of throwing", () => {
    expect(getLocalDateKey(NOW, "Not/AZone")).toBe(getLocalDateKey(NOW));
  });
});

describe("the clock guard", () => {
  // Rolling the device clock backwards lands the user on an earlier, empty
  // bucket and hands them a fresh cap. The client-side half of the defence
  // refuses to reopen a bucket earlier than the highest one already seen.

  it("refuses to reopen an earlier day, and keeps using the later one", () => {
    const uid = "u1";
    const tomorrow = getLocalDateKey(NOW + DAY_MS);
    storage.seed(guardKeyFor(uid), tomorrow);
    storage.seed(cacheKeyFor(uid, tomorrow), usage(tomorrow, 7));

    expect(getCachedUsage(uid, NOW).foodLogCount).toBe(7);
  });

  it("gives up the pin when the stored key is implausibly far ahead", () => {
    // Otherwise a device whose clock was briefly set years ahead would freeze
    // the user at 10/10 forever — worse than the bypass being defended against.
    const uid = "u1";
    const wayAhead = getLocalDateKey(NOW + 10 * DAY_MS);
    storage.seed(guardKeyFor(uid), wayAhead);
    storage.seed(cacheKeyFor(uid, wayAhead), usage(wayAhead, 7));

    const today = getLocalDateKey(NOW);
    expect(getCachedUsage(uid, NOW)).toEqual(usage(today));
  });

  it("ignores a cached document whose date does not match the key it was read for", () => {
    const uid = "u1";
    const today = getLocalDateKey(NOW);
    storage.seed(cacheKeyFor(uid, today), usage("1999-01-01", 9));

    expect(getCachedUsage(uid, NOW).foodLogCount).toBe(0);
  });

  it("treats unreadable storage as no usage rather than crashing a gate", () => {
    storage.failure = "read";
    expect(getCachedUsage("u1", NOW).foodLogCount).toBe(0);
  });
});

describe("isLimitReached / remainingToday (temporary all-access override)", () => {
  it("never reaches limit during temporary all-access override and reports Infinity remaining", () => {
    const u = usage("2026-08-05", FREE_TIER_DAILY_LIMITS.foodLog + 5);
    expect(isLimitReached(u, "foodLog")).toBe(false);
    expect(remainingToday(u, "foodLog")).toBe(Infinity);
  });

  it("meters the two features independently without blocking either", () => {
    const u = usage("2026-08-05", FREE_TIER_DAILY_LIMITS.foodLog, 0);
    expect(isLimitReached(u, "foodLog")).toBe(false);
    expect(isLimitReached(u, "barcodeScan")).toBe(false);
  });
});

describe("guest / offline consumption (temporary all-access override)", () => {
  it("allows consumption beyond cap during temporary all-access override", async () => {
    for (let i = 0; i < FREE_TIER_DAILY_LIMITS.foodLog + 2; i++) {
      const decision = await tryConsumeUsage("foodLog", NOW);
      expect(decision.allowed).toBe(true);
      expect(decision.usage.foodLogCount).toBe(i + 1);
    }
  });

  it("reports enforcement as local when operating locally", async () => {
    const decision = await tryConsumeUsage("foodLog", NOW);
    expect(decision.enforcement).toBe("local");
  });

  it("increments usage count even past free-tier threshold", async () => {
    const today = getLocalDateKey(NOW);
    storage.seed(cacheKeyFor("guest", today), usage(today, FREE_TIER_DAILY_LIMITS.foodLog));

    const decision = await tryConsumeUsage("foodLog", NOW);
    expect(decision.allowed).toBe(true);
    expect(decision.usage.foodLogCount).toBe(FREE_TIER_DAILY_LIMITS.foodLog + 1);
  });
});

describe("signed-in cloud consumption (temporary all-access override)", () => {
  function mockFirestore(existingUsage: DailyUsage | null) {
    const set = vi.fn();
    const tx = {
      get: vi.fn(async () => ({
        exists: () => existingUsage !== null,
        data: () => existingUsage,
      })),
      set,
    };
    fb.ensureFirestoreReady.mockResolvedValue({
      db: {},
      doc: vi.fn(),
      runTransaction: vi.fn(async (_db: unknown, cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
    });
    return { set };
  }

  it("increments through the transaction and reports enforcement as cloud", async () => {
    fb.auth.currentUser = { uid: "u1" };
    const { set } = mockFirestore(null);

    const decision = await tryConsumeUsage("foodLog", NOW);

    expect(decision.allowed).toBe(true);
    expect(decision.usage.foodLogCount).toBe(1);
    expect(decision.enforcement).toBe("cloud");
    expect(set).toHaveBeenCalledTimes(1);
  });

  it("continues allowing consumption at cap during temporary all-access override", async () => {
    fb.auth.currentUser = { uid: "u1" };
    const today = getLocalDateKey(NOW);
    const { set } = mockFirestore(usage(today, FREE_TIER_DAILY_LIMITS.foodLog));

    const decision = await tryConsumeUsage("foodLog", NOW);

    expect(decision.allowed).toBe(true);
    expect(decision.enforcement).toBe("cloud");
    expect(set).toHaveBeenCalledTimes(1);
  });

  it("mirrors the cloud count into the local cache for instant UI reads", async () => {
    fb.auth.currentUser = { uid: "u1" };
    const today = getLocalDateKey(NOW);
    mockFirestore(usage(today, 4));

    await tryConsumeUsage("foodLog", NOW);

    expect(getCachedUsage("u1", NOW).foodLogCount).toBe(5);
  });

  it("falls back to the local counter when Firestore is unreachable — and allows consumption", async () => {
    fb.auth.currentUser = { uid: "u1" };
    fb.ensureFirestoreReady.mockRejectedValue(new Error("offline"));

    const decision = await tryConsumeUsage("foodLog", NOW);

    expect(decision.allowed).toBe(true);
    expect(decision.enforcement).toBe("local");
  });
});

describe("firestore.rules dailyUsage monotonic hardening", () => {
  it("enforces exact schema, 0..1 create with at least one 1, monotonic +0/+1 update, and preserves owner delete", () => {
    const rules = readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8");
    const blockMatch = rules.match(/match \/dailyUsage\/\{date\}\s*\{([\s\S]*?)\n {6}\}/);
    expect(blockMatch, "dailyUsage rule block must exist in firestore.rules").not.toBeNull();
    const block = blockMatch![1];

    expect(block).toContain("allow read, delete: if isOwner(userId);");
    expect(block).toContain("allow create: if isOwner(userId)");
    expect(block).toContain("allow update: if isOwner(userId)");
    expect(block).toContain("hasAll(['date', 'foodLogCount', 'barcodeScanCount'])");
    expect(block).toContain("hasOnly(['date', 'foodLogCount', 'barcodeScanCount'])");
    expect(block).toContain("request.resource.data.foodLogCount <= 1");
    expect(block).toContain("request.resource.data.barcodeScanCount <= 1");
    expect(block).toContain("(request.resource.data.foodLogCount == 1 || request.resource.data.barcodeScanCount == 1)");
    expect(block).toContain("request.resource.data.foodLogCount >= (('foodLogCount' in resource.data) ? resource.data.foodLogCount : 0)");
    expect(block).toContain("request.resource.data.foodLogCount <= (('foodLogCount' in resource.data) ? resource.data.foodLogCount : 0) + 1");
    expect(block).toContain("request.resource.data.barcodeScanCount >= (('barcodeScanCount' in resource.data) ? resource.data.barcodeScanCount : 0)");
    expect(block).toContain("request.resource.data.barcodeScanCount <= (('barcodeScanCount' in resource.data) ? resource.data.barcodeScanCount : 0) + 1");
  });
});
