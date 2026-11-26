import { describe, it, expect } from "vitest";
import {
  searchFoods,
  searchFoodsAsync,
  shouldQueryTier2,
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
      expect(searchFoods("arhar").some(r => r.name.toLowerCase().includes("pigeon pea"))).toBe(true);
      expect(searchFoods("gobhi").some(r => r.name.toLowerCase().includes("cauliflower"))).toBe(true);
      expect(searchFoods("doodhi").some(r => r.name.toLowerCase().includes("bottle gourd"))).toBe(true);
      expect(searchFoods("puchka").some(r => r.name.toLowerCase().includes("pani puri"))).toBe(true);
      expect(searchFoods("ajwain").some(r => r.name.toLowerCase().includes("omum"))).toBe(true);
      expect(searchFoods("steamed rice").some(r => /rice|chawal/i.test(r.name))).toBe(true);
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

  describe("Group 9: Database Remediation, Contamination Guards & Indian Brand Precision", () => {
    it("eliminates fuzzy contamination across Pintola, Milky Mist, MTR, iD Fresh, Nandini, and Mother Dairy", async () => {
      const pintola = await searchFoodsAsync("Pintola");
      expect(pintola.length).toBe(4);
      expect(pintola.every(r => r.name.toLowerCase().startsWith("pintola"))).toBe(true);
      expect(pintola.some(r => /\bpinto\b|pithla/i.test(r.name))).toBe(false);

      const milkyMist = await searchFoodsAsync("Milky Mist");
      expect(milkyMist.length).toBe(1);
      expect(milkyMist[0].name).toBe("Milky Mist - Skyr High Protein Plain Yoghurt");

      const mtr = await searchFoodsAsync("MTR");
      expect(mtr.length).toBe(6);
      expect(mtr.some(r => /stormtrooper/i.test(r.name))).toBe(false);

      const idFresh = await searchFoodsAsync("iD Fresh");
      expect(idFresh.length).toBeGreaterThanOrEqual(1);
      expect(idFresh[0].name).toBe("iD Fresh - Protein Idly Ready Mix");
      expect(idFresh.some(r => /florida|slider|kidfresh/i.test(r.name))).toBe(false);

      const nandini = await searchFoodsAsync("Nandini");
      expect(nandini.length).toBeGreaterThanOrEqual(3);
      expect(nandini.every(r => r.name.toLowerCase().includes("nandini"))).toBe(true);

      const motherDairy = await searchFoodsAsync("Mother Dairy");
      expect(motherDairy.length).toBeGreaterThanOrEqual(5);
      expect(motherDairy.every(r => r.name.toLowerCase().includes("mother dairy"))).toBe(true);
    });

    it("returns verified Indian brand results for Tata Sampann, Yoga Bar, The Whole Truth, and Bikaji", async () => {
      const tata = await searchFoodsAsync("Tata Sampann");
      expect(tata.length).toBeGreaterThanOrEqual(3);
      expect(tata.every(r => r.name.toLowerCase().includes("tata sampann"))).toBe(true);

      const yoga = await searchFoodsAsync("Yoga Bar");
      expect(yoga.length).toBeGreaterThanOrEqual(3);
      expect(yoga.every(r => r.name.toLowerCase().includes("yoga bar"))).toBe(true);

      const twt = await searchFoodsAsync("The Whole Truth");
      expect(twt.length).toBeGreaterThanOrEqual(9);
      expect(twt.slice(0, 9).every(r => r.name.toLowerCase().startsWith("the whole truth"))).toBe(true);

      const bikaji = await searchFoodsAsync("Bikaji");
      expect(bikaji.length).toBeGreaterThanOrEqual(5);
      expect(bikaji.every(r => r.name.toLowerCase().includes("bikaji"))).toBe(true);
    });

    it("preserves prefix and short-token search utility for ram, tea, egg, and fixed categories", async () => {
      const ramResults = await searchFoodsAsync("ram");
      expect(ramResults.length).toBeGreaterThanOrEqual(5);
      expect(ramResults.some(r => r.name.toLowerCase().includes("ramen"))).toBe(true);

      const teaResults = await searchFoodsAsync("tea");
      expect(teaResults.length).toBeGreaterThan(5);
      expect(teaResults[0].name.toLowerCase()).toContain("tea");

      const paneerLow = searchFoods("Paneer (low-sodium)");
      expect(paneerLow.some(r => r.name === "Paneer (low-sodium)")).toBe(true);

      const dominos = await searchFoodsAsync("Domino's");
      expect(dominos.some(r => /pizza/i.test(r.name) && r.category === "Fast Food / Rest.")).toBe(true);
      expect(dominos.some(r => /pizza/i.test(r.name) && r.category === "Dairy")).toBe(false);

      const mcdonalds = await searchFoodsAsync("McDonald's");
      expect(mcdonalds.some(r => /cheeseburger|hamburger|quarter pounder|mcnugget/i.test(r.name) && r.category === "Fast Food / Rest.")).toBe(true);
      expect(mcdonalds.some(r => /cheeseburger|quarter pounder/i.test(r.name) && r.category === "Dairy")).toBe(false);
    });
  });

  describe("Group 8: Compacted Brand Matching, Relevance-Aware Tier 2 Gate & Re-Ranking", () => {
    it("matches whitespace-compacted brand queries like MuscleBlaze, IndiaGate, and ParleG", async () => {
      const mbSync = searchFoods("MuscleBlaze");
      expect(mbSync.length).toBe(1);
      expect(mbSync[0].name).toBe("Muscle Blaze - Biozyme whey protein");

      const mbAsync = await searchFoodsAsync("MuscleBlaze");
      expect(mbAsync.length).toBe(2);
      expect(mbAsync[0].name).toBe("Muscle Blaze - Biozyme whey protein");
      expect(mbAsync[1].name).toBe("Muscle Blaze - Whey Protein 90% isolated");

      const mbWheyAsync = await searchFoodsAsync("MuscleBlaze whey");
      expect(mbWheyAsync.length).toBe(2);
      expect(mbWheyAsync.map(r => r.name)).toContain("Muscle Blaze - Biozyme whey protein");

      const indiaGateAsync = await searchFoodsAsync("IndiaGate");
      expect(indiaGateAsync.length).toBe(10);
      expect(indiaGateAsync[0].name).toMatch(/india\s*gate/i);
      expect(indiaGateAsync.map(r => r.name)).toContain("India Gate - Sella Basmati Rice");
      expect(indiaGateAsync.map(r => r.name)).toContain("Indiagate - Basmati Rice");
      expect(indiaGateAsync.map(r => r.name)).toContain("India Gate Basmati Rice Premium");
      expect(indiaGateAsync.filter(r => /rice/i.test(r.name)).every(r => r.category === "Carbs")).toBe(true);
      expect(indiaGateAsync.some(r => /rice/i.test(r.name) && r.category === "Beverages")).toBe(false);

      const parleGAsync = await searchFoodsAsync("ParleG");
      expect(parleGAsync.length).toBe(4);
      expect(parleGAsync.map(r => r.name)).toContain("Parle-G Glucose Biscuit");
      expect(parleGAsync.map(r => r.name)).toContain("Parle-G Royale");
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

    it("triggers Tier 2 for Amul (< 15 strong hits) and Pintola (23 fuzzy-only Tier 1 hits)", async () => {
      const amulT1 = searchFoods("Amul");
      expect(amulT1.length).toBe(8);
      expect(shouldQueryTier2("Amul", amulT1)).toBe(true);

      const amulAsync = await searchFoodsAsync("Amul");
      expect(amulAsync.length).toBe(12);
      expect(amulAsync[0].name).toBe("Amul Gold Milk");
      expect(amulAsync.map(r => r.name)).toContain("Amul - Cheese slices");
      expect(amulAsync.map(r => r.name)).toContain("Amul Cool KoKo");

      const pintolaT1 = searchFoods("Pintola");
      expect(pintolaT1.length).toBe(0);
      expect(shouldQueryTier2("Pintola", pintolaT1)).toBe(true);

      const pintolaAsync = await searchFoodsAsync("Pintola");
      expect(pintolaAsync.length).toBe(4);
      expect(pintolaAsync.every(r => r.name.toLowerCase().startsWith("pintola"))).toBe(true);
    });

    it("enforces TIER2_SUFFICIENT_STRONG_MATCHES = 15 boundary on both sides (14 vs 15 strong hits)", () => {
      const mkAmulItems = (count: number): NIFood[] =>
        Array.from({ length: count }, (_, i) => ({
          name: `Amul Product ${i + 1}`,
          cal: 100,
          pro: 5,
          carb: 10,
          fat: 3,
          category: "Dairy"
        }));

      // Boundary guards around threshold 15
      expect(shouldQueryTier2("Amul", mkAmulItems(14))).toBe(true);
      expect(shouldQueryTier2("Amul", mkAmulItems(15))).toBe(false);
    });

    it("re-ranks merged results so exact Tier 2 matches outrank irrelevant fuzzy/incidental Tier 1 hits while preserving Tier 1 duplicates", async () => {
      const milkyMistAsync = await searchFoodsAsync("Milky Mist");
      expect(milkyMistAsync.length).toBe(1);
      expect(milkyMistAsync[0].name).toBe("Milky Mist - Skyr High Protein Plain Yoghurt");

      const myFitnessAsync = await searchFoodsAsync("MyFitness");
      expect(myFitnessAsync.length).toBe(12);
      expect(myFitnessAsync[0].name).toBe("My fitness - Chocolate Peanut Butter");
      expect(myFitnessAsync.every(r => /my\s*fitness/i.test(r.name))).toBe(true);

      const mtrAsync = await searchFoodsAsync("MTR");
      expect(mtrAsync.length).toBe(6);
      expect(mtrAsync.some(r => r.name.toLowerCase().includes("stormtrooper"))).toBe(false);

      // Exact Tier 2 Pintola record suppresses and outranks fuzzy Tier 1 Pinto/Pithla records when merged with query
      const pintolaT1Fuzzy: NIFood[] = [
        { name: "Pinto Beans (cooked)", cal: 143, pro: 9, carb: 26, fat: 0.7, category: "Carbs" },
        { name: "Pithla", cal: 110, pro: 5, carb: 12, fat: 4.5, category: "Indian" }
      ];
      expect(shouldQueryTier2("Pintola", pintolaT1Fuzzy)).toBe(true);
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

      // Duplicate food with identical normalized name strictly keeps Tier 1 nutritional values even when query is supplied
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

    it("preserves fast paths and ranking for foundational staples (paneer, Chicken Breast, Eggs, Rice, Oats)", async () => {
      const staples: Array<[string, string]> = [
        ["paneer", "Paneer (low-fat)"],
        ["Chicken Breast", "Chicken Breast (cooked)"],
        ["Eggs", "Eggs (whole)"],
        ["Rice", "Brown Rice (cooked)"],
        ["Oats", "Oats (dry)"]
      ];

      for (const [query, expectedTop] of staples) {
        const t0 = performance.now();
        const t1 = searchFoods(query);
        const syncElapsed = performance.now() - t0;

        expect(t1.length).toBe(40);
        expect(t1[0].name).toBe(expectedTop);
        expect(shouldQueryTier2(query, t1)).toBe(false);
        expect(syncElapsed).toBeLessThan(50);

        const asyncRes = await searchFoodsAsync(query);
        expect(asyncRes.length).toBe(40);
        expect(asyncRes[0].name).toBe(expectedTop);
      }
    });

    it("D7: does not let Fast Food / Rest. Tier 1 saturation suppress Tier 2 lookup (e.g. pizza)", async () => {
      const pizzaT1 = searchFoods("pizza");
      expect(pizzaT1.length).toBe(40);
      expect(shouldQueryTier2("pizza", pizzaT1)).toBe(true);

      const pizzaAsync = await searchFoodsAsync("pizza");
      expect(pizzaAsync.length).toBe(40);
      const t1Names = new Set(pizzaT1.map(f => f.name.toLowerCase()));
      expect(pizzaAsync.some(f => !t1Names.has(f.name.toLowerCase()))).toBe(true);

      // Synthetic QSR saturation check: 20 Fast Food / Rest. strong matches still query Tier 2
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
});
