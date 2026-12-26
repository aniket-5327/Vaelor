import type { SleepLog, WorkoutLog } from "../types";

export interface PersistLogDeps<T> {
  isHealthConsentActive: () => boolean;
  getAdherenceDateStr: (timestamp: number) => string;
  loadLogs: () => T[] | null;
  saveLogs: (logs: T[]) => boolean;
  setLogs: (logs: T[]) => void;
  currentUserId: string | null;
  saveUserLog: (uid: string, log: T) => Promise<void>;
  showSyncError: (msg: string) => void;
}

export async function persistSleepLog(
  log: SleepLog,
  deps: PersistLogDeps<SleepLog>
): Promise<boolean> {
  if (!deps.isHealthConsentActive()) {
    deps.showSyncError(
      "Health data consent is required to log sleep data. Please enable consent in Profile ▸ Settings."
    );
    return false;
  }

  const stampedLog: SleepLog = {
    ...log,
    adherenceDay: log.adherenceDay ?? deps.getAdherenceDateStr(log.timestamp),
  };

  const localSleep = deps.loadLogs();
  if (localSleep === null) {
    deps.showSyncError("This entry could not be saved on this device.");
    return false;
  }

  const updated = [...localSleep, stampedLog];
  if (!deps.saveLogs(updated)) {
    deps.showSyncError("This entry could not be saved on this device.");
    return false;
  }
  deps.setLogs(updated);

  if (deps.currentUserId) {
    try {
      await deps.saveUserLog(deps.currentUserId, stampedLog);
    } catch (err) {
      console.error("[Vaelor Sync] Sleep log cloud save failed:", err);
      deps.showSyncError(
        "Sleep entry saved locally but could not sync to cloud. It will upload automatically on next login."
      );
    }
  }

  return true;
}

export async function persistWorkoutLog(
  log: WorkoutLog,
  deps: PersistLogDeps<WorkoutLog>
): Promise<boolean> {
  if (!deps.isHealthConsentActive()) {
    deps.showSyncError(
      "Health data consent is required to log workout data. Please enable consent in Profile ▸ Settings."
    );
    return false;
  }

  const stampedLog: WorkoutLog = {
    ...log,
    adherenceDay: log.adherenceDay ?? deps.getAdherenceDateStr(log.timestamp),
  };

  const localWorkout = deps.loadLogs();
  if (localWorkout === null) {
    deps.showSyncError("This entry could not be saved on this device.");
    return false;
  }

  const updated = [...localWorkout, stampedLog];
  if (!deps.saveLogs(updated)) {
    deps.showSyncError("This entry could not be saved on this device.");
    return false;
  }
  deps.setLogs(updated);

  if (deps.currentUserId) {
    try {
      await deps.saveUserLog(deps.currentUserId, stampedLog);
    } catch (err) {
      console.error("[Vaelor Sync] Workout log cloud save failed:", err);
      deps.showSyncError(
        "Workout entry saved locally but could not sync to cloud. It will upload automatically on next login."
      );
    }
  }

  return true;
}

export interface PersistTemplateDeps<T> {
  isHealthConsentActive: () => boolean;
  saveLocal: (template: T) => T[] | null;
  setTemplates: (templates: T[]) => void;
  cloudSyncEnabled: boolean;
  currentUserId: string | null;
  saveCloud: (uid: string, template: T) => Promise<void>;
  showSyncError: (msg: string) => void;
  consentMessage: string;
  cloudErrorMessage: string;
  logPrefix: string;
}

export async function persistTemplate<T>(
  template: T,
  deps: PersistTemplateDeps<T>
): Promise<boolean> {
  if (!deps.isHealthConsentActive()) {
    deps.showSyncError(deps.consentMessage);
    return false;
  }

  const updated = deps.saveLocal(template);
  if (updated === null) {
    deps.showSyncError("This template could not be saved on this device.");
    return false;
  }

  deps.setTemplates(updated);

  if (deps.cloudSyncEnabled && deps.currentUserId) {
    try {
      await deps.saveCloud(deps.currentUserId, template);
    } catch (err) {
      console.error(`${deps.logPrefix} Failed to sync new template to Firestore:`, err);
      deps.showSyncError(deps.cloudErrorMessage);
    }
  }

  return true;
}
