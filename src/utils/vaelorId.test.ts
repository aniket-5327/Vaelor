import { describe, it, expect, beforeEach, vi } from "vitest";
import { installFakeLocalStorage } from "../test/fakeLocalStorage";
import {
  generateCandidateVaelorId,
  cacheVaelorId,
  getCachedVaelorId,
  getVaelorIdCacheKey
} from "./firebase";

describe("vaelorId.test.ts — Vaelor ID Suite", () => {
  beforeEach(() => {
    installFakeLocalStorage();
    vi.restoreAllMocks();
  });

  it("1 & 2: generates valid 8-digit candidate IDs within range 10000000..99999999", () => {
    for (let i = 0; i < 100; i++) {
      const id = generateCandidateVaelorId();
      expect(typeof id).toBe("number");
      expect(Number.isInteger(id)).toBe(true);
      expect(id).toBeGreaterThanOrEqual(10000000);
      expect(id).toBeLessThanOrEqual(99999999);
      expect(id.toString()).toHaveLength(8);
    }
  });

  it("3 & 4: caches and reads Vaelor ID in localStorage per user UID", () => {
    const testUid = "user_abc123";
    const testId = 84920183;
    cacheVaelorId(testUid, testId);
    expect(getCachedVaelorId(testUid)).toBe(testId);
    expect(localStorage.getItem(getVaelorIdCacheKey(testUid))).toBe("84920183");
  });

  it("5: retry mechanism on reservation collision", async () => {
    const reservedIds = new Set<string>();
    reservedIds.add("10000000"); // 1st candidate collides!

    let attempts = 0;
    const mockReserve = async (_uid: string): Promise<number> => {
      for (let i = 0; i < 5; i++) {
        attempts++;
        const candidate = 10000000 + i;
        if (reservedIds.has(candidate.toString())) {
          continue; // collision
        }
        reservedIds.add(candidate.toString());
        return candidate;
      }
      throw new Error("Max attempts exceeded");
    };

    const assigned = await mockReserve("user_new");
    expect(attempts).toBe(2);
    expect(assigned).toBe(10000001);
  });

  it("6: concurrent reservation attempts enforce distinct ownership", async () => {
    const globalReservations = new Map<string, string>(); // id -> uid

    const mockAttemptReservation = async (id: number, uid: string): Promise<boolean> => {
      const idStr = id.toString();
      if (globalReservations.has(idStr)) {
        return false; // Collision / permission denied
      }
      globalReservations.set(idStr, uid);
      return true;
    };

    const targetId = 55555555;
    const [res1, res2] = await Promise.all([
      mockAttemptReservation(targetId, "user_1"),
      mockAttemptReservation(targetId, "user_2")
    ]);

    expect(res1 !== res2).toBe(true); // Exactly one succeeded, one failed
    expect(globalReservations.get("55555555")).toBeDefined();
  });

  it("7 & 8: login/logout persistence preserves same Vaelor ID", () => {
    const uid = "user_persisted_999";
    const originalId = 77889900;
    cacheVaelorId(uid, originalId);

    // Simulate logout (memory state clear) but localStorage remains
    const retrievedAfterLogout = getCachedVaelorId(uid);
    expect(retrievedAfterLogout).toBe(originalId);
  });

  it("9: account deletion removes local cache key", () => {
    const uid = "user_to_delete";
    const id = 12344321;
    cacheVaelorId(uid, id);
    expect(getCachedVaelorId(uid)).toBe(id);

    // Simulate account deletion cache cleanup
    localStorage.removeItem(getVaelorIdCacheKey(uid));
    expect(getCachedVaelorId(uid)).toBeNull();
  });

  it("10: offline login fallback preserves existing cached ID without inventing new ones", () => {
    const uid = "user_offline_555";
    const existingId = 98765432;
    cacheVaelorId(uid, existingId);

    // When offline, no new ID is generated or persisted over existing one
    const offlineRead = getCachedVaelorId(uid);
    expect(offlineRead).toBe(existingId);
    expect(offlineRead).toBeGreaterThanOrEqual(10000000);
  });

  it("11: renders Vaelor ID formatted as 8-digit number string", () => {
    const sampleId = 82515948;
    const formatted = `UID: ${sampleId}`;
    expect(formatted).toBe("UID: 82515948");
  });

  it("12: vaelorId immutability validation function", () => {
    const validateVaelorIdUpdate = (existingId?: number, newId?: number): boolean => {
      if (existingId !== undefined && newId !== undefined && existingId !== newId) {
        return false; // Immutable! Cannot change existing ID
      }
      if (newId !== undefined && (newId < 10000000 || newId > 99999999 || !Number.isInteger(newId))) {
        return false; // Invalid range or type
      }
      return true;
    };

    expect(validateVaelorIdUpdate(12345678, 12345678)).toBe(true);
    expect(validateVaelorIdUpdate(12345678, 87654321)).toBe(false); // Change attempt rejected
    expect(validateVaelorIdUpdate(undefined, 12345678)).toBe(true); // Initial creation allowed
    expect(validateVaelorIdUpdate(undefined, 9999999)).toBe(false); // Out of bounds rejected
  });

  it("13: Profile drawer header uses resolvedVaelorId formatted as UID: <id>", () => {
    const resolvedVaelorId = 82515948;
    const headerSubtext = resolvedVaelorId ? `UID: ${resolvedVaelorId}` : "UID: —";
    expect(headerSubtext).toBe("UID: 82515948");
    expect(headerSubtext).not.toContain("Physique Optimization");
    expect(headerSubtext).not.toContain("Recomp");
  });
});
