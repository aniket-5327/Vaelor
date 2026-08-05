/**
 * Regression tests for the worst defect this repository has had.
 *
 * THE INCIDENT (see .agents/READY_TASKS.md tasks 3 and 4): a loader that could
 * not read localStorage returned an empty array instead of "I don't know". Its
 * callers could not tell the difference, derived a new list from that empty
 * array, and wrote the result back. Deleting one template therefore destroyed
 * every other template the user had. `markTemplateDeletedLocally` was the worst
 * of them — `cached.map(...)` over an assumed-empty list persists `[]`.
 *
 * THE RULE THESE TESTS ENCODE, which is bigger than any one function:
 *
 *     NEVER DERIVE A WRITE FROM A READ THAT FAILED.
 *
 * So the central assertion is not "the stored value is still correct" — it is
 * `writesTo(...) === 0`. A write that throws also leaves the store correct, and
 * would pass the weaker check while still being the bug. The only safe
 * behaviour after a failed read is to attempt no write at all.
 *
 * If you are an agent and one of these fails: do not "fix" the test. It is
 * describing real data loss for a real paying user.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLocalStorage, installFakeLocalStorage } from "../test/fakeLocalStorage";
import { setStorageFailureHandler } from "./storageSync";
import {
  CachedEntry,
  MEAL_TEMPLATES_KEY,
  MealTemplate,
  SCHEMA_VERSION,
  deleteTemplate,
  loadCachedTemplates,
  loadTemplates,
  markTemplateDeletedLocally,
  mergeTemplates,
  removeTombstone,
  saveTemplate,
  saveTemplates,
} from "./templates";

let storage: FakeLocalStorage;

function makeTemplate(id: string, overrides: Partial<MealTemplate> = {}): MealTemplate {
  return {
    id,
    name: `Template ${id}`,
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    schemaVersion: SCHEMA_VERSION,
    items: [
      {
        food: { name: "Paneer", cal: 265, pro: 18, carb: 6, fat: 20, category: "Indian" },
        qty: 100,
        unit: "g",
      },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  storage = installFakeLocalStorage();
  // These modules warn loudly by design. Silencing keeps a real failure visible
  // in the hook's output instead of buried in expected noise.
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("loadCachedTemplates — unreadable storage is unknown, not empty", () => {
  it("returns [] when the key has never been written", () => {
    expect(loadCachedTemplates()).toEqual([]);
  });

  it("returns null when storage itself throws", () => {
    storage.failure = "read";
    expect(loadCachedTemplates()).toBeNull();
  });

  it("returns null when the stored payload is not valid JSON", () => {
    storage.seed(MEAL_TEMPLATES_KEY, "{not json");
    expect(loadCachedTemplates()).toBeNull();
  });

  it("keeps tombstoned entries, which loadTemplates then hides", () => {
    const live = makeTemplate("a");
    const dead: CachedEntry = { ...makeTemplate("b"), _deletedAt: 1_700_000_500_000 };
    storage.seed(MEAL_TEMPLATES_KEY, [live, dead]);

    expect(loadCachedTemplates()).toHaveLength(2);
    expect(loadTemplates()).toEqual([live]);
  });
});

describe("no write may be derived from a failed read", () => {
  // One test per writer. Each of these was, or could have been, the delete-one
  // -lose-everything bug.

  it("markTemplateDeletedLocally attempts no write", () => {
    storage.seed(MEAL_TEMPLATES_KEY, [makeTemplate("a"), makeTemplate("b")]);
    storage.failure = "read";

    markTemplateDeletedLocally("a");

    expect(storage.writesTo(MEAL_TEMPLATES_KEY)).toBe(0);
  });

  it("removeTombstone attempts no write", () => {
    storage.seed(MEAL_TEMPLATES_KEY, [makeTemplate("a")]);
    storage.failure = "read";

    removeTombstone("a");

    expect(storage.writesTo(MEAL_TEMPLATES_KEY)).toBe(0);
  });

  it("deleteTemplate attempts no write and reports unknown", () => {
    storage.seed(MEAL_TEMPLATES_KEY, [makeTemplate("a"), makeTemplate("b")]);
    storage.failure = "read";

    expect(deleteTemplate("a")).toBeNull();
    expect(storage.writesTo(MEAL_TEMPLATES_KEY)).toBe(0);
  });

  it("saveTemplate attempts no write and reports unknown", () => {
    storage.failure = "read";

    expect(saveTemplate(makeTemplate("a"))).toBeNull();
    expect(storage.writesTo(MEAL_TEMPLATES_KEY)).toBe(0);
  });

  it("saveTemplates attempts no write — it cannot know which tombstones to keep", () => {
    storage.failure = "read";

    saveTemplates([makeTemplate("a")]);

    expect(storage.writesTo(MEAL_TEMPLATES_KEY)).toBe(0);
  });
});

describe("deleting one template leaves the others intact", () => {
  // The user-visible shape of the original bug: one delete, everything gone.

  it("deleteTemplate removes only its target", () => {
    storage.seed(MEAL_TEMPLATES_KEY, [makeTemplate("a"), makeTemplate("b"), makeTemplate("c")]);

    const remaining = deleteTemplate("b");

    expect(remaining?.map((t) => t.id)).toEqual(["a", "c"]);
    expect(storage.peekJson<MealTemplate[]>(MEAL_TEMPLATES_KEY)?.map((t) => t.id)).toEqual(["a", "c"]);
  });

  it("markTemplateDeletedLocally tombstones only its target and keeps the rest live", () => {
    storage.seed(MEAL_TEMPLATES_KEY, [makeTemplate("a"), makeTemplate("b"), makeTemplate("c")]);

    markTemplateDeletedLocally("b");

    const stored = storage.peekJson<CachedEntry[]>(MEAL_TEMPLATES_KEY) ?? [];
    expect(stored).toHaveLength(3);
    expect(stored.filter((e) => e._deletedAt).map((e) => e.id)).toEqual(["b"]);
    expect(loadTemplates()?.map((t) => t.id)).toEqual(["a", "c"]);
  });

  it("saveTemplates preserves tombstones that are not being resurrected", () => {
    const dead: CachedEntry = { ...makeTemplate("gone"), _deletedAt: 1_700_000_500_000 };
    storage.seed(MEAL_TEMPLATES_KEY, [makeTemplate("a"), dead]);

    saveTemplates([makeTemplate("a"), makeTemplate("new")]);

    const stored = storage.peekJson<CachedEntry[]>(MEAL_TEMPLATES_KEY) ?? [];
    expect(stored.map((e) => e.id).sort()).toEqual(["a", "gone", "new"]);
    expect(stored.find((e) => e.id === "gone")?._deletedAt).toBe(1_700_000_500_000);
  });

  it("saveTemplates drops a tombstone whose id came back as a live entry", () => {
    const dead: CachedEntry = { ...makeTemplate("a"), _deletedAt: 1_700_000_500_000 };
    storage.seed(MEAL_TEMPLATES_KEY, [dead]);

    saveTemplates([makeTemplate("a")]);

    const stored = storage.peekJson<CachedEntry[]>(MEAL_TEMPLATES_KEY) ?? [];
    expect(stored).toHaveLength(1);
    expect(stored[0]._deletedAt).toBeUndefined();
  });
});

describe("validation drops corrupt entries without taking the good ones with them", () => {
  it("keeps valid templates and drops malformed ones", () => {
    storage.seed(MEAL_TEMPLATES_KEY, [
      makeTemplate("good"),
      { id: "no-items", name: "x", createdAt: 1, updatedAt: 1, items: [], schemaVersion: 1 },
      { id: "bad-qty", name: "x", createdAt: 1, updatedAt: 1, schemaVersion: 1,
        items: [{ food: { name: "Rice", cal: 130 }, qty: 0, unit: "g" }] },
      { id: "bad-unit", name: "x", createdAt: 1, updatedAt: 1, schemaVersion: 1,
        items: [{ food: { name: "Rice", cal: 130 }, qty: 100, unit: "cups" }] },
      { name: "no-id", createdAt: 1, updatedAt: 1, schemaVersion: 1, items: [] },
    ]);

    expect(loadTemplates()?.map((t) => t.id)).toEqual(["good"]);
  });

  it("treats a non-array payload as empty rather than crashing", () => {
    storage.seed(MEAL_TEMPLATES_KEY, { not: "an array" });
    expect(loadCachedTemplates()).toEqual([]);
  });
});

describe("mergeTemplates — a local delete must not be undone by a stale cloud copy", () => {
  it("a tombstone newer than the cloud copy wins", () => {
    const cloud = [makeTemplate("a", { updatedAt: 1_000 })];
    const local: CachedEntry[] = [{ ...makeTemplate("a", { updatedAt: 1_000 }), _deletedAt: 2_000 }];

    expect(mergeTemplates(cloud, local)).toEqual([]);
  });

  it("a cloud edit newer than the tombstone resurrects the template", () => {
    const cloud = [makeTemplate("a", { updatedAt: 3_000, name: "Edited elsewhere" })];
    const local: CachedEntry[] = [{ ...makeTemplate("a", { updatedAt: 1_000 }), _deletedAt: 2_000 }];

    expect(mergeTemplates(cloud, local).map((t) => t.name)).toEqual(["Edited elsewhere"]);
  });

  it("the newer updatedAt wins for the same id", () => {
    const cloud = [makeTemplate("a", { updatedAt: 5_000, name: "cloud" })];
    const local: CachedEntry[] = [makeTemplate("a", { updatedAt: 9_000, name: "local" })];

    expect(mergeTemplates(cloud, local).map((t) => t.name)).toEqual(["local"]);
  });

  it("different ids union, sorted by createdAt", () => {
    const cloud = [makeTemplate("b", { createdAt: 2_000 })];
    const local: CachedEntry[] = [makeTemplate("a", { createdAt: 1_000 })];

    expect(mergeTemplates(cloud, local).map((t) => t.id)).toEqual(["a", "b"]);
  });
});

describe("safeSetItem integration — write failures report via storage failure handler", () => {
  it("saveTemplates reports write failure when storage.failure is write", () => {
    storage.seed(MEAL_TEMPLATES_KEY, []);
    storage.failure = "write";
    const handler = vi.fn();
    setStorageFailureHandler(handler);
    try {
      saveTemplates([makeTemplate("a")]);
      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith(MEAL_TEMPLATES_KEY, expect.anything());
    } finally {
      setStorageFailureHandler(null);
    }
  });
});

