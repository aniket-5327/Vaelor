/**
 * scripts/migrateVaelorIds.mjs — Trusted CLI Migration Tool for Vaelor IDs.
 *
 * USAGE:
 *   node scripts/migrateVaelorIds.mjs             # Dry run mode (default, read-only)
 *   node scripts/migrateVaelorIds.mjs --dry-run   # Explicit dry run mode
 *   node scripts/migrateVaelorIds.mjs --live      # Live migration mode (requires admin access)
 *
 * SAFETY INVARIANTS:
 *   - Defaults to DRY RUN mode. Writes occur ONLY when --live is explicitly passed.
 *   - Never overwrites existing profile fields, subscription tiers, or logs.
 *   - Reports anomalies requiring manual review (e.g. mismatched reservations).
 *   - Does not touch production data when called without --live.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function generateCandidateVaelorId() {
  const buf = crypto.randomBytes(4);
  const num = buf.readUInt32BE(0);
  return 10000000 + Math.floor((num / 4294967296) * 90000000);
}

function isValidVaelorId(id) {
  return typeof id === "number" && Number.isInteger(id) && id >= 10000000 && id <= 99999999;
}

export function planUserReconciliation(user, reservationsByUid, reservationsById) {
  const uid = user.uid;
  const userVaelorId = user.vaelorId;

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
    const reservationUid = reservationsById.get(idStr);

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

  const matchingReservationIdStr = reservationsByUid.get(uid);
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

  return {
    uid,
    action: "ASSIGN_NEW"
  };
}

export async function reconcileUserBatch(users, reservations, options) {
  const reservationsById = new Map();
  const reservationsByUid = new Map();

  for (const res of reservations) {
    reservationsById.set(res.idStr, res.uid);
    reservationsByUid.set(res.uid, res.idStr);
  }

  const updatedUsers = new Map();
  const createdReservations = new Map();
  const anomalies = [];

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
        let candidate = 0;
        let candidateStr = "";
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

  const report = {
    totalExamined: users.length,
    alreadyValid,
    repairedFromReservation,
    repairedMissingReservation,
    newlyAssigned,
    anomalies
  };

  return { report, updatedUsers, createdReservations };
}

async function runCli() {
  const args = process.argv.slice(2);
  const isLive = args.includes("--live");
  const isExplicitDryRun = args.includes("--dry-run");

  const mode = isLive ? "LIVE (WRITE)" : "DRY RUN (READ-ONLY)";

  console.log("==================================================");
  console.log("      VAELOR ID USER MIGRATION TOOL              ");
  console.log("==================================================");
  console.log(`MODE: ${mode}\n`);

  if (!isLive && !isExplicitDryRun) {
    console.log("Note: Defaulting to DRY RUN mode. Pass --live to execute actual writes.\n");
  }

  // Check if firebase-admin is available or if execution instructions are needed
  let adminAppModule, adminFirestoreModule;
  try {
    adminAppModule = await import("firebase-admin/app");
    adminFirestoreModule = await import("firebase-admin/firestore");
  } catch (e) {
    console.log("[Vaelor Migration Tool] firebase-admin package is not installed in local node_modules.");
    console.log("To run against live production Firestore:");
    console.log("  1. Install firebase-admin: npm install --no-save firebase-admin");
    console.log("  2. Set GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json");
    console.log("  3. Run dry run:  node scripts/migrateVaelorIds.mjs --dry-run");
    console.log("  4. Run live:     node scripts/migrateVaelorIds.mjs --live\n");
    console.log("Exiting read-only verification cleanly.");
    process.exit(0);
  }

  try {
    const { getApps, initializeApp } = adminAppModule;
    const { getFirestore } = adminFirestoreModule;

    if (!getApps().length) {
      initializeApp({
        projectId: "vaelor-physique-intelligence"
      });
    }
    const db = getFirestore();

    console.log("Fetching users collection...");
    const usersSnap = await db.collection("users").get();
    const users = usersSnap.docs.map(doc => ({ uid: doc.id, ...doc.data() }));

    console.log("Fetching vaelorIds collection...");
    const resSnap = await db.collection("vaelorIds").get();
    const reservations = resSnap.docs.map(doc => ({ idStr: doc.id, ...doc.data() }));

    console.log(`Found ${users.length} user documents and ${reservations.length} reservation documents.\n`);

    const { report, updatedUsers, createdReservations } = await reconcileUserBatch(users, reservations, {
      dryRun: !isLive,
      generateId: generateCandidateVaelorId,
      onUpdateUser: async (uid, vaelorId) => {
        if (isLive) {
          await db.collection("users").doc(uid).set({ vaelorId }, { merge: true });
        }
      },
      onCreateReservation: async (idStr, uid) => {
        if (isLive) {
          await db.collection("vaelorIds").doc(idStr).set({
            uid,
            createdAt: new Date().toISOString()
          });
        }
      },
      onAssignNewAtomic: async (uid, idStr, vaelorId) => {
        if (isLive) {
          const batch = db.batch();
          const resRef = db.collection("vaelorIds").doc(idStr);
          const userRef = db.collection("users").doc(uid);

          batch.set(resRef, {
            uid,
            createdAt: new Date().toISOString()
          });
          batch.set(userRef, { vaelorId }, { merge: true });

          await batch.commit();
        }
      }
    });

    console.log("---------------- MIGRATION REPORT ----------------");
    console.log(`Total users examined:           ${report.totalExamined}`);
    console.log(`Users already valid:            ${report.alreadyValid}`);
    console.log(`Repaired from reservation:       ${report.repairedFromReservation}`);
    console.log(`Repaired missing reservations:   ${report.repairedMissingReservation}`);
    console.log(`Newly assigned Vaelor IDs:       ${report.newlyAssigned}`);
    console.log(`Anomalies requiring review:    ${report.anomalies.length}`);
    console.log("--------------------------------------------------\n");

    if (report.anomalies.length > 0) {
      console.log("ANOMALIES REQUIRING MANUAL REVIEW:");
      report.anomalies.forEach((a, i) => {
        console.log(`  ${i + 1}. UID: ${a.uid} - ${a.anomaly?.message || "Unknown anomaly"}`);
      });
      console.log("");
    }

    if (!isLive) {
      console.log("DRY RUN COMPLETE: 0 database writes were performed.");
      console.log("To apply changes, run: node scripts/migrateVaelorIds.mjs --live");
    } else {
      console.log("LIVE MIGRATION COMPLETE: All updates and reservations applied safely.");
    }
  } catch (err) {
    console.error("Migration execution error:", err);
    process.exit(1);
  }
}

// Only execute CLI if invoked directly
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  runCli();
}
