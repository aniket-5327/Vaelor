import { describe, it, expect } from "vitest";
import { NI_DATABASE } from "./niDatabase";

describe("Ingested NI_DATABASE Validation Suite", () => {
  it("contains more than 13,000 food records", () => {
    expect(NI_DATABASE.length).toBeGreaterThan(13000);
  });

  it("ensures every record contains valid required NIFood fields", () => {
    for (const food of NI_DATABASE) {
      if (
        !food.name ||
        typeof food.name !== "string" ||
        typeof food.cal !== "number" ||
        typeof food.pro !== "number" ||
        typeof food.carb !== "number" ||
        typeof food.fat !== "number" ||
        typeof food.category !== "string" ||
        food.cal < 0 ||
        food.cal > 950 ||
        food.pro < 0 ||
        food.carb < 0 ||
        food.fat < 0 ||
        food.pro + food.carb + food.fat > 100.5
      ) {
        throw new Error(`Invalid NIFood record encountered: ${JSON.stringify(food)}`);
      }
    }
    expect(true).toBe(true);
  }, 60000);

  it("verifies Indian staple foods are retained and searchable", () => {
    const paneer = NI_DATABASE.find((f) => f.name.toLowerCase().includes("paneer"));
    const chickenBiryani = NI_DATABASE.find((f) => f.name.toLowerCase().includes("chicken biryani"));
    const roti = NI_DATABASE.find((f) => f.name.toLowerCase().includes("roti"));

    expect(paneer).toBeDefined();
    expect(chickenBiryani).toBeDefined();
    expect(roti).toBeDefined();
  });
});
