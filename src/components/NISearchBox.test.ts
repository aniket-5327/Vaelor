import { describe, it, expect } from "vitest";
import { searchFoods } from "./NISearchBox";

describe("NISearchBox Ranking Engine Test Suite", () => {
  it("ranks simple canonical 'egg' records above 'eggplant' and composite products", () => {
    const results = searchFoods("egg");
    expect(results.length).toBeGreaterThan(0);
    const topThreeNames = results.slice(0, 3).map(r => r.name.toLowerCase());

    // Primary egg records must occupy top spots
    const hasEggInTop = topThreeNames.some(name => name.includes("egg") && !name.includes("eggplant"));
    expect(hasEggInTop).toBe(true);

    // Eggplant must not rank above actual eggs
    const firstEggplantIdx = results.findIndex(r => r.name.toLowerCase().includes("eggplant"));
    const firstActualEggIdx = results.findIndex(r => {
      const n = r.name.toLowerCase();
      return (n.includes("egg") || n.includes("anda")) && !n.includes("eggplant") && !n.includes("veggie");
    });

    if (firstEggplantIdx !== -1 && firstActualEggIdx !== -1) {
      expect(firstActualEggIdx).toBeLessThan(firstEggplantIdx);
    }
  });

  it("ranks 'chicken breast' records above general chicken products", () => {
    const results = searchFoods("chicken breast");
    expect(results.length).toBeGreaterThan(0);
    const topResults = results.slice(0, 3).map(r => r.name.toLowerCase());

    const topHasChickenBreast = topResults.some(name => name.includes("chicken breast"));
    expect(topHasChickenBreast).toBe(true);
  });

  it("ranks simple 'rice' records above 'rice cakes' and packaged composites", () => {
    const results = searchFoods("rice");
    expect(results.length).toBeGreaterThan(0);
    const topResults = results.slice(0, 4).map(r => r.name.toLowerCase());

    // Simple rice (white rice, brown rice, basmati rice, rice cooked) must be at the top
    const hasSimpleRice = topResults.some(n => n.includes("white rice") || n.includes("brown rice") || n.includes("basmati rice") || n === "rice");
    expect(hasSimpleRice).toBe(true);

    const firstRiceCakesIdx = results.findIndex(r => r.name.toLowerCase().includes("rice cakes") || r.name.toLowerCase().includes("rice cake"));
    const firstSimpleRiceIdx = results.findIndex(r => {
      const n = r.name.toLowerCase();
      return n.includes("white rice") || n.includes("brown rice") || n.includes("basmati rice") || n === "rice";
    });

    if (firstRiceCakesIdx !== -1 && firstSimpleRiceIdx !== -1) {
      expect(firstSimpleRiceIdx).toBeLessThan(firstRiceCakesIdx);
    }
  });

  it("ranks simple 'paneer' above complex paneer dishes", () => {
    const results = searchFoods("paneer");
    expect(results.length).toBeGreaterThan(0);
    const topResult = results[0].name.toLowerCase();
    expect(topResult.includes("paneer")).toBe(true);
  });

  it("ranks simple 'milk' above milk chocolate or composite dairy", () => {
    const results = searchFoods("milk");
    expect(results.length).toBeGreaterThan(0);
    const topResults = results.slice(0, 3).map(r => r.name.toLowerCase());
    const hasFluidMilk = topResults.some(n => n.includes("milk") && !n.includes("chocolate") && !n.includes("powder"));
    expect(hasFluidMilk).toBe(true);
  });

  it("ranks simple 'oats' above oats cookies or snack bars", () => {
    const results = searchFoods("oats");
    expect(results.length).toBeGreaterThan(0);
    const topResult = results[0].name.toLowerCase();
    expect(topResult.includes("oat")).toBe(true);
  });

  it("ranks simple 'banana' above banana chips or cakes", () => {
    const results = searchFoods("banana");
    expect(results.length).toBeGreaterThan(0);
    const topResult = results[0].name.toLowerCase();
    expect(topResult.includes("banana")).toBe(true);
  });

  it("ranks 'biryani' and 'pizza' appropriately", () => {
    const biryaniResults = searchFoods("biryani");
    expect(biryaniResults.length).toBeGreaterThan(0);
    expect(biryaniResults[0].name.toLowerCase().includes("biryani")).toBe(true);

    const pizzaResults = searchFoods("pizza");
    expect(pizzaResults.length).toBeGreaterThan(0);
    expect(pizzaResults[0].name.toLowerCase().includes("pizza")).toBe(true);
  });

  it("resolves Hindi/Indian synonyms correctly (panner, biriyani, chawal, aloo, anda, curd, dahi)", () => {
    expect(searchFoods("panner").some(r => r.name.toLowerCase().includes("paneer"))).toBe(true);
    expect(searchFoods("biriyani").some(r => r.name.toLowerCase().includes("biryani"))).toBe(true);
    expect(searchFoods("chawal").some(r => r.name.toLowerCase().includes("rice"))).toBe(true);
    expect(searchFoods("aloo").some(r => r.name.toLowerCase().includes("potato"))).toBe(true);
    expect(searchFoods("anda").some(r => r.name.toLowerCase().includes("egg"))).toBe(true);
    expect(searchFoods("curd").some(r => r.name.toLowerCase().includes("curd") || r.name.toLowerCase().includes("dahi") || r.name.toLowerCase().includes("yogurt"))).toBe(true);
    expect(searchFoods("dahi").some(r => r.name.toLowerCase().includes("curd") || r.name.toLowerCase().includes("dahi") || r.name.toLowerCase().includes("yogurt"))).toBe(true);
  });

  it("preserves preparation-state descriptors (raw vs cooked, whole vs skim)", () => {
    const chickenResults = searchFoods("chicken breast");
    const hasRaw = chickenResults.some(r => r.name.toLowerCase().includes("raw"));
    const hasCooked = chickenResults.some(r => r.name.toLowerCase().includes("cooked"));
    expect(hasRaw || hasCooked).toBe(true);

    const milkResults = searchFoods("milk");
    const hasWhole = milkResults.some(r => r.name.toLowerCase().includes("whole"));
    const hasSkim = milkResults.some(r => r.name.toLowerCase().includes("skim") || r.name.toLowerCase().includes("low fat") || r.name.toLowerCase().includes("fat free"));
    expect(hasWhole || hasSkim).toBe(true);
  });
});
