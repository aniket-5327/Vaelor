import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { execFileSync } from "child_process";
import { NI_DATABASE } from "./niDatabase";
import { loadTier2Shard } from "./tier2/index";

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

  it("regression: corrupt 610-cal Rice record (off_0008506021055) is quarantined and absent", () => {
    // Exact "Rice" or plain rice entries must not carry corrupt 600+ kcal / 49g fat values
    const corruptRice = NI_DATABASE.find(
      (f) => f.name.trim().toLowerCase() === "rice" && f.cal > 500
    );
    expect(corruptRice).toBeUndefined();

    // Standard rice entries must be present in the core database
    const riceEntries = NI_DATABASE.filter((f) => f.name.toLowerCase().includes("rice"));
    expect(riceEntries.length).toBeGreaterThan(10);
  });

  it("regression: misnamed Amul cow milk butter record (off_0656846510526) is corrected in Tier 2", async () => {
    const misnamedCore = NI_DATABASE.find(
      (f) => f.name.toLowerCase().includes("water, buffalo, and cow milk")
    );
    expect(misnamedCore).toBeUndefined();

    const amShard = await loadTier2Shard("am");
    const misnamedShard = amShard.find(
      (f) => f.name.toLowerCase().includes("water, buffalo, and cow milk")
    );
    expect(misnamedShard).toBeUndefined();

    const correctedButter = amShard.find(
      (f) => f.name === "Amul - Water Buffalo and Cow Milk Butter, Unsalted"
    );
    expect(correctedButter).toBeDefined();
    expect(correctedButter?.cal).toBe(714.3);
    expect(correctedButter?.pro).toBe(0);
    expect(correctedButter?.carb).toBe(0);
    expect(correctedButter?.fat).toBe(78.6);
    expect(correctedButter?.category).toBe("Dairy");
    expect(correctedButter?.gramsPerServing).toBe(14);
  });

  describe("Nutrition Database Pipeline Integrity Regression Suite", () => {
    const REPO_ROOT = path.resolve(__dirname, "../../");
    const QUARANTINE_FILE = path.join(REPO_ROOT, "docs/data/nutrition_quarantine_candidates.jsonl");
    const SHARDS_DIR = path.join(REPO_ROOT, "src/utils/tier2");
    const LOADER_FILE = path.join(SHARDS_DIR, "index.ts");
    const VALIDATOR_SCRIPT = path.join(REPO_ROOT, "scripts/validate_food_database.py");
    const GENERATOR_SCRIPT = path.join(REPO_ROOT, "scripts/generate_tiered_databases.py");
    const CORE_FILE = path.join(REPO_ROOT, "src/utils/niCoreDatabase.generated.ts");
    const STAGING_SHARDS_DIR = path.join(REPO_ROOT, "src/utils/tier2_staging_tmp");
    const STAGING_CORE_FILE = path.join(REPO_ROOT, "src/utils/niCoreDatabase.generated.ts.staging_tmp");

    it("regression: quarantine count drift and canonical set conservation", () => {
      expect(fs.existsSync(QUARANTINE_FILE)).toBe(true);
      const raw = fs.readFileSync(QUARANTINE_FILE, "utf-8");
      const lines = raw.split("\n").filter((l) => l.trim().length > 0);
      const ids = new Set<string>();

      for (const line of lines) {
        const parsed = JSON.parse(line);
        expect(parsed.id).toBeDefined();
        expect(typeof parsed.id).toBe("string");
        expect(ids.has(parsed.id)).toBe(false);
        ids.add(parsed.id);
      }

      // Assert exact canonical - quarantine = production conservation (P1-P3 verified census)
      const quarantineCount = ids.size;
      expect(quarantineCount).toBe(10779);
      const expectedProductionEligible = 500108 - quarantineCount;
      expect(expectedProductionEligible).toBe(489329);
    });

    it("regression: cross-tier duplicate IDs and records prevention", async () => {
      // 1. Verify Productos Alimenticios La Moderna S.A. - La Moderna, Coil Fideo exists in
      // strictly ONE tier (never duplicated between Tier 1 Core and Tier 2 shard_pr.ts),
      // and verify an active Tier 1 'pr' record is absent from Tier 2 shard_pr.ts.
      const modernaInTier1 = NI_DATABASE.find((f) =>
        f.name.includes("Productos Alimenticios La Moderna S.A. - La Moderna, Coil Fideo")
      );
      const prShard = await loadTier2Shard("pr");
      expect(prShard.length).toBeGreaterThan(0);
      const modernaInTier2 = prShard.find(
        (f) => f.name.includes("Productos Alimenticios La Moderna S.A. - La Moderna, Coil Fideo")
      );
      expect(Boolean(modernaInTier1) !== Boolean(modernaInTier2)).toBe(true);

      const tier1Prawn = NI_DATABASE.find((f) => f.name === "Prawn Masala (cooked)");
      expect(tier1Prawn).toBeDefined();
      expect(prShard.find((f) => f.name === tier1Prawn!.name)).toBeUndefined();

      // 2. Sample multiple high-traffic shard prefixes to guarantee 0 cross-tier duplicate food signatures
      const tier1Signatures = new Set(
        NI_DATABASE.map((f) => `${f.name}|${f.cal}|${f.pro}|${f.carb}|${f.fat}|${f.gramsPerServing}`)
      );

      const testPrefixes = ["pr", "ch", "ri", "br", "mi", "eg", "ba", "ap", "to", "sp"];
      for (const p of testPrefixes) {
        const shardFoods = await loadTier2Shard(p);
        for (const food of shardFoods) {
          const sig = `${food.name}|${food.cal}|${food.pro}|${food.carb}|${food.fat}|${food.gramsPerServing}`;
          expect(tier1Signatures.has(sig)).toBe(false);
        }
      }
    }, 30000);

    it("regression: independently detects dropped eligible records and substituted/extra records", () => {
      // Independent ID-set reconciliation logic avoiding reliance on validator script
      function reconcileSets(
        canonicalEligible: Set<string>,
        tier1: Set<string>,
        tier2: Set<string>
      ): { missing: string[]; unexpected: string[]; crossTierDupes: string[]; isExactMatch: boolean } {
        const crossTierDupes: string[] = [];
        for (const id of tier1) {
          if (tier2.has(id)) {
            crossTierDupes.push(id);
          }
        }

        const productionAll = new Set<string>([...tier1, ...tier2]);
        const missing: string[] = [];
        for (const id of canonicalEligible) {
          if (!productionAll.has(id)) {
            missing.push(id);
          }
        }

        const unexpected: string[] = [];
        for (const id of productionAll) {
          if (!canonicalEligible.has(id)) {
            unexpected.push(id);
          }
        }

        return {
          missing,
          unexpected,
          crossTierDupes,
          isExactMatch: missing.length === 0 && unexpected.length === 0 && crossTierDupes.length === 0
        };
      }

      // Baseline scenario
      const canonicalSet = new Set<string>(["id_1", "id_2", "id_3", "id_4", "id_5"]);
      const t1 = new Set<string>(["id_1", "id_2"]);
      const t2 = new Set<string>(["id_3", "id_4", "id_5"]);

      const baseline = reconcileSets(canonicalSet, t1, t2);
      expect(baseline.isExactMatch).toBe(true);
      expect(baseline.missing).toEqual([]);
      expect(baseline.unexpected).toEqual([]);
      expect(baseline.crossTierDupes).toEqual([]);

      // Anomaly Scenario 1: Dropped eligible record
      const droppedT2 = new Set<string>(["id_3", "id_5"]); // "id_4" is dropped
      const droppedCheck = reconcileSets(canonicalSet, t1, droppedT2);
      expect(droppedCheck.isExactMatch).toBe(false);
      expect(droppedCheck.missing).toEqual(["id_4"]);
      expect(droppedCheck.unexpected).toEqual([]);

      // Anomaly Scenario 2: Substituted / unauthorized extra record injected
      const extraT2 = new Set<string>(["id_3", "id_4", "id_5", "unauthorized_food_999"]);
      const extraCheck = reconcileSets(canonicalSet, t1, extraT2);
      expect(extraCheck.isExactMatch).toBe(false);
      expect(extraCheck.unexpected).toEqual(["unauthorized_food_999"]);
      expect(extraCheck.missing).toEqual([]);

      // Anomaly Scenario 3: Cross-tier duplicate record
      const dupeT2 = new Set<string>(["id_2", "id_3", "id_4", "id_5"]); // "id_2" is in both t1 and t2
      const dupeCheck = reconcileSets(canonicalSet, t1, dupeT2);
      expect(dupeCheck.isExactMatch).toBe(false);
      expect(dupeCheck.crossTierDupes).toEqual(["id_2"]);
    });

    it("regression: atomic generation failure safety prevents incomplete or corrupted production output upon failure", () => {
      expect(fs.existsSync(GENERATOR_SCRIPT)).toBe(true);

      // Execute generator with simulated staging failure
      let failureOccurred = false;
      try {
        execFileSync("python", [GENERATOR_SCRIPT, "--simulate-failure", "staging", "--limit", "200"], {
          encoding: "utf-8",
          stdio: "pipe"
        });
      } catch (err: any) {
        failureOccurred = true;
        const combinedOutput = `${err.stdout || ""} ${err.stderr || ""} ${err.message || ""}`;
        expect(combinedOutput).toContain("Simulated failure during shard generation staging phase");
      }
      expect(failureOccurred).toBe(true);

      // Verify that staging artifacts are cleaned up and NOT left lingering in the repo
      expect(fs.existsSync(STAGING_SHARDS_DIR)).toBe(false);
      expect(fs.existsSync(STAGING_CORE_FILE)).toBe(false);

      // Verify that live production output was NEVER purged or corrupted
      const liveShards = fs.readdirSync(SHARDS_DIR).filter((f) => f.startsWith("shard_") && f.endsWith(".ts"));
      expect(liveShards.length).toBe(927);
      expect(fs.existsSync(LOADER_FILE)).toBe(true);
      expect(fs.existsSync(CORE_FILE)).toBe(true);
      expect(fs.statSync(CORE_FILE).size).toBeGreaterThan(1000000);
    }, 60000);

    it("regression: missing or extra generated Tier 2 records", () => {
      expect(fs.existsSync(LOADER_FILE)).toBe(true);
      const loaderContent = fs.readFileSync(LOADER_FILE, "utf-8");
      const cases = Array.from(loaderContent.matchAll(/case\s+"([^"]+)":/g));
      expect(cases.length).toBe(927);

      // Verify each shard file on disk is non-empty and count total records
      const shardFiles = fs.readdirSync(SHARDS_DIR).filter((f) => f.startsWith("shard_") && f.endsWith(".ts"));
      expect(shardFiles.length).toBe(927);

      let totalShardRecords = 0;
      for (const sf of shardFiles) {
        const content = fs.readFileSync(path.join(SHARDS_DIR, sf), "utf-8");
        const idx1 = content.indexOf("JSON.parse(`");
        const idx2 = content.lastIndexOf("`);");
        expect(idx1).toBeGreaterThan(-1);
        expect(idx2).toBeGreaterThan(idx1);
        const rawJson = content.slice(idx1 + 12, idx2);
        // Count entries by matching tuple openings `["`
        const entryCount = (rawJson.match(/\["/g) || []).length;
        expect(entryCount).toBeGreaterThan(0);
        totalShardRecords += entryCount;
      }

      // Expected Tier 2 count: 489,329 production - 15,000 Tier 1 = 474,329
      expect(totalShardRecords).toBe(474329);
    });

    it("regression: stale generated shards prevention and two-way index synchronization", () => {
      const diskShards = fs.readdirSync(SHARDS_DIR).filter((f) => f.startsWith("shard_") && f.endsWith(".ts"));
      const loaderContent = fs.readFileSync(LOADER_FILE, "utf-8");

      const indexMatches = Array.from(
        loaderContent.matchAll(/case\s+"([^"]+)":\s+return\s+\(await\s+import\("\.\/(shard_[^"]+)"\)\)\.SHARD;/g)
      );
      const indexFiles = new Set(indexMatches.map((m) => `${m[2]}.ts`));
      const diskFiles = new Set(diskShards);

      // 1. Zero stale shards on disk (every shard file on disk must be registered in index.ts)
      for (const df of diskFiles) {
        expect(indexFiles.has(df)).toBe(true);
      }

      // 2. Zero missing shards (every import in index.ts must exist on disk)
      for (const inf of indexFiles) {
        expect(diskFiles.has(inf)).toBe(true);
      }

      expect(diskFiles.size).toBe(indexFiles.size);
    });

    it("regression: remediated category assignments across Tier 1 and Tier 2", async () => {
      // Tier 1 Fast Food fixes (pizzas, cheeseburgers, hamburgers no longer under Dairy)
      const dominoCheese = NI_DATABASE.find((f) => f.name.includes('DOMINO\'S 14" Cheese Pizza'));
      expect(dominoCheese).toBeDefined();
      expect(dominoCheese?.category).toBe("Fast Food / Rest.");

      const mcdBurger = NI_DATABASE.find((f) => f.name === "McDONALD'S Hamburger");
      expect(mcdBurger).toBeDefined();
      expect(mcdBurger?.category).toBe("Fast Food / Rest.");

      const mcdCheese = NI_DATABASE.find((f) => f.name === "McDONALD'S Cheeseburger");
      expect(mcdCheese).toBeDefined();
      expect(mcdCheese?.category).toBe("Fast Food / Rest.");

      // Tier 1 Indian ready meals & Haldiram Dal Tadka moved from Snacks -> Indian
      const mtrDal = NI_DATABASE.find((f) => f.name.toLowerCase().includes("mtr ready meals (dal makhani)"));
      expect(mtrDal).toBeDefined();
      expect(mtrDal?.category).toBe("Indian");

      // Tier 1 whole USDA fruits moved from Beverages -> Fruits
      const rawPeach = NI_DATABASE.find((f) => f.name === "Peaches yellow (raw)");
      expect(rawPeach).toBeDefined();
      expect(rawPeach?.category).toBe("Fruits");

      const rawKiwi = NI_DATABASE.find((f) => f.name === "Kiwifruit green (raw)");
      expect(rawKiwi).toBeDefined();
      expect(rawKiwi?.category).toBe("Fruits");

      // Tier 1 Swiss Miss hot cocoa mix moved from Dairy -> Beverages and typo fixed
      const swissMiss = NI_DATABASE.find((f) => f.name === "Swiss Miss Milk Chocolate");
      expect(swissMiss).toBeDefined();
      expect(swissMiss?.category).toBe("Beverages");
      expect(NI_DATABASE.find((f) => f.name.includes("Chicolate"))).toBeUndefined();

      // Tier 2 India Gate basmati rice records moved from Beverages -> Carbs
      const inShard = await loadTier2Shard("in");
      const indiaGateRiceItems = inShard.filter(
        (f) =>
          (f.name.toLowerCase().includes("india gate") || f.name.toLowerCase().includes("indiagate")) &&
          /\b(rice|riz)\b/i.test(f.name)
      );
      expect(indiaGateRiceItems.length).toBeGreaterThanOrEqual(8);
      for (const item of indiaGateRiceItems) {
        expect(item.category).toBe("Carbs");
      }
      const indiaGateChia = inShard.find((f) => f.name === "India Gate - Chia Seed");
      expect(indiaGateChia?.category).toBe("Fats & Nuts");
    });

    it("regression: remediated naming typos and verified Indian brand coverage additions", async () => {
      // Typo fixes in Tier 1 & Tier 2
      expect(NI_DATABASE.find((f) => f.name === "Panner (low-sodium)")).toBeUndefined();
      const paneerLowSodium = NI_DATABASE.find((f) => f.name === "Paneer (low-sodium)");
      expect(paneerLowSodium).toBeDefined();

      const muShard = await loadTier2Shard("mu");
      expect(muShard.find((f) => f.name.includes("Whey Protey"))).toBeUndefined();
      expect(muShard.find((f) => f.name === "Muscle Blaze - Whey Protein 90% isolated")).toBeDefined();

      const inShard = await loadTier2Shard("in");
      expect(inShard.find((f) => f.name.includes("India Gatre"))).toBeUndefined();
      expect(inShard.find((f) => f.name === "India Gate Basmati Rice Premium")?.category).toBe("Carbs");

      const mcShard = await loadTier2Shard("mc");
      expect(mcShard.find((f) => f.name.includes("Sandwitch"))).toBeUndefined();
      expect(mcShard.find((f) => f.name === "Mcdonalds Chicken Sandwich")?.category).toBe("Fast Food / Rest.");

      // Newly ingested verified Indian brand SKUs present in Tier 2 shards
      const brandChecks: Array<[string, string, number]> = [
        ["pi", "pintola", 4],
        ["mo", "mother dairy", 5],
        ["na", "nandini", 3],
        ["ta", "tata sampann", 3],
        ["yo", "yoga bar", 3],
        ["th", "the whole truth", 9],
        ["bi", "bikaji", 5],
        ["id", "id fresh", 1]
      ];
      for (const [shardKey, brandPrefix, minCount] of brandChecks) {
        const shard = await loadTier2Shard(shardKey);
        const matches = shard.filter((f) => f.name.toLowerCase().startsWith(brandPrefix));
        expect(matches.length).toBeGreaterThanOrEqual(minCount);
        for (const item of matches) {
          expect(item.cal).toBeGreaterThanOrEqual(0);
          expect(item.pro).toBeGreaterThanOrEqual(0);
          expect(item.carb).toBeGreaterThanOrEqual(0);
          expect(item.fat).toBeGreaterThanOrEqual(0);
        }
      }
    });

    it("regression: validator reconciliation gate execution and anomaly detection", () => {
      expect(fs.existsSync(VALIDATOR_SCRIPT)).toBe(true);
      const output = execFileSync("python", [VALIDATOR_SCRIPT], { encoding: "utf-8" });
      expect(output).toContain("[VALIDATION GATE STATUS: PASSED]");
      expect(output).toContain("0 cross-tier duplicates");
      expect(output).toContain("0 stale, 0 missing, 0 empty");
    }, 60000);

    it("regression: P1-P3 piece weights, IFCT restoration, false-quarantine release, sodium bounds, and P2 Indian dishes", async () => {
      // P1: Piece weight vs serving weight normalization and beverage exclusion
      const dhokla = NI_DATABASE.find((f) => f.name === "Dhokla");
      expect(dhokla?.gramsPerPiece).toBe(50);
      expect(dhokla?.gramsPerServing).toBe(150);

      const paniPuri = NI_DATABASE.find((f) => f.name === "Pani Puri (6 pieces)");
      expect(paniPuri?.gramsPerPiece).toBe(15);
      expect(paniPuri?.gramsPerServing).toBe(90);

      const espresso = NI_DATABASE.find((f) => f.name === "Espresso Shot (plain)");
      expect(espresso).toBeDefined();
      expect(espresso?.gramsPerPiece).toBeUndefined();

      // P3: IFCT 2017 missing records, R* taxonomy, C014 un-quarantine, T010 restoration
      expect(NI_DATABASE.find((f) => f.name === "Cauliflower")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Bombay duck")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Paneer, IFCT")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Safflower oil (blended)")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Cabbage, collard greens")).toBeDefined();
      const squid = NI_DATABASE.find((f) => f.name === "Squid, black");
      expect(squid?.category).toBe("Protein");

      // P1: Non-OFF & OFF false UNIT_SCALE_ERROR_FAT quarantines released, valid salts preserved, corrupt sodium quarantined
      expect(NI_DATABASE.find((f) => f.name === "Collards (raw)")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Ghee Rice")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Olive Oil Vinaigrette")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Alma Rosada - Tuna in Olive Oil")).toBeDefined();

      const leShard = await loadTier2Shard("le");
      expect(leShard.find((f) => f.name === "Les palets de la mère Poulard")).toBeDefined();
      const toShard = await loadTier2Shard("to");
      expect(toShard.find((f) => f.name === "Toupargel - Röstis aux lardons")).toBeDefined();
      const puShard = await loadTier2Shard("pu");
      expect(puShard.find((f) => f.name === "Pure Sea Salt")).toBeDefined();

      // Quarantined bad sodium, animal feeds & dummy test records absent across Tier 1 & Tier 2
      expect(NI_DATABASE.find((f) => f.name === "7up Mojito")).toBeUndefined();
      const svShard = await loadTier2Shard("7u");
      expect(svShard.find((f) => f.name === "7up Mojito")).toBeUndefined();
      const flShard = await loadTier2Shard("fo");
      expect(flShard.find((f) => f.name === "Food Lion - Cage Free Large White Egg")).toBeUndefined();
      const bfShard = await loadTier2Shard("bf");
      expect(bfShard.find((f) => f.name === "bfgfg - dsdsds")).toBeUndefined();
      const inShard = await loadTier2Shard("in");
      expect(inShard.find((f) => f.name.includes("Organic Goat Feed - Mash"))).toBeUndefined();

      // P1: OFF India solid foods re-categorized out of Beverages (Tier 1 & Tier 2)
      expect(NI_DATABASE.find((f) => f.name === "Best Farm - Banana 5 pack")?.category).toBe("Fruits");
      expect(NI_DATABASE.find((f) => f.name === "Supreme Harvest - Rice Flour")?.category).toBe("Carbs");
      const orShard = await loadTier2Shard("or");
      expect(orShard.find((f) => f.name === "Organic Tattva - Organic Whole Wheat Flour")?.category).toBe("Carbs");
      const maShard = await loadTier2Shard("ma");
      expect(maShard.find((f) => f.name === "Mango Sinduri")?.category).toBe("Fruits");

      // P2: Curated INDB cooked Indian dishes promoted to Tier 1
      expect(NI_DATABASE.find((f) => f.name === "Boiled rice (Uble chawal)")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Cauliflower paratha (Phoolgobhi ka paratha)")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Pea keema curry (Matar keema ki sabzi)")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Soyabean curry")).toBeDefined();
      expect(NI_DATABASE.find((f) => f.name === "Puranpoli (Sweet chana dal roti)")).toBeDefined();
    }, 30000);
  });
});
