import { NIFood } from "../types";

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

// ─── Validation ──────────────────────────────────────────────────────────────

function isValidTemplateItem(item: any): item is TemplateItem {
  if (!item || typeof item !== "object") return false;
  const { food, qty, unit } = item;
  if (!food || typeof food.name !== "string" || typeof food.cal !== "number") return false;
  if (typeof qty !== "number" || isNaN(qty) || qty <= 0) return false;
  if (!["g", "kg", "serving", "piece"].includes(unit)) return false;
  return true;
}

function isValidTemplate(t: any): t is MealTemplate {
  if (!t || typeof t !== "object") return false;
  if (typeof t.id !== "string" || typeof t.name !== "string") return false;
  if (typeof t.createdAt !== "number" || typeof t.updatedAt !== "number") return false;
  if (!Array.isArray(t.items) || t.items.length === 0) return false;
  if (!t.items.every(isValidTemplateItem)) return false;
  return true;
}

// ─── Storage helpers ──────────────────────────────────────────────────────────

export function loadTemplates(): MealTemplate[] {
  try {
    const raw = localStorage.getItem(MEAL_TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidTemplate);
  } catch {
    return [];
  }
}

export function saveTemplates(templates: MealTemplate[]): void {
  try {
    localStorage.setItem(MEAL_TEMPLATES_KEY, JSON.stringify(templates));
  } catch {
    // Non-fatal — storage full or private mode
  }
}

/**
 * Upsert a template. Enforces MEAL_TEMPLATES_MAX by dropping the oldest
 * template when capacity is exceeded on insert.
 * Returns the updated templates array (to sync React state).
 */
export function saveTemplate(template: MealTemplate): MealTemplate[] {
  const current = loadTemplates();
  const existingIdx = current.findIndex((t) => t.id === template.id);

  let updated: MealTemplate[];
  if (existingIdx >= 0) {
    // Update in-place
    updated = current.map((t) => (t.id === template.id ? template : t));
  } else {
    // New template — enforce max capacity
    const withNew = [...current, template];
    updated = withNew.length > MEAL_TEMPLATES_MAX
      ? withNew.slice(withNew.length - MEAL_TEMPLATES_MAX)
      : withNew;
  }

  saveTemplates(updated);
  return updated;
}

/**
 * Delete a template by id.
 * Returns the updated templates array.
 */
export function deleteTemplate(id: string): MealTemplate[] {
  const updated = loadTemplates().filter((t) => t.id !== id);
  saveTemplates(updated);
  return updated;
}

/**
 * Create a blank template scaffold — call this before opening the builder.
 */
export function createTemplateId(): string {
  return `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export { SCHEMA_VERSION };
