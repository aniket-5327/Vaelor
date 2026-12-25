import { safeSetItem } from "./storageSync";

// ─── Schema version — increment when WorkoutTemplateItem or WorkoutTemplate shape changes ──
const SCHEMA_VERSION = 1;

export const WORKOUT_TEMPLATES_KEY = "vaelor_workout_templates";
export const WORKOUT_TEMPLATES_MAX = 10;
export const WORKOUT_TEMPLATE_MAX_SETS = 20;
export const WORKOUT_TEMPLATE_ITEMS_MAX = 15;

export interface WorkoutTemplateItem {
  exerciseName: string;
  targetSets: number;
}

export interface WorkoutTemplate {
  id: string;
  name: string;           // max 40 chars, e.g. "Chest Day"
  createdAt: number;      // unix ms timestamp
  updatedAt: number;      // unix ms timestamp
  items: WorkoutTemplateItem[]; // min 1, max 15
  schemaVersion: number;
}

// Internal cache entry — may carry a tombstone marker set by markWorkoutTemplateDeletedLocally.
// Never exposed through the public loadWorkoutTemplates() API.
export type CachedWorkoutEntry = WorkoutTemplate & { _deletedAt?: number };

// ─── Validation ──────────────────────────────────────────────────────────────

function isValidWorkoutTemplateItem(item: any, templateId: string, index: number): item is WorkoutTemplateItem {
  if (!item || typeof item !== "object") {
    console.warn(`[WorkoutTemplates] item[${index}] in "${templateId}": not an object`, item);
    return false;
  }
  const { exerciseName, targetSets } = item;
  if (typeof exerciseName !== "string" || !exerciseName) {
    console.warn(`[WorkoutTemplates] item[${index}] in "${templateId}": exerciseName missing or not a string`);
    return false;
  }
  if (
    typeof targetSets !== "number" ||
    !Number.isFinite(targetSets) ||
    !Number.isInteger(targetSets) ||
    targetSets < 1 ||
    targetSets > WORKOUT_TEMPLATE_MAX_SETS
  ) {
    console.warn(`[WorkoutTemplates] item[${index}] in "${templateId}" (exercise: "${exerciseName}"): targetSets "${targetSets}" must be an integer between 1 and ${WORKOUT_TEMPLATE_MAX_SETS}`);
    return false;
  }
  return true;
}

function isValidWorkoutTemplate(t: any, source: string): t is WorkoutTemplate {
  if (!t || typeof t !== "object") {
    console.warn(`[WorkoutTemplates] Dropping entry from ${source}: not an object`, t);
    return false;
  }
  if (typeof t.id !== "string" || !t.id) {
    console.warn(`[WorkoutTemplates] Dropping entry from ${source}: missing or empty id`);
    return false;
  }
  if (typeof t.name !== "string" || !t.name) {
    console.warn(`[WorkoutTemplates] Dropping template "${t.id}" from ${source}: missing or empty name`);
    return false;
  }
  if (typeof t.createdAt !== "number" || isNaN(t.createdAt)) {
    console.warn(`[WorkoutTemplates] Dropping template "${t.id}" from ${source}: createdAt is not a valid number`);
    return false;
  }
  if (typeof t.updatedAt !== "number" || isNaN(t.updatedAt)) {
    console.warn(`[WorkoutTemplates] Dropping template "${t.id}" from ${source}: updatedAt is not a valid number`);
    return false;
  }
  if (!Array.isArray(t.items) || t.items.length === 0) {
    console.warn(`[WorkoutTemplates] Dropping template "${t.id}" from ${source}: items must be a non-empty array`);
    return false;
  }
  const seenExercises = new Set<string>();
  for (let i = 0; i < t.items.length; i++) {
    if (!isValidWorkoutTemplateItem(t.items[i], t.id, i)) return false;
    const normalizedName = t.items[i].exerciseName.trim().toLowerCase();
    if (seenExercises.has(normalizedName)) {
      console.warn(`[WorkoutTemplates] Dropping template "${t.id}" from ${source}: duplicate exercise "${t.items[i].exerciseName}"`);
      return false;
    }
    seenExercises.add(normalizedName);
  }
  return true;
}

/**
 * Validate an array of raw values from any source.
 * Drops invalid entries with a console.warn explaining the specific failure.
 */
export function validateWorkoutTemplates(items: any[], source: string): WorkoutTemplate[] {
  return items.filter((t) => isValidWorkoutTemplate(t, source));
}

// ─── Raw cache accessor (includes tombstones) ─────────────────────────────────

/**
 * Returns every entry in the localStorage cache including tombstoned ones.
 * Use this for merge and sync logic. Use loadWorkoutTemplates() for UI state.
 */
export function loadCachedWorkoutTemplates(): CachedWorkoutEntry[] | null {
  try {
    const raw = localStorage.getItem(WORKOUT_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e: any) => e && typeof e === "object" && typeof e.id === "string");
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${WORKOUT_TEMPLATES_KEY}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

// ─── Public storage API ────────────────────────────────────────────────────────

/**
 * Loads only live (non-tombstoned, valid) templates for UI consumption.
 * Every dropped entry produces a console.warn with the specific reason.
 */
export function loadWorkoutTemplates(): WorkoutTemplate[] | null {
  const cached = loadCachedWorkoutTemplates();
  if (!cached) return null;
  return cached
    .filter((e) => !e._deletedAt)
    .filter((e) => isValidWorkoutTemplate(e, "localStorage"));
}

/**
 * Persists the live template array. Automatically re-appends any existing
 * tombstones so they survive the write and are available for offline-delete
 * reconciliation on next login.
 */
export function saveWorkoutTemplates(templates: WorkoutTemplate[]): boolean {
  try {
    const existing = loadCachedWorkoutTemplates();
    if (!existing) return false;
    const tombstones = existing.filter((e) => !!e._deletedAt);
    const liveIds = new Set(templates.map((t) => t.id));
    const keptTombstones = tombstones.filter((t) => !liveIds.has(t.id));
    return safeSetItem(WORKOUT_TEMPLATES_KEY, JSON.stringify([...templates, ...keptTombstones]));
  } catch {
    return false;
  }
}

/**
 * Upsert a template. Enforces WORKOUT_TEMPLATES_MAX by dropping the oldest
 * template when capacity is exceeded on insert.
 * Returns the updated live templates array (to sync React state), or null on invalid/failed write.
 */
export function saveWorkoutTemplate(template: WorkoutTemplate): WorkoutTemplate[] | null {
  if (!isValidWorkoutTemplate(template, "saveWorkoutTemplate")) return null;
  const current = loadWorkoutTemplates();
  if (!current) return null;
  const existingIdx = current.findIndex((t) => t.id === template.id);

  let updated: WorkoutTemplate[];
  if (existingIdx >= 0) {
    updated = current.map((t) => (t.id === template.id ? template : t));
  } else {
    const withNew = [...current, template];
    updated = withNew.length > WORKOUT_TEMPLATES_MAX
      ? withNew.slice(withNew.length - WORKOUT_TEMPLATES_MAX)
      : withNew;
  }

  return saveWorkoutTemplates(updated) ? updated : null;
}

/**
 * Hard-delete a template from the localStorage cache (no tombstone).
 * Only use when Firestore deletion is guaranteed (e.g. CLOUD_SYNC_ENABLED is false).
 * For cloud-backed deletion use markWorkoutTemplateDeletedLocally + deleteUserWorkoutTemplate.
 */
export function deleteWorkoutTemplate(id: string): WorkoutTemplate[] | null {
  const current = loadWorkoutTemplates();
  // Unreadable storage is not "no templates". See templates.ts deleteTemplate.
  if (!current) return null;
  const updated = current.filter((t) => t.id !== id);
  saveWorkoutTemplates(updated);
  return updated;
}

// ─── Tombstone helpers ────────────────────────────────────────────────────────

export function markWorkoutTemplateDeletedLocally(id: string): boolean {
  try {
    const cached = loadCachedWorkoutTemplates();
    // Abort rather than write. `cached.map` over an assumed-empty list writes
    // `[]` back, so deleting one template would destroy every other one.
    if (!cached) return false;
    const now = Date.now();
    const updated = cached.map((e) =>
      e.id === id ? { ...e, _deletedAt: now } : e
    );
    return safeSetItem(WORKOUT_TEMPLATES_KEY, JSON.stringify(updated));
  } catch {
    return false;
  }
}

export function removeWorkoutTombstone(id: string): boolean {
  try {
    const cached = loadCachedWorkoutTemplates();
    // Never write a list derived from a read that failed.
    if (!cached) return false;
    const updated = cached.filter((e) => e.id !== id);
    return safeSetItem(WORKOUT_TEMPLATES_KEY, JSON.stringify(updated));
  } catch {
    return false;
  }
}

// ─── Merge ────────────────────────────────────────────────────────────────────

/**
 * Merges Firestore and local cache into a canonical live template list.
 * Same rules as templates.ts's mergeTemplates — see that file for the
 * detailed conflict-resolution rationale.
 */
export function mergeWorkoutTemplates(
  firestoreTemplates: WorkoutTemplate[],
  localCached: CachedWorkoutEntry[]
): WorkoutTemplate[] {
  const index = new Map<string, WorkoutTemplate>();

  for (const t of firestoreTemplates) {
    index.set(t.id, t);
  }

  for (const entry of localCached) {
    const existing = index.get(entry.id);

    if (entry._deletedAt) {
      if (!existing || entry._deletedAt > existing.updatedAt) {
        index.delete(entry.id);
      }
    } else {
      const live: WorkoutTemplate = {
        id: entry.id,
        name: entry.name,
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
        items: entry.items,
        schemaVersion: entry.schemaVersion,
      };
      if (!existing || entry.updatedAt > existing.updatedAt) {
        index.set(entry.id, live);
      }
    }
  }

  return Array.from(index.values())
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(-WORKOUT_TEMPLATES_MAX);
}

/**
 * Create a blank template ID — call this before opening the builder.
 */
export function createWorkoutTemplateId(): string {
  return `wtpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export { SCHEMA_VERSION as WORKOUT_TEMPLATE_SCHEMA_VERSION };
