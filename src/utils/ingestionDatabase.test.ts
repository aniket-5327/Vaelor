import { describe, it, expect } from "vitest";
import { NI_DATABASE } from "./niDatabase";

describe("Ingested NI_DATABASE Validation Suite", () => {
  it("contains more than 13,000 food records", () => {
    expect(NI_DATABASE.length).toBeGreaterThan(13000);
  });

  it("ensures every record contains valid required NIFood fields", () => {
    for (const food of NI_DATABASE) {
      expect(food.name).toBeTruthy();
      expect(typeof food.name).toBe("string");
      expect(typeof food.cal).toBe("number");
      expect(typeof food.pro).toBe("number");
      expect(typeof food.carb).toBe("number");
      expect(typeof food.fat).toBe("number");
      expect(typeof food.category).toBe("string");

      expect(food.cal).toBeGreaterThanOrEqual(0);
      expect(food.cal).toBeLessThanOrEqual(950);
      expect(food.pro).toBeGreaterThanOrEqual(0);
      expect(food.carb).toBeGreaterThanOrEqual(0);
      expect(food.fat).toBeGreaterThanOrEqual(0);

      const macroSum = food.pro + food.carb + food.fat;
      expect(macroSum).toBeLessThanOrEqual(100.5);
    }
  });

  it("verifies Indian staple foods are retained and searchable", () => {
    const paneer = NI_DATABASE.find((f) => f.name.toLowerCase().includes("paneer"));
    const chickenBiryani = NI_DATABASE.find((f) => f.name.toLowerCase().includes("chicken biryani"));
    const roti = NI_DATABASE.find((f) => f.name.toLowerCase().includes("roti"));

    expect(paneer).toBeDefined();
    expect(chickenBiryani).toBeDefined();
    expect(roti).toBeDefined();
  });
});
