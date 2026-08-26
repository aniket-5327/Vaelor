/**
 * vaelorIdMigration — Core reconciliation logic and migration tool for Vaelor IDs.
 *
 * RECONCILIATION CASES:
 *  - CASE A (SKIP_VALID): users/{uid} has valid vaelorId (10000000..99999999) matching its vaelorIds reservation.
 *  - CASE B (REPAIR_FROM_RESERVATION): users/{uid} has no vaelorId, but a vaelorIds doc exists with matching uid.
 *  - CASE B2 (REPAIR_MISSING_RESERVATION): users/{uid} has vaelorId, but matching vaelorIds doc is missing. Creates reservation without changing vaelorId.
 *  - CASE C (ASSIGN_NEW): users/{uid} has no vaelorId and no reservation exists. Atomically assigns random 8-digit ID and creates reservation.
 *  - CASE D (ANOMALY): users/{uid} has vaelorId but corresponding vaelorIds doc is owned by another UID.
 *
 * SAFETY INVARIANTS:
 *  - All asynchronous write callbacks are strictly awaited (never fire-and-forget).
 *  - Writes use merge semantics ({ merge: true }) so existing user fields are never overwritten.
 *  - Idempotent: safe to run multiple times.
 *  - Dry-run mode produces full audit report without executing writes.
 */

export interface UserDocData {
  uid: string;
  vaelorId?: number | null;
  [key: string]: unknown;
}

export interface ReservationDocData {
  idStr: string;
  uid: string;
  createdAt?: string;
}

export type ReconciliationAction =
  | "SKIP_VALID"
  | "REPAIR_FROM_RESERVATION"
  | "REPAIR_MISSING_RESERVATION"
  | "ASSIGN_NEW"
  | "ANOMALY";

export interface AnomalyDetail {
  type:
    | "RESERVATION_MISSING"
    | "RESERVATION_UID_MISMATCH"
    | "INVALID_USER_VAELOR_ID_FORMAT"
    | "INVALID_RESERVATION_ID_FORMAT";
  userVaelorId?: number;
  reservationUid?: string;
  message: string;
}

export interface ReconciliationPlan {
  uid: string;
  action: ReconciliationAction;
  vaelorId?: number;
  anomaly?: AnomalyDetail;
}

export interface MigrationReport {
  totalExamined: number;
  alreadyValid: number;
  repairedFromReservation: number;
  repairedMissingReservation: number;
  newlyAssigned: number;
  anomalies: ReconciliationPlan[];
}

export function isValidVaelorId(id: unknown): id is number {
  return (
    typeof id === "number" &&
    Number.isInteger(id) &&
    id >= 10000000 &&
    id <= 99999999
  );
}

/**
 * Evaluates a single user record and available reservations to determine reconciliation action.
 */
export function planUserReconciliation(
  user: UserDocData,
  existingReservationsByUid: Map<string, string>, // uid -> idStr
  existingReservationsById: Map<string, string>   // idStr -> uid
): ReconciliationPlan {
  const uid = user.uid;
  const userVaelorId = user.vaelorId;

  // Has vaelorId on user document
  if (userVaelorId !== undefined && userVaelorId !== null) {
    if (!isValidVaelorId(userVaelorId)) {
      return {
        uid,
        action: "ANOMALY",
        anomaly: {
          type: "INVALID_USER_VAELOR_ID_FORMAT",
          userVaelorId: typeof userVaelorId === "number" ? userVaelorId : undefined,
          message: `User ${uid} has invalid vaelorId value (${userVaelorId}).`
        }
      };
    }

    const idStr = userVaelorId.toString();
    const reservationUid = existingReservationsById.get(idStr);

    if (!reservationUid) {
      // User has assigned vaelorId but vaelorIds/{idStr} is missing: create missing reservation without changing vaelorId
      return {
        uid,
        action: "REPAIR_MISSING_RESERVATION",
        vaelorId: userVaelorId
      };
    }

    if (reservationUid !== uid) {
      return {
        uid,
        action: "ANOMALY",
        vaelorId: userVaelorId,
        anomaly: {
          type: "RESERVATION_UID_MISMATCH",
          userVaelorId,
          reservationUid,
          message: `User ${uid} has vaelorId ${userVaelorId} but vaelorIds/${idStr} is reserved by UID ${reservationUid}.`
        }
      };
    }

    return {
      uid,
      action: "SKIP_VALID",
      vaelorId: userVaelorId
    };
  }

  // No vaelorId on user document: check if a reservation already exists for this UID
  const matchingReservationIdStr = existingReservationsByUid.get(uid);
  if (matchingReservationIdStr) {
    const parsedId = parseInt(matchingReservationIdStr, 10);
    if (isValidVaelorId(parsedId)) {
      return {
        uid,
        action: "REPAIR_FROM_RESERVATION",
        vaelorId: parsedId
      };
    } else {
      return {
        uid,
        action: "ANOMALY",
        anomaly: {
          type: "INVALID_RESERVATION_ID_FORMAT",
          message: `User ${uid} has reservation document ${matchingReservationIdStr} which is not a valid 8-digit number.`
        }
      };
    }
  }

  // No vaelorId and no reservation -> Needs a newly generated ID
  return {
    uid,
    action: "ASSIGN_NEW"
  };
}

/**
 * Executes a full migration batch against in-memory user and reservation stores.
 * Supports dry-run and live modes with candidate ID generation, collision handling, and fully awaited write callbacks.
 */
export async function reconcileUserBatch(
  users: UserDocData[],
  reservations: ReservationDocData[],
  options: {
    dryRun: boolean;
    generateId: () => number;
    onUpdateUser?: (uid: string, vaelorId: number) => void | Promise<void>;
    onCreateReservation?: (idStr: string, uid: string) => void | Promise<void>;
    onAssignNewAtomic?: (uid: string, idStr: string, vaelorId: number) => void | Promise<void>;
  }
): Promise<{ report: MigrationReport; updatedUsers: Map<string, number>; createdReservations: Map<string, string> }> {
  const reservationsById = new Map<string, string>(); // idStr -> uid
  const reservationsByUid = new Map<string, string>(); // uid -> idStr

  for (const res of reservations) {
    reservationsById.set(res.idStr, res.uid);
    reservationsByUid.set(res.uid, res.idStr);
  }

  const updatedUsers = new Map<string, number>();
  const createdReservations = new Map<string, string>();
  const anomalies: ReconciliationPlan[] = [];

  let alreadyValid = 0;
  let repairedFromReservation = 0;
  let repairedMissingReservation = 0;
  let newlyAssigned = 0;

  for (const user of users) {
    const plan = planUserReconciliation(user, reservationsByUid, reservationsById);

    switch (plan.action) {
      case "SKIP_VALID":
        alreadyValid++;
        break;

      case "ANOMALY":
        anomalies.push(plan);
        break;

      case "REPAIR_MISSING_RESERVATION":
        repairedMissingReservation++;
        if (plan.vaelorId) {
          const idStr = plan.vaelorId.toString();
          createdReservations.set(idStr, user.uid);
          reservationsById.set(idStr, user.uid);
          reservationsByUid.set(user.uid, idStr);
          if (!options.dryRun && options.onCreateReservation) {
            await options.onCreateReservation(idStr, user.uid);
          }
        }
        break;

      case "REPAIR_FROM_RESERVATION":
        repairedFromReservation++;
        if (plan.vaelorId) {
          updatedUsers.set(user.uid, plan.vaelorId);
          if (!options.dryRun && options.onUpdateUser) {
            await options.onUpdateUser(user.uid, plan.vaelorId);
          }
        }
        break;

      case "ASSIGN_NEW": {
        newlyAssigned++;
        let candidate: number = 0;
        let candidateStr: string = "";
        let attempts = 0;
        const MAX_ATTEMPTS = 10;

        while (attempts < MAX_ATTEMPTS) {
          attempts++;
          candidate = options.generateId();
          candidateStr = candidate.toString();
          if (!reservationsById.has(candidateStr) && !createdReservations.has(candidateStr)) {
            break;
          }
        }

        if (attempts >= MAX_ATTEMPTS || !isValidVaelorId(candidate)) {
          anomalies.push({
            uid: user.uid,
            action: "ANOMALY",
            anomaly: {
              type: "INVALID_USER_VAELOR_ID_FORMAT",
              message: `Could not generate unreserved Vaelor ID for user ${user.uid} after ${MAX_ATTEMPTS} attempts.`
            }
          });
          break;
        }

        createdReservations.set(candidateStr, user.uid);
        reservationsById.set(candidateStr, user.uid);
        reservationsByUid.set(user.uid, candidateStr);
        updatedUsers.set(user.uid, candidate);

        if (!options.dryRun) {
          if (options.onAssignNewAtomic) {
            await options.onAssignNewAtomic(user.uid, candidateStr, candidate);
          } else {
            if (options.onCreateReservation) {
              await options.onCreateReservation(candidateStr, user.uid);
            }
            if (options.onUpdateUser) {
              await options.onUpdateUser(user.uid, candidate);
            }
          }
        }
        break;
      }
    }
  }

  const report: MigrationReport = {
    totalExamined: users.length,
    alreadyValid,
    repairedFromReservation,
    repairedMissingReservation,
    newlyAssigned,
    anomalies
  };

  return { report, updatedUsers, createdReservations };
}
