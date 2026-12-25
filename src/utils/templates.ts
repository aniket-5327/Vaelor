import { NIFood } from "../types";
import { safeSetItem } from "./storageSync";

// ─── Schema version — increment when TemplateItem or MealTemplate shape changes ──
const SCHEMA_VERSION = 1;

export const MEAL_TEMPLATES_KEY = "vaelor_meal_templates";
export const MEAL_TEMPLATES_MAX = 10;

export interface TemplateItem {
  food: NIFood;
  qty: number;
  unit: "g" | "kg" | "serving" | "piece";
}

export interface MealTemplate {
  id: string;
  name: string;           // max 40 chars
  createdAt: number;      // unix ms timestamp
  updatedAt: number;      // unix ms timestamp
  items: TemplateItem[];  // min 1, max 15
  schemaVersion: number;
}

// Internal cache entry — may carry a tombstone marker set by markTemplateDeletedLocally.
// Never exposed through the public loadTemplates() API.
export type CachedEntry = MealTemplate & { _deletedAt?: number };

// ─── Validation ──────────────────────────────────────────────────────────────

function isValidTemplateItem(item: any, templateId: string, index: number): item is TemplateItem {
  if (!item || typeof item !== "object") {
    console.warn(`[Templates] item[${index}] in "${templateId}": not an object`, item);
    return false;
  }
  const { food, qty, unit } = item;
  if (!food || typeof food.name !== "string") {
    console.warn(`[Templates] item[${index}] in "${templateId}": food.name missing or not a string`);
    return false;
  }
  if (typeof food.cal !== "number") {
    console.warn(`[Templates] item[${index}] in "${templateId}" (food: "${food.name}"): food.cal is not a number (got ${typeof food.cal})`);
    return false;
  }
  if (typeof qty !== "number" || isNaN(qty) || qty <= 0) {
    console.warn(`[Templates] item[${index}] in "${templateId}" (food: "${food.name}"): qty "${qty}" is not a positive number`);
    return false;
  }
  if (!["g", "kg", "serving", "piece"].includes(unit)) {
    console.warn(`[Templates] item[${index}] in "${templateId}" (food: "${food.name}"): unit "${unit}" not in allowed set [g, kg, serving, piece]`);
    return false;
  }
  return true;
}

function isValidTemplate(t: any, source: string): t is MealTemplate {
  if (!t || typeof t !== "object") {
    console.warn(`[Templates] Dropping entry from ${source}: not an object`, t);
    return false;
  }
  if (typeof t.id !== "string" || !t.id) {
    console.warn(`[Templates] Dropping entry from ${source}: missing or empty id`);
    return false;
  }
  if (typeof t.name !== "string" || !t.name) {
    console.warn(`[Templates] Dropping template "${t.id}" from ${source}: missing or empty name`);
    return false;
  }
  if (typeof t.createdAt !== "number" || isNaN(t.createdAt)) {
    console.warn(`[Templates] Dropping template "${t.id}" from ${source}: createdAt is not a valid number`);
    return false;
  }
  if (typeof t.updatedAt !== "number" || isNaN(t.updatedAt)) {
    console.warn(`[Templates] Dropping template "${t.id}" from ${source}: updatedAt is not a valid number`);
    return false;
  }
  if (!Array.isArray(t.items) || t.items.length === 0) {
    console.warn(`[Templates] Dropping template "${t.id}" from ${source}: items must be a non-empty array`);
    return false;
  }
  for (let i = 0; i < t.items.length; i++) {
    if (!isValidTemplateItem(t.items[i], t.id, i)) return false;
  }
  return true;
}

/**
 * Validate an array of raw values from any source.
 * Drops invalid entries with a console.warn explaining the specific failure.
 */
export function validateTemplates(items: any[], source: string): MealTemplate[] {
  return items.filter((t) => isValidTemplate(t, source));
}

// ─── Raw cache accessor (includes tombstones) ─────────────────────────────────

/**
 * Returns every entry in the localStorage cache including tombstoned ones.
 * Use this for merge and sync logic. Use loadTemplates() for UI state.
 */
export function loadCachedTemplates(): CachedEntry[] | null {
  try {
    const raw = localStorage.getItem(MEAL_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Accept any entry that has a string id — tombstones may not pass full validation
    return parsed.filter((e: any) => e && typeof e === "object" && typeof e.id === "string");
  } catch (e) {
    console.warn(`[Vaelor Storage] Payload for "${MEAL_TEMPLATES_KEY}" could not be read. Treating state as unknown.`, e);
    return null;
  }
}

// ─── Public storage API ────────────────────────────────────────────────────────

/**
 * Loads only live (non-tombstoned, valid) templates for UI consumption.
 * Every dropped entry produces a console.warn with the specific reason.
 */
export function loadTemplates(): MealTemplate[] | null {
  const cached = loadCachedTemplates();
  if (!cached) return null;
  return cached
    .filter((e) => !e._deletedAt)
    .filter((e) => isValidTemplate(e, "localStorage"));
}

/**
 * Persists the live template array. Automatically re-appends any existing
 * tombstones so they survive the write and are available for offline-delete
 * reconciliation on next login.
 */
export function saveTemplates(templates: MealTemplate[]): boolean {
  try {
    const existing = loadCachedTemplates();
    if (!existing) return false;
    const tombstones = existing.filter((e) => !!e._deletedAt);
    const liveIds = new Set(templates.map((t) => t.id));
    // Drop tombstones whose ID has re-appeared as a live entry (resurrection wins)
    const keptTombstones = tombstones.filter((t) => !liveIds.has(t.id));
    return safeSetItem(MEAL_TEMPLATES_KEY, JSON.stringify([...templates, ...keptTombstones]));
  } catch {
    return false;
  }
}

/**
 * Upsert a template. Enforces MEAL_TEMPLATES_MAX by dropping the oldest
 * template when capacity is exceeded on insert.
 * Returns the updated live templates array (to sync React state), or null on failed write.
 */
export function saveTemplate(template: MealTemplate): MealTemplate[] | null {
  const current = loadTemplates();
  if (!current) return null;
  const existingIdx = current.findIndex((t) => t.id === template.id);

  let updated: MealTemplate[];
  if (existingIdx >= 0) {
    updated = current.map((t) => (t.id === template.id ? template : t));
  } else {
    const withNew = [...current, template];
    updated = withNew.length > MEAL_TEMPLATES_MAX
      ? withNew.slice(withNew.length - MEAL_TEMPLATES_MAX)
      : withNew;
  }

  return saveTemplates(updated) ? updated : null;
}

/**
 * Hard-delete a template from the localStorage cache (no tombstone).
 * Only use when Firestore deletion is guaranteed (e.g. CLOUD_SYNC_ENABLED is false).
 * For cloud-backed deletion use markTemplateDeletedLocally + deleteUserTemplate.
 */
export function deleteTemplate(id: string): MealTemplate[] | null {
  const current = loadTemplates();
  // Unreadable storage is not "no templates". Filtering an assumed-empty list
  // and saving the result would wipe every template the user has.
  if (!current) return null;
  const updated = current.filter((t) => t.id !== id);
  saveTemplates(updated);
  return updated;
}

// ─── Tombstone helpers ────────────────────────────────────────────────────────

/**
 * Marks a template as deleted in the local cache by setting _deletedAt.
 * The entry stays in localStorage so the deletion can be reconciled with
 * Firestore on the next successful online sync.
 */
export function markTemplateDeletedLocally(id: string): boolean {
  try {
    const cached = loadCachedTemplates();
    // Abort rather than write. If the cache could not be read, `cached.map`
    // over an assumed-empty list writes `[]` back — deleting one template
    // would destroy every other one. This is reachable from a normal delete.
    if (!cached) return false;
    const now = Date.now();
    const updated = cached.map((e) =>
      e.id === id ? { ...e, _deletedAt: now } : e
    );
    return safeSetItem(MEAL_TEMPLATES_KEY, JSON.stringify(updated));
  } catch {
    return false;
  }
}

/**
 * Removes a tombstone entry from the local cache after Firestore deletion
 * is confirmed. Call only after a successful deleteUserTemplate() resolves.
 */
export function removeTombstone(id: string): boolean {
  try {
    const cached = loadCachedTemplates();
    // Same reasoning as markTemplateDeletedLocally: never write a list derived
    // from a read that failed.
    if (!cached) return false;
    const updated = cached.filter((e) => e.id !== id);
    return safeSetItem(MEAL_TEMPLATES_KEY, JSON.stringify(updated));
  } catch {
    return false;
  }
}

// ─── Merge ────────────────────────────────────────────────────────────────────

/**
 * Merges Firestore and local cache into a canonical live template list.
 *
 * Rules:
 *   - Same ID → newer updatedAt wins
 *   - Different IDs → union
 *   - Local tombstone (_deletedAt) competes with Firestore updatedAt:
 *       _deletedAt > updatedAt → deletion wins
 *       _deletedAt < updatedAt → Firestore edit wins (resurrection)
 *
 * Output is sorted by createdAt ascending and capped to MEAL_TEMPLATES_MAX.
 */
export function mergeTemplates(
  firestoreTemplates: MealTemplate[],
  localCached: CachedEntry[]
): MealTemplate[] {
  const index = new Map<string, MealTemplate>();

  for (const t of firestoreTemplates) {
    index.set(t.id, t);
  }

  for (const entry of localCached) {
    const existing = index.get(entry.id);

    if (entry._deletedAt) {
      // Local tombstone: delete wins if newer than last cloud update
      if (!existing || entry._deletedAt > existing.updatedAt) {
        index.delete(entry.id);
      }
      // else: Firestore has a newer update (edited on another device) → resurrection wins
    } else {
      // Live local entry: newer updatedAt wins
      const live: MealTemplate = {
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
    .slice(-MEAL_TEMPLATES_MAX);
}

/**
 * Create a blank template ID — call this before opening the builder.
 */
export function createTemplateId(): string {
  return `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export { SCHEMA_VERSION };
