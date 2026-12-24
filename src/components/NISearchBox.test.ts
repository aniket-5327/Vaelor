import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FOOD_SEARCH_CONTAINMENT_ACTIVE,
  loadTier2ForTokens,
  loadTier2Shard,
  searchFoods,
  searchFoodsAsync,
  shouldQueryTier2,
  mergeAndDeduplicateFoods,
  normalizeSearchText,
  compactSearchText,
  getLevenshteinDistance
} from "../utils/foodSearch";
import { NISearchBox, NISearchEmptyState } from "./NISearchBox";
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
      const dominoResults = searchFoods("domino-pizza");
      expect(dominoResults.length).toBeGreaterThan(0);
      expect(dominoResults.some(r => r.name.toLowerCase().includes("domino"))).toBe(true);

      const pbResults = searchFoods("peanut-butter");
      expect(pbResults.length).toBeGreaterThan(0);
      expect(pbResults[0].name.toLowerCase()).toContain("peanut butter");

      // Hyphenated Indian dish matches verified USDA FNDDS CC0 biryani without surfacing held Native/OFF entries
      const biryaniResults = searchFoods("chicken-biryani");
      expect(biryaniResults.some(r => r.name === "Biryani with chicken")).toBe(true);
      expect(biryaniResults.some(r => r.name === "Chicken Biryani")).toBe(false);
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

    it("corrects 'spagetti' to spaghetti and keeps held Native 'biriyani' excluded while returning verified FNDDS biryanis", () => {
      const spagettiResults = searchFoods("spagetti");
      expect(spagettiResults.length).toBeGreaterThan(0);
      expect(spagettiResults.some(r => r.name.toLowerCase().includes("spaghetti") || r.name.toLowerCase().includes("pasta"))).toBe(true);

      const biriyaniResults = searchFoods("biriyani");
      expect(biriyaniResults.some(r => r.name === "Biryani with chicken")).toBe(true);
      expect(biriyaniResults.some(r => /chicken biryani/i.test(r.name))).toBe(false);
    });

    it("prevents false-positive noise on short queries <= 3 chars", () => {
      const eggResults = searchFoods("egg");
      expect(eggResults.length).toBeGreaterThan(0);
      expect(eggResults[0].name.toLowerCase().includes("egg")).toBe(true);
    });
  });

  describe("Group 3: Indian & Global Transliterations, Ghee, Poha Guard & Ambiguous Synonyms", () => {
    it("resolves transliterations mapped to verified USDA foods and blocks held IFCT/Native staples", () => {
      expect(searchFoods("chawal").some(r => r.name.toLowerCase().includes("rice"))).toBe(true);
      expect(searchFoods("aloo").some(r => r.name.toLowerCase().includes("potato"))).toBe(true);
      expect(searchFoods("anda").some(r => r.name.toLowerCase().includes("egg"))).toBe(true);
      expect(searchFoods("ghee").some(r => /clarified butter/i.test(r.name))).toBe(true);
      expect(searchFoods("arhar").some(r => r.name.toLowerCase().includes("pigeon pea"))).toBe(true);
      expect(searchFoods("gobhi").some(r => r.name.toLowerCase().includes("cauliflower"))).toBe(true);
      expect(searchFoods("doodhi").some(r => r.name.toLowerCase().includes("calabash"))).toBe(true);
      expect(searchFoods("arbi").some(r => r.name.toLowerCase().includes("taro"))).toBe(true);
      expect(searchFoods("bajra").some(r => r.name.toLowerCase().includes("millet"))).toBe(true);
      expect(searchFoods("cholam").some(r => r.name.toLowerCase().includes("sorghum"))).toBe(true);
      expect(searchFoods("cholai").some(r => r.name.toLowerCase().includes("amaranth"))).toBe(true);
      expect(searchFoods("bhindee").some(r => r.name.toLowerCase().includes("okra"))).toBe(true);
      expect(searchFoods("steamed rice").some(r => /rice/i.test(r.name))).toBe(true);

      // Provenance-held Indian-only dishes/ingredients return zero results, while "panner" resolves only FNDDS Palak Paneer (not held raw Paneer)
      const pannerResults = searchFoods("panner");
      expect(pannerResults.map(r => r.name)).toEqual(["Palak Paneer"]);
      expect(searchFoods("puchka")).toEqual([]);
      expect(searchFoods("dhokla")).toEqual([]);
    });

    it("prevents flattened-rice ('poha', 'beaten rice', 'rice flakes', 'aval', 'chira', 'chiura') from matching fruit Groundcherries", () => {
      for (const q of ["poha", "beaten rice", "rice flakes", "aval", "chira", "chiura"]) {
        const res = searchFoods(q);
        expect(res.some(r => /groundcherr|cape-gooseberr/i.test(r.name))).toBe(false);
        expect(res).toEqual([]);
      }
      // Searching literally by English botanical name still returns Groundcherries cleanly
      const fruitRes = searchFoods("groundcherries");
      expect(fruitRes.some(r => /groundcherr/i.test(r.name))).toBe(true);
    });

    it("maps dahi/curd to plain yogurt cleanly without soybean curd or chain substring collisions", () => {
      const dahi = searchFoods("dahi");
      expect(dahi.length).toBeGreaterThan(0);
      expect(dahi[0].name.toLowerCase()).toContain("yogurt");
      expect(dahi[0].name.toLowerCase()).toContain("plain");
      expect(dahi.some(r => /soybean curd|cottage cheese|pretzel/i.test(r.name))).toBe(false);

      const yogurt = searchFoods("yogurt");
      expect(yogurt.some(r => /soybean curd/i.test(r.name))).toBe(false);

      const curd = searchFoods("curd");
      expect(curd[0].name.toLowerCase()).toContain("yogurt");

      const chai = searchFoods("chai");
      expect(chai.some(r => /chai/i.test(r.name))).toBe(true);
      expect(chai.some(r => /pizza chain|pak-choi/i.test(r.name))).toBe(false);

      expect(searchFoods("raita")).toEqual([]);
    });

    it("resolves Western and Asian aliases (hummus, falafel, edamame)", () => {
      expect(searchFoods("humus").some(r => r.name.toLowerCase().includes("hummus"))).toBe(true);
      expect(searchFoods("felafel").some(r => r.name.toLowerCase().includes("falafel"))).toBe(true);
      expect(searchFoods("edamame").some(r => r.name.toLowerCase().includes("edamame"))).toBe(true);
      expect(searchFoods("tofu").some(r => r.name.toLowerCase().includes("tofu"))).toBe(true);
    });
  });

  describe("Group 4: Tiered Ranking Hierarchy", () => {
    it("ranks exact canonical match above prefix and fuzzy matches", () => {
      const cookedUsda = searchFoods("Chicken broiler or fryers breast (cooked)");
      expect(cookedUsda.length).toBeGreaterThan(0);
      expect(cookedUsda[0].name).toBe("Chicken broiler or fryers breast (cooked)");

      const rawUsda = searchFoods("Chicken breast boneless (raw)");
      expect(rawUsda.length).toBeGreaterThan(0);
      expect(rawUsda[0].name).toBe("Chicken breast boneless (raw)");

      const syntheticDb: NIFood[] = [
        { name: "Chicken Breast (cooked)", cal: 165, pro: 31, carb: 0, fat: 3.6, category: "Protein" },
        { name: "Chicken Breast Stuffed With Herbs", cal: 210, pro: 27, carb: 3, fat: 8.5, category: "Protein" }
      ];
      expect(searchFoods("Chicken Breast (cooked)", syntheticDb)[0].name).toBe("Chicken Breast (cooked)");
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
      const hasPureRice = topResults.some(
        n => n.includes("rice white") || n.includes("rice brown") || n.includes("wild rice")
      );
      expect(hasPureRice).toBe(true);

      const firstRiceCakeIdx = results.findIndex(r => r.name.toLowerCase().includes("rice cake"));
      const firstSimpleRiceIdx = results.findIndex(r => {
        const n = r.name.toLowerCase();
        return n.includes("rice white") || n.includes("rice brown");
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

  describe("Group 7: Tier 1 Core and Contained Tier 2 Search & Merging", () => {
    it("verifies Tier 1 Core Database contains strictly the 10,059 verified USDA CC0 records and empty Tier 2 containment", async () => {
      expect(FOOD_SEARCH_CONTAINMENT_ACTIVE).toBe(true);
      expect(NI_CORE_DATABASE.length).toBe(10059);
      expect(await loadTier2Shard("am")).toEqual([]);
      expect(await loadTier2ForTokens(["am", "pi", "in", "mu"])).toEqual([]);

      // Verify none of the held OFF/IFCT/INDB/Vaelor Native entries or excluded FNDDS Cheese, paneer artifact exist
      const heldSampleRe = /\b(?:amul|pintola|milky mist|mother dairy|tata sampann|muscle\s*blaze|india gate)\b|^paneer|^dhokla$|^chicken biryani$|^cheese, paneer$/i;
      expect(NI_CORE_DATABASE.some(f => heldSampleRe.test(f.name))).toBe(false);

      // Verify genuine USDA FNDDS South Asian dishes entered Tier 1 cleanly
      for (const expectedName of ["Bread, chappatti or roti", "Bread, naan", "Idli", "Dosa, plain", "Dal", "Samosa", "Palak Paneer"]) {
        expect(NI_CORE_DATABASE.some(f => f.name === expectedName)).toBe(true);
      }
    });

    it("performs synchronous Tier 1 search with instant execution", () => {
      const t0 = performance.now();
      const results = searchFoods("Chicken Breast");
      const elapsed = performance.now() - t0;

      expect(results.length).toBeGreaterThan(0);
      expect(elapsed).toBeLessThan(50); // Under 50ms (usually <3ms)
    });

    it("blocks held OFF items on async search while resolving USDA core items cleanly", async () => {
      const amulResults = await searchFoodsAsync("Amul");
      expect(amulResults).toEqual([]);

      const usdaAsync = await searchFoodsAsync("Peanut butter creamy");
      expect(usdaAsync.length).toBeGreaterThan(0);
      expect(usdaAsync[0].name).toBe("Peanut butter creamy");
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

  describe("Group 9: Provenance Containment & Verified USDA Search Utility", () => {
    it("blocks all provenance-held OFF Indian packaged brands in sync and async search", async () => {
      const heldBrandQueries = [
        "Pintola",
        "Milky Mist",
        "Milky Mist Skyr",
        "MTR",
        "iD Fresh",
        "Nandini",
        "Mother Dairy",
        "Tata Sampann",
        "Yoga Bar",
        "The Whole Truth",
        "Bikaji"
      ];
      for (const brand of heldBrandQueries) {
        expect(searchFoods(brand)).toEqual([]);
        expect(await searchFoodsAsync(brand)).toEqual([]);
      }
    }, 15000);

    it("preserves prefix and short-token search utility for ram, tea, egg, USDA categories, and excludes held records", async () => {
      const ramResults = await searchFoodsAsync("ram");
      expect(ramResults.length).toBeGreaterThanOrEqual(5);
      expect(ramResults.some(r => r.name.toLowerCase().includes("ramen"))).toBe(true);

      const teaResults = await searchFoodsAsync("tea");
      expect(teaResults.length).toBeGreaterThan(5);
      expect(teaResults[0].name.toLowerCase()).toContain("tea");

      expect(searchFoods("Paneer (low-sodium)")).toEqual([]);
      expect(searchFoods("Paneer, IFCT")).toEqual([]);
      expect(searchFoods("Ghee Rice")).toEqual([]);
      expect(searchFoods("Boiled rice (Uble chawal)")).toEqual([]);

      const dominos = await searchFoodsAsync("Domino's");
      expect(dominos.some(r => /pizza/i.test(r.name) && r.category === "Fast Food / Rest.")).toBe(true);
      expect(dominos.some(r => /pizza/i.test(r.name) && r.category === "Dairy")).toBe(false);

      const mcdonalds = await searchFoodsAsync("McDonald's");
      expect(mcdonalds.some(r => /cheeseburger|hamburger|quarter pounder|mcnugget/i.test(r.name) && r.category === "Fast Food / Rest.")).toBe(true);
      expect(mcdonalds.some(r => /cheeseburger|quarter pounder/i.test(r.name) && r.category === "Dairy")).toBe(false);
    });
  });

  describe("Group 8: Compacted Brand Matching, Relevance-Aware Tier 2 Gate & Re-Ranking", () => {
    it("enforces containment for held Indian brands while keeping compacted multi-word algorithm intact", async () => {
      expect(searchFoods("MuscleBlaze")).toEqual([]);
      expect(await searchFoodsAsync("MuscleBlaze")).toEqual([]);
      expect(await searchFoodsAsync("IndiaGate")).toEqual([]);
      expect(await searchFoodsAsync("ParleG")).toEqual([]);

      const syntheticCompactDb: NIFood[] = [
        { name: "Muscle Blaze - Biozyme whey protein", cal: 375, pro: 75, carb: 9, fat: 4, category: "Protein" },
        { name: "India Gate - Sella Basmati Rice", cal: 350, pro: 7, carb: 78, fat: 0.5, category: "Carbs" },
        { name: "Parle-G Glucose Biscuit", cal: 451, pro: 6.5, carb: 77.7, fat: 12.7, category: "Snacks" }
      ];
      expect(searchFoods("MuscleBlaze", syntheticCompactDb).map(f => f.name)).toEqual(["Muscle Blaze - Biozyme whey protein"]);
      expect(searchFoods("IndiaGate", syntheticCompactDb).map(f => f.name)).toEqual(["India Gate - Sella Basmati Rice"]);
      expect(searchFoods("ParleG", syntheticCompactDb).map(f => f.name)).toEqual(["Parle-G Glucose Biscuit"]);
    });

    it("guards compacted multi-word matching at MIN_COMPACT_COMPOUND_LENGTH = 4 (3 vs 4 chars) and avoids cross-word false positives", () => {
      const boundaryDb: NIFood[] = [
        { name: "La Vie Butter", cal: 717, pro: 0.9, carb: 0.1, fat: 81, category: "Dairy" },
        { name: "White Rice (cooked)", cal: 130, pro: 2.7, carb: 28, fat: 0.3, category: "Carbs" },
        { name: "Butter Ice Cream", cal: 250, pro: 3, carb: 25, fat: 15, category: "Dairy" },
        { name: "Masala Chai", cal: 95, pro: 2.5, carb: 14, fat: 3, category: "Beverages" },
        { name: "Mocha Iced Latte", cal: 140, pro: 4, carb: 20, fat: 4.5, category: "Beverages" }
      ];

      // Boundary guard: 3-char "lav" MUST NOT compact-match across "La" + "Vie", whereas 4-char "lavi" MUST match
      expect(searchFoods("lav", boundaryDb)).toEqual([]);
      expect(searchFoods("lavi", boundaryDb).map(r => r.name)).toEqual(["La Vie Butter"]);

      // Word-alignment guard: "rice" must not compact-match mid-word across "Butter Ice Cream", nor "chai" across "Mocha Iced Latte"
      expect(searchFoods("rice", boundaryDb).map(r => r.name)).toEqual(["White Rice (cooked)"]);
      expect(searchFoods("chai", boundaryDb).map(r => r.name)).toEqual(["Masala Chai"]);
    });

    it("keeps Amul and Pintola blocked under containment in sync and async search", async () => {
      const amulT1 = searchFoods("Amul");
      expect(amulT1).toEqual([]);
      expect(await searchFoodsAsync("Amul")).toEqual([]);

      const pintolaT1 = searchFoods("Pintola");
      expect(pintolaT1).toEqual([]);
      expect(await searchFoodsAsync("Pintola")).toEqual([]);
    });

    it("enforces TIER2_SUFFICIENT_STRONG_MATCHES = 15 boundary on unindexed queries while Tier 2 India routes are contained", () => {
      const mkSyntheticItems = (brand: string, count: number): NIFood[] =>
        Array.from({ length: count }, (_, i) => ({
          name: `${brand} Product ${i + 1}`,
          cal: 100,
          pro: 5,
          carb: 10,
          fat: 3,
          category: "Dairy"
        }));

      // Unindexed queries obey strict threshold gate around 15
      expect(shouldQueryTier2("ZyloSynthetic", mkSyntheticItems("ZyloSynthetic", 14))).toBe(true);
      expect(shouldQueryTier2("ZyloSynthetic", mkSyntheticItems("ZyloSynthetic", 15))).toBe(false);

      // With empty TIER2_TOKEN_SHARDS under containment, Tier 1 saturation skips Tier 2
      expect(shouldQueryTier2("Amul", mkSyntheticItems("Amul", 15))).toBe(false);
    });

    it("blocks held Tier 2 brands in live search while preserving mergeAndDeduplicateFoods ranking on synthetic pools", async () => {
      expect(await searchFoodsAsync("Milky Mist")).toEqual([]);
      expect(await searchFoodsAsync("Milky Mist Skyr")).toEqual([]);
      expect(await searchFoodsAsync("MyFitness")).toEqual([]);
      expect(await searchFoodsAsync("MTR")).toEqual([]);

      // Exact Tier 2 synthetic record suppresses and outranks fuzzy Tier 1 records when merged with query
      const pintolaT1Fuzzy: NIFood[] = [
        { name: "Pinto Beans (cooked)", cal: 143, pro: 9, carb: 26, fat: 0.7, category: "Carbs" },
        { name: "Pithla", cal: 110, pro: 5, carb: 12, fat: 4.5, category: "Indian" }
      ];
      const pintolaT2Exact: NIFood = {
        name: "Pintola - All Natural Peanut Butter",
        cal: 632,
        pro: 30,
        carb: 18,
        fat: 49,
        category: "Fats & Nuts"
      };
      const mergedPintola = mergeAndDeduplicateFoods(pintolaT1Fuzzy, [pintolaT2Exact], "Pintola");
      expect(mergedPintola[0].name).toBe("Pintola - All Natural Peanut Butter");
      expect(mergedPintola.some(r => r.name === "Pinto Beans (cooked)")).toBe(false);

      // Duplicate food with identical normalized name strictly keeps Tier 1 nutritional values
      const t1Dup: NIFood[] = [
        { name: "Chicken Breast (cooked)", cal: 165, pro: 31, carb: 0, fat: 3.6, category: "Protein" }
      ];
      const t2Dup: NIFood[] = [
        { name: "chicken breast (cooked)", cal: 199, pro: 25, carb: 0, fat: 8.0, category: "Protein" }
      ];
      const mergedDup = mergeAndDeduplicateFoods(t1Dup, t2Dup, "Chicken Breast");
      expect(mergedDup.length).toBe(1);
      expect(mergedDup[0].cal).toBe(165);
    });

    it("preserves fast paths and ranking for retained USDA staples while keeping raw IFCT/Native paneer held", async () => {
      const paneerSync = searchFoods("paneer");
      expect(paneerSync.map(r => r.name)).toEqual(["Palak Paneer"]);
      expect(paneerSync.some(r => /ifct|low-sodium|^cheese, paneer$/i.test(r.name))).toBe(false);
      expect((await searchFoodsAsync("paneer")).map(r => r.name)).toEqual(["Palak Paneer"]);

      const staples: Array<[string, RegExp]> = [
        ["Chicken Breast", /chicken.*breast/i],
        ["Eggs", /\beggs?\b/i],
        ["Rice", /rice (?:white|brown|long)/i],
        ["Oats", /^oats\b/i],
        ["Peanut butter", /^peanut butter/i]
      ];

      for (const [query, expectedTopRe] of staples) {
        const t0 = performance.now();
        const t1 = searchFoods(query);
        const syncElapsed = performance.now() - t0;

        expect(t1.length).toBeGreaterThan(0);
        expect(t1[0].name).toMatch(expectedTopRe);
        expect(syncElapsed).toBeLessThan(50);

        const asyncRes = await searchFoodsAsync(query);
        expect(asyncRes.length).toBe(t1.length);
        expect(asyncRes[0].name).toMatch(expectedTopRe);
      }
    });

    it("D7: does not let Fast Food / Rest. Tier 1 saturation block shouldQueryTier2 while keeping Tier 2 contained", async () => {
      const pizzaT1 = searchFoods("pizza");
      expect(pizzaT1.length).toBe(40);
      expect(shouldQueryTier2("pizza", pizzaT1)).toBe(true);

      const pizzaAsync = await searchFoodsAsync("pizza");
      expect(pizzaAsync.length).toBe(40);
      // With empty Tier 2 shards under containment, async search returns only the 40 Tier 1 USDA items
      const t1Names = new Set(pizzaT1.map(f => f.name));
      expect(pizzaAsync.every(f => t1Names.has(f.name))).toBe(true);

      // Synthetic QSR saturation check: 20 Fast Food / Rest. strong matches still permit Tier 2 eligibility check
      const qsrSaturated: NIFood[] = Array.from({ length: 20 }, (_, i) => ({
        name: `Chain Pizza ${i + 1}`,
        cal: 260,
        pro: 11,
        carb: 30,
        fat: 10,
        category: "Fast Food / Rest."
      }));
      expect(shouldQueryTier2("pizza", qsrSaturated)).toBe(true);
    });
  });

  describe("Group 10: Contained Tier 2 Brands, Regional USDA Mappings & Alias Normalization", () => {
    it("prevents provenance-held Indian packaged brands and dishes from surfacing in search", async () => {
      const heldQueries = [
        "khakhra",
        "Max Protein",
        "TWT",
        "twt protein bar",
        "MB whey",
        "gulab jamoon",
        "yogbar",
        "pintolla",
        "Haldiram",
        "Vadilal - Frozen Kantola",
        "Lays India's Magic Masala",
        "Parle G"
      ];
      for (const q of heldQueries) {
        expect(searchFoods(q)).toEqual([]);
        expect(await searchFoodsAsync(q)).toEqual([]);
      }
      // "briyani" transliterates to verified USDA FNDDS biryani entries only (no held Native/OFF records)
      const briyani = await searchFoodsAsync("briyani");
      expect(briyani.some(r => r.name === "Biryani with chicken")).toBe(true);
      expect(briyani.some(r => /homemade|amul|haldiram|mtr/i.test(r.name))).toBe(false);

      // Synthetic Indian phonetic typo recovery & apostrophe-twin normalized uniqueness regression tests
      const syntheticIndianDb: NIFood[] = [
        { name: "Kadhi Pakora", cal: 115, pro: 3.5, carb: 9.0, fat: 7.0, category: "Indian" },
        { name: "Khichdi (Moong Dal)", cal: 120, pro: 4.5, carb: 20.0, fat: 2.2, category: "Indian" },
        { name: "Lay's - India's Magic Masala", cal: 536, pro: 6.5, carb: 53.0, fat: 33.0, category: "Snacks" },
        { name: "Lays - Indias Magic Masala", cal: 530, pro: 6.0, carb: 52.0, fat: 32.0, category: "Snacks" },
      ];
      expect(searchFoods("kadi pakora", syntheticIndianDb).map(r => r.name)).toContain("Kadhi Pakora");
      expect(searchFoods("khichadi", syntheticIndianDb).map(r => r.name)).toContain("Khichdi (Moong Dal)");
      const dedupedLays = mergeAndDeduplicateFoods(
        [syntheticIndianDb[2]],
        [syntheticIndianDb[3]],
        "Lays Magic Masala"
      );
      expect(dedupedLays.map(r => r.name)).toEqual(["Lay's - India's Magic Masala"]);

      // USDA "Crackers rusk toast" is permitted, while held Britannia OFF rusks remain excluded
      const ruskAsync = await searchFoodsAsync("rusk");
      expect(ruskAsync.some(r => /britannia/i.test(r.name))).toBe(false);
    });

    it("resolves regional transliterations to verified USDA items without leaking held IFCT/INDB/Native names", async () => {
      expect(searchFoods("cholam").some(r => /sorghum/i.test(r.name))).toBe(true);
      expect(searchFoods("kambu").some(r => /millet/i.test(r.name))).toBe(true);
      expect(searchFoods("cholai").some(r => /amaranth/i.test(r.name))).toBe(true);
      expect(searchFoods("bhindee").some(r => /okra/i.test(r.name))).toBe(true);
      expect(searchFoods("arhar").some(r => /pigeon pea/i.test(r.name))).toBe(true);

      // Held IFCT/INDB/Native items themselves must remain absent (note USDA groundcherries carry unrelated "(cape-gooseberries or poha)")
      expect(searchFoods("beaten rice").some(r => r.name === "Rice, flakes")).toBe(false);
      expect(searchFoods("aval").some(r => r.name === "Rice, flakes")).toBe(false);
      expect(searchFoods("cholam").some(r => r.name === "Jowar")).toBe(false);
      expect(searchFoods("kambu").some(r => r.name === "Bajra")).toBe(false);
      expect(searchFoods("nachni")).toEqual([]);
      expect(searchFoods("kulthi")).toEqual([]);
      expect(searchFoods("jimikand")).toEqual([]);

      // Synthetic bare-brand demotion & apostrophe deduplication checks preserve Phase B logic
      const syntheticBrandPool: NIFood[] = [
        { name: "Amul", cal: 200, pro: 5, carb: 20, fat: 10, category: "Dairy" },
        { name: "Amul - Gold Milk", cal: 62, pro: 3, carb: 5, fat: 4.5, category: "Dairy" },
        { name: "Amul - Cheese Slices", cal: 310, pro: 20, carb: 2, fat: 25, category: "Dairy" }
      ];
      const rankedBrand = searchFoods("Amul", syntheticBrandPool);
      expect(rankedBrand[0].name).not.toBe("Amul");
    });
  });

  describe("Group 11: USDA Top-10 Ranking, Inverted Brand Demotion Guard, Sanitized Aliases & Cosmetic Folding", () => {
    it("ranks USDA Peanut butter items first and protects canonical items against inverted Food - Brand collisions in synthetic merge", async () => {
      const peanutButter = await searchFoodsAsync("peanut butter");
      expect(peanutButter.length).toBeGreaterThan(0);
      expect(["Peanut butter", "Peanut butter creamy"]).toContain(peanutButter[0].name);
      expect(peanutButter.slice(0, 3).some(r => r.name === "Peanut butter creamy")).toBe(true);
      expect(peanutButter.some(r => /pintola|alpino|myfitness/i.test(r.name))).toBe(false);

      // Algorithmic check: inverted "<Food> - <Brand>" entries must not demote canonical "Peanut Butter"
      const syntheticInverted: NIFood[] = [
        { name: "Peanut Butter", cal: 588, pro: 25, carb: 20, fat: 50, category: "Fats & Nuts" },
        { name: "Crown - Peanut Butter", cal: 600, pro: 24, carb: 18, fat: 52, category: "Fats & Nuts" },
        { name: "Pintola - Peanut Butter", cal: 632, pro: 30, carb: 18, fat: 49, category: "Fats & Nuts" },
        { name: "Peanut Butter - Creamy Brand", cal: 590, pro: 23, carb: 19, fat: 50, category: "Fats & Nuts" }
      ];
      const ranked = searchFoods("peanut butter", syntheticInverted);
      expect(ranked[0].name).toBe("Peanut Butter");

      // Brand queries still demote bare brand placeholders cleanly
      const syntheticBareBrand: NIFood[] = [
        { name: "Muscle Blaze", cal: 370, pro: 70, carb: 10, fat: 5, category: "Protein" },
        { name: "Muscle Blaze - Biozyme Whey", cal: 375, pro: 75, carb: 9, fat: 4, category: "Protein" },
        { name: "Muscle Blaze - Raw Whey Isolate", cal: 360, pro: 85, carb: 3, fat: 1, category: "Protein" }
      ];
      expect(searchFoods("MuscleBlaze", syntheticBareBrand)[0].name).not.toBe("Muscle Blaze");
    });

    it("surfaces verified USDA records for protein bar, cookies, chocolate, and whey without held OFF brands", async () => {
      const proteinBar = await searchFoodsAsync("protein bar");
      expect(proteinBar.length).toBeGreaterThan(0);
      expect(proteinBar.some(r => /protein bar/i.test(r.name))).toBe(true);
      expect(proteinBar.some(r => /the\s*whole\s*truth|yoga\s*bar|rite\s*bite/i.test(r.name))).toBe(false);

      const cookies = await searchFoodsAsync("cookies");
      expect(cookies.length).toBeGreaterThan(10);
      expect(cookies.some(r => /cookie/i.test(r.name))).toBe(true);
      expect(cookies.some(r => /hide\s*&?\s*seek|dark\s*fantasy|unibic/i.test(r.name))).toBe(false);

      const chocolate = await searchFoodsAsync("chocolate");
      expect(chocolate.length).toBeGreaterThan(10);
      expect(chocolate.some(r => /chocolate/i.test(r.name))).toBe(true);
      expect(chocolate.some(r => /amul|cadbury|bournville/i.test(r.name))).toBe(false);

      const whey = await searchFoodsAsync("whey");
      expect(whey.length).toBeGreaterThan(0);
      expect(whey.some(r => /whey protein powder isolate/i.test(r.name))).toBe(true);
      expect(whey.some(r => /muscle\s*blaze|avvatar|nakpro|yogabar|the\s*whole\s*truth/i.test(r.name))).toBe(false);
    });

    it("eliminates corrupted alias leakage on oats, lauki, toor, arbi, and kakrol under USDA containment", async () => {
      const oatsTop10 = (await searchFoodsAsync("oats")).slice(0, 10).map(r => r.name);
      expect(oatsTop10[0]).toMatch(/^Oats\b/i);
      expect(oatsTop10).not.toContain("Wheat flour, refined");
      expect(searchFoods("oats").slice(0, 10).map(r => r.name)).not.toContain("Wheat flour, refined");

      const laukiTop10 = (await searchFoodsAsync("lauki")).slice(0, 10).map(r => r.name);
      expect(laukiTop10.length).toBeGreaterThan(0);
      expect(laukiTop10.some(n => /calabash/i.test(n))).toBe(true);
      expect(laukiTop10).not.toContain("Bitter gourd, jagged, teeth ridges, short");

      const toorTop10 = (await searchFoodsAsync("toor")).slice(0, 10).map(r => r.name);
      expect(toorTop10).not.toContain("Rajmah, black");
      expect(toorTop10.some(n => /pigeon\s*pea/i.test(n))).toBe(true);

      const arbiTop5 = (await searchFoodsAsync("arbi")).slice(0, 5).map(r => r.name);
      expect(arbiTop5.length).toBeGreaterThan(0);
      expect(arbiTop5.some(n => /^Taro/i.test(n))).toBe(true);
      expect(arbiTop5.every(n => !/condivongola|bacalao|colocasia/i.test(n))).toBe(true);

      // Held OFF kakrol item must stay absent
      expect(await searchFoodsAsync("kakrol")).toEqual([]);
      expect(await searchFoodsAsync("kantola")).toEqual([]);
    });

    it("folds nutritionally compatible cosmetic variants without merging distinct SKUs", () => {
      const t1Cosmetic: NIFood[] = [
        { name: "Parle - G", cal: 451, pro: 6.5, carb: 77.7, fat: 12.7, category: "Snacks" },
        { name: "Parle -G (800g)", cal: 451, pro: 6.5, carb: 77.7, fat: 12.7, category: "Snacks" }
      ];
      const folded = mergeAndDeduplicateFoods(t1Cosmetic, [], "Parle G");
      expect(folded.map(f => f.name)).toEqual(["Parle - G"]);

      const distinctMacros: NIFood[] = [
        { name: "Amul Cheese Slice", cal: 311, pro: 20, carb: 1.5, fat: 25, category: "Dairy" },
        { name: "Amul - Cheese slices", cal: 280, pro: 16, carb: 6.0, fat: 21, category: "Dairy" }
      ];
      const preserved = mergeAndDeduplicateFoods(distinctMacros, [], "Amul Cheese slices");
      expect(preserved.map(f => f.name)).toEqual(["Amul Cheese Slice", "Amul - Cheese slices"]);
    });
  });

  describe("Group 12: Lightweight DOM Rendering & Manual Entry Fallback", () => {
    it("renders search input placeholder and usable empty-state manual entry fallback CTA", () => {
      const searchHtml = renderToStaticMarkup(
        React.createElement(NISearchBox, {
          onSelect: () => {},
          niSelected: null,
          onSearchActiveChange: () => {},
          niSearchRef: { current: null },
        })
      );
      expect(searchHtml).toContain("<input");
      expect(searchHtml).toContain("Search food (e.g. Chicken Breast)");

      const emptyHtml = renderToStaticMarkup(
        React.createElement(NISearchEmptyState, {
          query: "poha",
          onManualEntry: () => {},
        })
      );
      expect(emptyHtml).toContain("No verified USDA foods matched");
      expect(emptyHtml).toContain("poha");
      expect(emptyHtml).toContain("Enter manually");
      expect(emptyHtml).toContain("<button");
    });
  });
});
