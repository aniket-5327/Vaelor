import { describe, it, expect } from "vitest";
import {
  searchFoods,
  searchFoodsAsync,
  mergeAndDeduplicateFoods,
  normalizeSearchText,
  compactSearchText,
  getLevenshteinDistance
} from "../utils/foodSearch";
import { NI_CORE_DATABASE } from "../utils/niDatabase";
import { NIFood } from "../types";

describe("NISearchBox & FoodSearch Normalization and Ranking Test Suite", () => {
  describe("Group 1: Normalization & Punctuation Invariance", () => {
    it("normalizes Domino's across capitalization, apostrophe variations, and spaces", () => {
      const inputs = [
        "Domino's",
        "DOMINO'S",
        "Dominos",
        "domino’s",
        "domino`s",
        "DOMINOS",
        "  domino's  "
      ];

      const expected = "dominos";
      for (const input of inputs) {
        expect(normalizeSearchText(input)).toBe(expected);
        expect(compactSearchText(input)).toBe(expected);
      }
    });

    it("normalizes hyphens and dashes into spaces to preserve word boundaries", () => {
      expect(normalizeSearchText("chicken-biryani")).toBe("chicken biryani");
      expect(normalizeSearchText("domino-pizza")).toBe("domino pizza");
      expect(normalizeSearchText("coca-cola")).toBe("coca cola");
      expect(normalizeSearchText("low-fat-milk")).toBe("low fat milk");
      expect(normalizeSearchText("gluten-free")).toBe("gluten free");
      expect(compactSearchText("chicken-biryani")).toBe("chickenbiryani");
      expect(compactSearchText("domino-pizza")).toBe("dominopizza");
    });

    it("handles complex punctuation and diacritics removal", () => {
      expect(normalizeSearchText("Crème Brûlée!")).toBe("creme brulee");
      expect(normalizeSearchText("Ben & Jerry's - Ice-Cream (Vanilla)...")).toBe("ben jerrys ice cream vanilla");
      expect(normalizeSearchText("Chicken / Paneer (cooked, 100g)")).toBe("chicken paneer cooked 100g");
    });

    it("resolves hyphenated queries in searchFoods", () => {
      const biryaniResults = searchFoods("chicken-biryani");
      expect(biryaniResults.length).toBeGreaterThan(0);
      expect(biryaniResults[0].name.toLowerCase()).toContain("biryani");

      const dominoResults = searchFoods("domino-pizza");
      expect(dominoResults.length).toBeGreaterThan(0);
      expect(dominoResults.some(r => r.name.toLowerCase().includes("domino"))).toBe(true);
    });
  });

  describe("Group 2: Controlled Typo Tolerance & Fuzzy Matching", () => {
    it("corrects 'piza' and 'pizaa' to pizza", () => {
      const pizaResults = searchFoods("piza");
      expect(pizaResults.length).toBeGreaterThan(0);
      expect(pizaResults.some(r => r.name.toLowerCase().includes("pizza"))).toBe(true);

      const pizaaResults = searchFoods("pizaa");
      expect(pizaaResults.length).toBeGreaterThan(0);
      expect(pizaaResults.some(r => r.name.toLowerCase().includes("pizza"))).toBe(true);
    });

    it("corrects 'chiken' and 'chikn' to chicken", () => {
      const chikenResults = searchFoods("chiken");
      expect(chikenResults.length).toBeGreaterThan(0);
      expect(chikenResults.some(r => r.name.toLowerCase().includes("chicken"))).toBe(true);

      const chiknResults = searchFoods("chikn");
      expect(chiknResults.length).toBeGreaterThan(0);
      expect(chiknResults.some(r => r.name.toLowerCase().includes("chicken"))).toBe(true);
    });

    it("corrects 'biriyani' and 'spagetti'", () => {
      const biriyaniResults = searchFoods("biriyani");
      expect(biriyaniResults.length).toBeGreaterThan(0);
      expect(biriyaniResults.some(r => r.name.toLowerCase().includes("biryani"))).toBe(true);

      const spagettiResults = searchFoods("spagetti");
      expect(spagettiResults.length).toBeGreaterThan(0);
      expect(spagettiResults.some(r => r.name.toLowerCase().includes("spaghetti") || r.name.toLowerCase().includes("pasta"))).toBe(true);
    });

    it("prevents false-positive noise on short queries <= 3 chars", () => {
      const eggResults = searchFoods("egg");
      expect(eggResults.length).toBeGreaterThan(0);
      expect(eggResults[0].name.toLowerCase().includes("egg")).toBe(true);
    });
  });

  describe("Group 3: Indian & Global Transliterations and Aliases", () => {
    it("resolves Indian staples and transliterations", () => {
      expect(searchFoods("panner").some(r => r.name.toLowerCase().includes("paneer"))).toBe(true);
      expect(searchFoods("chawal").some(r => r.name.toLowerCase().includes("rice"))).toBe(true);
      expect(searchFoods("aloo").some(r => r.name.toLowerCase().includes("potato"))).toBe(true);
      expect(searchFoods("anda").some(r => r.name.toLowerCase().includes("egg"))).toBe(true);
      expect(searchFoods("dahi").some(r => r.name.toLowerCase().includes("curd") || r.name.toLowerCase().includes("dahi") || r.name.toLowerCase().includes("yogurt"))).toBe(true);
      expect(searchFoods("sambhar").some(r => r.name.toLowerCase().includes("sambar"))).toBe(true);
      expect(searchFoods("ghee").some(r => r.name.toLowerCase().includes("ghee") || r.name.toLowerCase().includes("butter"))).toBe(true);
    });

    it("resolves Western and Asian aliases (hummus, falafel, edamame)", () => {
      expect(searchFoods("humus").some(r => r.name.toLowerCase().includes("hummus"))).toBe(true);
      expect(searchFoods("shawerma").some(r => r.name.toLowerCase().includes("shawarma"))).toBe(true);
      expect(searchFoods("tofu").some(r => r.name.toLowerCase().includes("tofu"))).toBe(true);
    });
  });

  describe("Group 4: Tiered Ranking Hierarchy", () => {
    it("ranks exact canonical match above prefix and fuzzy matches", () => {
      const results = searchFoods("Chicken Breast (cooked)");
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].name).toBe("Chicken Breast (cooked)");
    });

    it("ranks primary eggs above eggplant and composite products", () => {
      const results = searchFoods("egg");
      expect(results.length).toBeGreaterThan(0);
      const topThreeNames = results.slice(0, 3).map(r => r.name.toLowerCase());
      const hasEggInTop = topThreeNames.some(name => name.includes("egg") && !name.includes("eggplant"));
      expect(hasEggInTop).toBe(true);

      const firstEggplantIdx = results.findIndex(r => r.name.toLowerCase().includes("eggplant"));
      const firstEggIdx = results.findIndex(r => r.name.toLowerCase().includes("egg") && !r.name.toLowerCase().includes("eggplant"));
      if (firstEggplantIdx !== -1 && firstEggIdx !== -1) {
        expect(firstEggIdx).toBeLessThan(firstEggplantIdx);
      }
    });

    it("ranks pure rice above rice cakes", () => {
      const results = searchFoods("rice");
      expect(results.length).toBeGreaterThan(0);
      const topResults = results.slice(0, 4).map(r => r.name.toLowerCase());
      const hasPureRice = topResults.some(n => n.includes("white rice") || n.includes("brown rice") || n.includes("basmati rice") || n === "rice");
      expect(hasPureRice).toBe(true);

      const firstRiceCakeIdx = results.findIndex(r => r.name.toLowerCase().includes("rice cake"));
      const firstSimpleRiceIdx = results.findIndex(r => {
        const n = r.name.toLowerCase();
        return n.includes("white rice") || n.includes("brown rice") || n.includes("rice");
      });
      if (firstRiceCakeIdx !== -1 && firstSimpleRiceIdx !== -1) {
        expect(firstSimpleRiceIdx).toBeLessThan(firstRiceCakeIdx);
      }
    });
  });

  describe("Group 5: Raw vs Cooked Preparation-State Preservation", () => {
    it("preserves raw vs cooked distinctions in search results", () => {
      const cookedResults = searchFoods("Chicken Breast (cooked)");
      expect(cookedResults.some(r => r.name.toLowerCase().includes("cooked"))).toBe(true);

      const chickenResults = searchFoods("Chicken");
      expect(chickenResults.length).toBeGreaterThan(0);
      const hasCooked = chickenResults.some(r => r.name.toLowerCase().includes("cooked"));
      expect(hasCooked).toBe(true);
    });
  });

  describe("Group 6: Algorithmic Verification", () => {
    it("calculates Levenshtein distance accurately", () => {
      expect(getLevenshteinDistance("pizza", "piza")).toBe(1);
      expect(getLevenshteinDistance("pizza", "pizaa")).toBe(1);
      expect(getLevenshteinDistance("chicken", "chiken")).toBe(1);
      expect(getLevenshteinDistance("biryani", "biryani")).toBe(0);
      expect(getLevenshteinDistance("apple", "banana")).toBe(5);
    });
  });

  describe("Group 7: Tier 1 Core and Tier 2 Asynchronous Search & Merging", () => {
    it("verifies Tier 1 Core Database contains 15,000 foundational records", () => {
      expect(NI_CORE_DATABASE.length).toBe(15000);
    });

    it("performs synchronous Tier 1 search with instant execution", () => {
      const t0 = performance.now();
      const results = searchFoods("Chicken Breast");
      const elapsed = performance.now() - t0;

      expect(results.length).toBeGreaterThan(0);
      expect(elapsed).toBeLessThan(50); // Under 50ms (usually <3ms)
    });

    it("performs asynchronous search and returns merged results for extended items", async () => {
      const asyncResults = await searchFoodsAsync("Amul");
      expect(asyncResults.length).toBeGreaterThan(0);
      expect(asyncResults.some(r => r.name.toLowerCase().includes("amul"))).toBe(true);
    });

    it("suppresses duplicates and strictly preserves Tier 1 canonical records", () => {
      const tier1Mock: NIFood[] = [
        { name: "Chicken Breast (cooked)", cal: 165, pro: 31, carb: 0, fat: 3.6, category: "Protein" }
      ];
      const tier2Mock: NIFood[] = [
        { name: "chicken breast (cooked)", cal: 170, pro: 30, carb: 0, fat: 4.0, category: "Protein" },
        { name: "Chicken Breast Stuffed With Cheese", cal: 240, pro: 28, carb: 2, fat: 12.0, category: "Protein" }
      ];

      const merged = mergeAndDeduplicateFoods(tier1Mock, tier2Mock);
      expect(merged.length).toBe(2);
      expect(merged[0].cal).toBe(165); // Canonical Tier 1 item retained
      expect(merged[1].name).toBe("Chicken Breast Stuffed With Cheese");
    });
  });
});
