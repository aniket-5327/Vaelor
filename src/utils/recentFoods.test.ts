/**
 * Recent foods — the same "never write from a failed read" rule as templates,
 * on a smaller surface. `saveRecentFood` rebuilds the whole list from what it
 * just loaded, so a loader that returned `[]` on failure would let one log
 * action erase the user's entire recents list.
 *
 * Lower stakes than templates (recents are a convenience, not user-authored
 * data), but the failure is identical in shape, and it is one line of code away
 * from being reintroduced by anyone who "simplifies" the null check away.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLocalStorage, installFakeLocalStorage } from "../test/fakeLocalStorage";
import { NIFood } from "../types";
import { RECENT_FOODS_KEY, RecentFoodEntry, loadRecentFoods, saveRecentFood } from "./recentFoods";

let storage: FakeLocalStorage;

const food = (name: string): NIFood => ({
  name,
  cal: 130,
  pro: 2.7,
  carb: 28,
  fat: 0.3,
  category: "Indian",
});

const entry = (name: string): RecentFoodEntry => ({
  food: food(name),
  lastQty: 100,
  lastUnit: "g",
});

beforeEach(() => {
  storage = installFakeLocalStorage();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("loadRecentFoods", () => {
  it("returns [] when nothing has been logged yet", () => {
    expect(loadRecentFoods()).toEqual([]);
  });

  it("returns null when storage is unreadable", () => {
    storage.failure = "read";
    expect(loadRecentFoods()).toBeNull();
  });

  it("returns null when the payload is corrupt", () => {
    storage.seed(RECENT_FOODS_KEY, "not json");
    expect(loadRecentFoods()).toBeNull();
  });

  it("drops malformed entries and keeps the rest", () => {
    storage.seed(RECENT_FOODS_KEY, [
      entry("Rice"),
      { food: { name: "Broken" }, lastQty: 100, lastUnit: "g" },  // no cal/pro
      { lastQty: 100, lastUnit: "g" },                             // no food
      null,
    ]);

    expect(loadRecentFoods()?.map((e) => e.food.name)).toEqual(["Rice"]);
  });
});

describe("saveRecentFood", () => {
  it("attempts no write when the existing list could not be read", () => {
    storage.seed(RECENT_FOODS_KEY, [entry("Rice"), entry("Dal")]);
    storage.failure = "read";

    saveRecentFood(food("Paneer"), 150, "g");

    expect(storage.writesTo(RECENT_FOODS_KEY)).toBe(0);
  });

  it("puts the newest food first", () => {
    storage.seed(RECENT_FOODS_KEY, [entry("Rice")]);

    saveRecentFood(food("Paneer"), 150, "g");

    expect(storage.peekJson<RecentFoodEntry[]>(RECENT_FOODS_KEY)?.map((e) => e.food.name))
      .toEqual(["Paneer", "Rice"]);
  });

  it("moves a re-logged food to the front instead of duplicating it", () => {
    storage.seed(RECENT_FOODS_KEY, [entry("Rice"), entry("Dal")]);

    saveRecentFood(food("Dal"), 200, "g");

    const stored = storage.peekJson<RecentFoodEntry[]>(RECENT_FOODS_KEY) ?? [];
    expect(stored.map((e) => e.food.name)).toEqual(["Dal", "Rice"]);
    expect(stored[0].lastQty).toBe(200);
  });

  it("keeps only the 10 most recent", () => {
    storage.seed(RECENT_FOODS_KEY, Array.from({ length: 10 }, (_, i) => entry(`Food ${i}`)));

    saveRecentFood(food("Newest"), 100, "g");

    const stored = storage.peekJson<RecentFoodEntry[]>(RECENT_FOODS_KEY) ?? [];
    expect(stored).toHaveLength(10);
    expect(stored[0].food.name).toBe("Newest");
    expect(stored.some((e) => e.food.name === "Food 9")).toBe(false);
  });
});
