import { describe, it, expect, vi } from "vitest";
import {
  isValidVaelorId,
  planUserReconciliation,
  reconcileUserBatch,
  UserDocData,
  ReservationDocData
} from "./vaelorIdMigration";

describe("vaelorIdMigration — Reconciliation Engine Unit Tests", () => {
  it("isValidVaelorId validates exact 8-digit range [10000000, 99999999]", () => {
    expect(isValidVaelorId(10000000)).toBe(true);
    expect(isValidVaelorId(99999999)).toBe(true);
    expect(isValidVaelorId(82515948)).toBe(true);
    expect(isValidVaelorId(9999999)).toBe(false);
    expect(isValidVaelorId(100000000)).toBe(false);
    expect(isValidVaelorId("82515948")).toBe(false);
    expect(isValidVaelorId(null)).toBe(false);
    expect(isValidVaelorId(undefined)).toBe(false);
  });

  it("CASE A: user with valid vaelorId and matching reservation -> SKIP_VALID", () => {
    const user: UserDocData = { uid: "user_a", vaelorId: 82515948 };
    const resByUid = new Map([["user_a", "82515948"]]);
    const resById = new Map([["82515948", "user_a"]]);

    const plan = planUserReconciliation(user, resByUid, resById);
    expect(plan.action).toBe("SKIP_VALID");
    expect(plan.vaelorId).toBe(82515948);
  });

  it("CASE B: user missing vaelorId but matching reservation exists -> REPAIR_FROM_RESERVATION", () => {
    const user: UserDocData = { uid: "user_b", firstName: "Alice", email: "alice@example.com" };
    const resByUid = new Map([["user_b", "55443322"]]);
    const resById = new Map([["55443322", "user_b"]]);

    const plan = planUserReconciliation(user, resByUid, resById);
    expect(plan.action).toBe("REPAIR_FROM_RESERVATION");
    expect(plan.vaelorId).toBe(55443322);
  });

  it("CASE B2: user has vaelorId but missing reservation -> REPAIR_MISSING_RESERVATION", () => {
    const user: UserDocData = { uid: "user_missing_res", vaelorId: 87291206 };
    const resByUid = new Map<string, string>();
    const resById = new Map<string, string>();

    const plan = planUserReconciliation(user, resByUid, resById);
    expect(plan.action).toBe("REPAIR_MISSING_RESERVATION");
    expect(plan.vaelorId).toBe(87291206);
  });

  it("CASE C: user missing vaelorId and no reservation -> ASSIGN_NEW", () => {
    const user: UserDocData = { uid: "user_c", firstName: "Bob" };
    const resByUid = new Map<string, string>();
    const resById = new Map<string, string>();

    const plan = planUserReconciliation(user, resByUid, resById);
    expect(plan.action).toBe("ASSIGN_NEW");
  });

  it("CASE D: user has vaelorId but reservation belongs to another UID -> ANOMALY", () => {
    const user: UserDocData = { uid: "user_d", vaelorId: 88888888 };
    const resByUid = new Map([["user_e", "88888888"]]);
    const resById = new Map([["88888888", "user_e"]]); // Reserved by user_e, not user_d!

    const plan = planUserReconciliation(user, resByUid, resById);
    expect(plan.action).toBe("ANOMALY");
    expect(plan.anomaly?.type).toBe("RESERVATION_UID_MISMATCH");
    expect(plan.anomaly?.reservationUid).toBe("user_e");
  });

  it("1. Case C awaits the asynchronous atomic callback", async () => {
    const users: UserDocData[] = [{ uid: "u_async_c" }];
    const reservations: ReservationDocData[] = [];

    let callbackCompleted = false;
    const atomicSpy = vi.fn().mockImplementation(async () => {
      await new Promise(resolve => setTimeout(resolve, 50));
      callbackCompleted = true;
    });

    const { report } = await reconcileUserBatch(users, reservations, {
      dryRun: false,
      generateId: () => 99887766,
      onAssignNewAtomic: atomicSpy
    });

    expect(report.newlyAssigned).toBe(1);
    expect(atomicSpy).toHaveBeenCalledWith("u_async_c", "99887766", 99887766);
    expect(callbackCompleted).toBe(true);
  });

  it("2. Case C cannot finish before the atomic callback resolves", async () => {
    const users: UserDocData[] = [{ uid: "u_slow_c" }];
    const reservations: ReservationDocData[] = [];

    let resolvePromise!: () => void;
    const slowPromise = new Promise<void>(resolve => {
      resolvePromise = resolve;
    });

    let migrationFinished = false;
    const migrationTask = reconcileUserBatch(users, reservations, {
      dryRun: false,
      generateId: () => 12345678,
      onAssignNewAtomic: () => slowPromise
    }).then(res => {
      migrationFinished = true;
      return res;
    });

    // Tick microtasks
    await new Promise(resolve => setTimeout(resolve, 10));
    expect(migrationFinished).toBe(false); // Migration MUST NOT be finished yet!

    // Now resolve the callback
    resolvePromise();
    const { report } = await migrationTask;

    expect(migrationFinished).toBe(true);
    expect(report.newlyAssigned).toBe(1);
  });

  it("3 & 7. Existing users with vaelorId but missing reservation are repaired without changing vaelorId or generating new IDs", async () => {
    const users: UserDocData[] = [
      { uid: "u_existing_1", vaelorId: 87291206 },
      { uid: "u_existing_2", vaelorId: 23747541 }
    ];
    const reservations: ReservationDocData[] = [];

    const createResSpy = vi.fn();
    const updateUserSpy = vi.fn();
    const generatorSpy = vi.fn();

    const { report } = await reconcileUserBatch(users, reservations, {
      dryRun: false,
      generateId: generatorSpy,
      onCreateReservation: createResSpy,
      onUpdateUser: updateUserSpy
    });

    expect(report.repairedMissingReservation).toBe(2);
    expect(report.newlyAssigned).toBe(0);
    expect(generatorSpy).not.toHaveBeenCalled(); // ZERO new IDs generated!

    expect(createResSpy).toHaveBeenCalledWith("87291206", "u_existing_1");
    expect(createResSpy).toHaveBeenCalledWith("23747541", "u_existing_2");
    expect(updateUserSpy).not.toHaveBeenCalled(); // Existing users.vaelorId was NOT changed!
  });

  it("4. Existing vaelorId is never replaced", async () => {
    const userProfile: UserDocData = { uid: "u_fixed", vaelorId: 55555555 };
    const res: ReservationDocData[] = [];

    const updateUserSpy = vi.fn();

    const { report, updatedUsers } = await reconcileUserBatch([userProfile], res, {
      dryRun: false,
      generateId: () => 99999999,
      onUpdateUser: updateUserSpy
    });

    expect(report.repairedMissingReservation).toBe(1);
    expect(updatedUsers.has("u_fixed")).toBe(false); // No user document update needed
    expect(updateUserSpy).not.toHaveBeenCalled();
  });

  it("5. A reservation owned by another UID is never overwritten", async () => {
    const userProfile: UserDocData = { uid: "u_attacker", vaelorId: 88888888 };
    const res: ReservationDocData[] = [{ idStr: "88888888", uid: "u_victim" }];

    const createResSpy = vi.fn();
    const updateUserSpy = vi.fn();

    const { report } = await reconcileUserBatch([userProfile], res, {
      dryRun: false,
      generateId: () => 11112222,
      onCreateReservation: createResSpy,
      onUpdateUser: updateUserSpy
    });

    expect(report.anomalies.length).toBe(1);
    expect(report.anomalies[0].anomaly?.type).toBe("RESERVATION_UID_MISMATCH");
    expect(createResSpy).not.toHaveBeenCalled();
    expect(updateUserSpy).not.toHaveBeenCalled();
  });

  it("6. Running the repair twice is idempotent", async () => {
    const initialUsers: UserDocData[] = [
      { uid: "u_unmigrated_1" }
    ];
    const initialReservations: ReservationDocData[] = [];

    // --- Run 1 (Assigns new ID and creates reservation) ---
    const createdResList: ReservationDocData[] = [];
    const run1 = await reconcileUserBatch(initialUsers, initialReservations, {
      dryRun: false,
      generateId: () => 33334444,
      onAssignNewAtomic: (_uid, idStr, _vaelorId) => {
        createdResList.push({ idStr, uid: _uid });
      }
    });

    expect(run1.report.newlyAssigned).toBe(1);

    const postRun1Users: UserDocData[] = [
      { uid: "u_unmigrated_1", vaelorId: 33334444 }
    ];

    // --- Run 2 (Repair / Verification run) ---
    const run2 = await reconcileUserBatch(postRun1Users, createdResList, {
      dryRun: false,
      generateId: () => 99999999
    });

    expect(run2.report.totalExamined).toBe(1);
    expect(run2.report.alreadyValid).toBe(1);
    expect(run2.report.repairedFromReservation).toBe(0);
    expect(run2.report.repairedMissingReservation).toBe(0);
    expect(run2.report.newlyAssigned).toBe(0);
    expect(run2.report.anomalies.length).toBe(0);
  });

  it("reconcileUserBatch handles candidate collision retry seamlessly", async () => {
    const users: UserDocData[] = [{ uid: "user_new" }];
    const reservations: ReservationDocData[] = [{ idStr: "10000001", uid: "other_user" }];

    let idCounter = 10000001; // First generated ID collides!
    const mockGenerator = () => idCounter++;

    const { report, updatedUsers, createdReservations } = await reconcileUserBatch(users, reservations, {
      dryRun: true,
      generateId: mockGenerator
    });

    expect(report.newlyAssigned).toBe(1);
    expect(updatedUsers.get("user_new")).toBe(10000002);
    expect(createdReservations.get("10000002")).toBe("user_new");
  });

  it("DRY RUN mode performs zero writes while reporting full audit stats", async () => {
    const users: UserDocData[] = [
      { uid: "u1", vaelorId: 10000001 }, // Case A
      { uid: "u2" },                     // Case B (has reservation)
      { uid: "u3" },                     // Case C (needs new ID)
      { uid: "u4", vaelorId: 99999999 }  // Case B2 (missing reservation)
    ];
    const reservations: ReservationDocData[] = [
      { idStr: "10000001", uid: "u1" },
      { idStr: "20000002", uid: "u2" }
    ];

    const updateUserSpy = vi.fn();
    const createResSpy = vi.fn();

    const { report } = await reconcileUserBatch(users, reservations, {
      dryRun: true,
      generateId: () => 30000003,
      onUpdateUser: updateUserSpy,
      onCreateReservation: createResSpy
    });

    expect(report.totalExamined).toBe(4);
    expect(report.alreadyValid).toBe(1);
    expect(report.repairedFromReservation).toBe(1);
    expect(report.repairedMissingReservation).toBe(1);
    expect(report.newlyAssigned).toBe(1);
    expect(report.anomalies.length).toBe(0);

    // Dry run must execute ZERO writes
    expect(updateUserSpy).not.toHaveBeenCalled();
    expect(createResSpy).not.toHaveBeenCalled();
  });
});
