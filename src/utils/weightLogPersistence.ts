import type { WeightLog } from "../types";

export interface PersistWeightLogDeps {
  isHealthConsentActive: () => boolean;
  getAdherenceDateStr: (timestamp: number) => string;
  loadWeightLogs: () => WeightLog[] | null;
  saveWeightLogs: (logs: WeightLog[]) => boolean;
  setWeightLogs: (logs: WeightLog[]) => void;
  currentUserId: string | null;
  saveUserWeightLog: (uid: string, log: WeightLog) => Promise<void>;
  showSyncError: (msg: string) => void;
}

/**
 * Stamps adherenceDay, guards on active health consent and readable local storage,
 * persists locally first, then syncs to Firestore. Returns false without calling
 * cloud save when blocked by consent or unreadable local storage.
 */
export async function persistWeightLog(
  log: WeightLog,
  deps: PersistWeightLogDeps
): Promise<boolean> {
  if (!deps.isHealthConsentActive()) {
    deps.showSyncError(
      "Health data consent is required to log weight data. Please enable consent in Profile ▸ Settings."
    );
    return false;
  }

  const stampedLog: WeightLog = {
    ...log,
    adherenceDay: log.adherenceDay ?? deps.getAdherenceDateStr(log.timestamp),
  };

  const localWeight = deps.loadWeightLogs();
  if (localWeight === null) {
    deps.showSyncError("This entry could not be saved on this device.");
    return false;
  }

  const updated = [...localWeight, stampedLog];
  if (!deps.saveWeightLogs(updated)) {
    deps.showSyncError("This entry could not be saved on this device.");
    return false;
  }
  deps.setWeightLogs(updated);

  if (deps.currentUserId) {
    try {
      await deps.saveUserWeightLog(deps.currentUserId, stampedLog);
    } catch (err) {
      console.error("[Vaelor Sync] Weight log cloud save failed:", err);
      deps.showSyncError(
        "Weight entry saved locally but could not sync to cloud. It will upload automatically on next login."
      );
    }
  }

  return true;
}
