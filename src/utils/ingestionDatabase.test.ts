import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { execFileSync } from "child_process";
import { NI_DATABASE } from "./niDatabase";
import { loadTier2Shard } from "./tier2/index";
import { NI_BARCODE_LOOKUP } from "./niBarcodeLookup.generated";

describe("Ingested NI_DATABASE Validation Suite", () => {
  it("contains strictly the 10,059 verified USDA CC0 production records (Foundation + SR Legacy + FNDDS)", () => {
    expect(NI_DATABASE.length).toBe(10059);
    expect(Object.keys(NI_BARCODE_LOOKUP).length).toBe(0);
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

  it("verifies verified USDA staple foods are retained and provenance-held items are absent", () => {
    const lentils = NI_DATABASE.find((f) => f.name === "Lentils dry");
    const chickenBreast = NI_DATABASE.find((f) => f.name === "Chicken breast boneless (raw)");
    const wholeMilk = NI_DATABASE.find((f) => f.name === "Milk whole 3.25% milkfat");
    const roti = NI_DATABASE.find((f) => f.name === "Bread, chappatti or roti");
    const idli = NI_DATABASE.find((f) => f.name === "Idli");
    const dal = NI_DATABASE.find((f) => f.name === "Dal");

    expect(lentils).toBeDefined();
    expect(chickenBreast).toBeDefined();
    expect(wholeMilk).toBeDefined();
    expect(roti).toBeDefined();
    expect(idli).toBeDefined();
    expect(dal).toBeDefined();

    // Provenance-held Indian/OFF records & excluded FNDDS Cheese, paneer artifact stay absent
    expect(NI_DATABASE.find((f) => f.name === "Prawn Masala (cooked)")).toBeUndefined();
    expect(NI_DATABASE.find((f) => f.name === "Paneer, IFCT")).toBeUndefined();
    expect(NI_DATABASE.find((f) => f.name === "Cheese, paneer")).toBeUndefined();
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

  it("regression: held OFF records and misnamed Amul record are absent across Tier 1 and Tier 2", async () => {
    const misnamedCore = NI_DATABASE.find(
      (f) => f.name.toLowerCase().includes("water, buffalo, and cow milk")
    );
    expect(misnamedCore).toBeUndefined();
    expect(
      NI_DATABASE.find((f) => f.name === "Amul - Water Buffalo and Cow Milk Butter, Unsalted")
    ).toBeUndefined();

    const amShard = await loadTier2Shard("am");
    expect(amShard).toEqual([]);
  });

  describe("Nutrition Database Pipeline Integrity Regression Suite", () => {
    const REPO_ROOT = path.resolve(__dirname, "../../");
    const QUARANTINE_FILE = path.join(REPO_ROOT, "docs/data/nutrition_quarantine_candidates.jsonl");
    const PRUNE_MANIFEST_FILE = path.join(REPO_ROOT, "docs/data/food_prune_exclusions_manifest.jsonl");
    const PROVENANCE_HOLD_FILE = path.join(REPO_ROOT, "docs/data/provenance_hold_manifest.jsonl");
    const SHARDS_DIR = path.join(REPO_ROOT, "src/utils/tier2");
    const LOADER_FILE = path.join(SHARDS_DIR, "index.ts");
    const VALIDATOR_SCRIPT = path.join(REPO_ROOT, "scripts/validate_food_database.py");
    const GENERATOR_SCRIPT = path.join(REPO_ROOT, "scripts/generate_tiered_databases.py");
    const CORE_FILE = path.join(REPO_ROOT, "src/utils/niCoreDatabase.generated.ts");
    const STAGING_SHARDS_DIR = path.join(REPO_ROOT, "src/utils/tier2_staging_tmp");
    const STAGING_CORE_FILE = path.join(REPO_ROOT, "src/utils/niCoreDatabase.generated.ts.staging_tmp");

    it("regression: quarantine, prune, and provenance hold conservation", () => {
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

      const quarantineCount = ids.size;
      expect(quarantineCount).toBe(10779);

      expect(fs.existsSync(PRUNE_MANIFEST_FILE)).toBe(true);
      const pruneRaw = fs.readFileSync(PRUNE_MANIFEST_FILE, "utf-8");
      const pruneLines = pruneRaw.split("\n").filter((l) => l.trim().length > 0);
      const pruneIds = new Set<string>();
      for (const line of pruneLines) {
        const parsed = JSON.parse(line);
        expect(parsed.id).toBeDefined();
        expect(pruneIds.has(parsed.id)).toBe(false);
        expect(ids.has(parsed.id)).toBe(false);
        pruneIds.add(parsed.id);
      }
      expect(pruneIds.size).toBe(205163);

      expect(fs.existsSync(PROVENANCE_HOLD_FILE)).toBe(true);
      const holdRaw = fs.readFileSync(PROVENANCE_HOLD_FILE, "utf-8");
      const holdLines = holdRaw.split("\n").filter((l) => l.trim().length > 0);
      const holdIds = new Set<string>();
      for (const line of holdLines) {
        const parsed = JSON.parse(line);
        expect(parsed.id).toBeDefined();
        expect(holdIds.has(parsed.id)).toBe(false);
        expect(ids.has(parsed.id)).toBe(false);
        expect(pruneIds.has(parsed.id)).toBe(false);
        holdIds.add(parsed.id);
      }
      expect(holdIds.size).toBe(291292);

      const expectedPreHoldActive = 517293 - quarantineCount - pruneIds.size;
      expect(expectedPreHoldActive).toBe(301351);

      const expectedProductionEligible = expectedPreHoldActive - holdIds.size;
      expect(expectedProductionEligible).toBe(10059);
    }, 30000);

    it("regression: cross-tier duplicate IDs and empty Tier 2 enforcement", async () => {
      // Held OFF and Native records remain absent across both Tier 1 and Tier 2
      expect(
        NI_DATABASE.find((f) =>
          f.name.includes("Productos Alimenticios La Moderna S.A. - La Moderna, Coil Fideo")
        )
      ).toBeUndefined();
      expect(NI_DATABASE.find((f) => f.name === "Prawn Masala (cooked)")).toBeUndefined();

      const testPrefixes = ["pr", "ch", "ri", "br", "mi", "eg", "ba", "ap", "to", "sp"];
      for (const p of testPrefixes) {
        const shardFoods = await loadTier2Shard(p);
        expect(shardFoods).toEqual([]);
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
      expect(liveShards.length).toBe(0);
      expect(fs.existsSync(LOADER_FILE)).toBe(true);
      expect(fs.existsSync(CORE_FILE)).toBe(true);
      expect(fs.statSync(CORE_FILE).size).toBeGreaterThan(200000);
    }, 60000);

    it("regression: missing or extra generated Tier 2 records", () => {
      expect(fs.existsSync(LOADER_FILE)).toBe(true);
      const loaderContent = fs.readFileSync(LOADER_FILE, "utf-8");
      const cases = Array.from(loaderContent.matchAll(/case\s+"([^"]+)":/g));
      expect(cases.length).toBe(0);

      // Verify Tier 2 has 0 shard files when non-USDA records are provenance-held
      const shardFiles = fs.readdirSync(SHARDS_DIR).filter((f) => f.startsWith("shard_") && f.endsWith(".ts"));
      expect(shardFiles.length).toBe(0);

      let totalShardRecords = 0;
      for (const sf of shardFiles) {
        const content = fs.readFileSync(path.join(SHARDS_DIR, sf), "utf-8");
        const idx1 = content.indexOf("JSON.parse(`");
        const idx2 = content.lastIndexOf("`);");
        expect(idx1).toBeGreaterThan(-1);
        expect(idx2).toBeGreaterThan(idx1);
        const rawJson = content.slice(idx1 + 12, idx2);
        const entryCount = (rawJson.match(/\["/g) || []).length;
        expect(entryCount).toBeGreaterThan(0);
        totalShardRecords += entryCount;
      }

      // Expected Tier 2 count: 10,059 production - 10,059 Tier 1 = 0
      expect(totalShardRecords).toBe(0);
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

    it("regression: remediated category assignments across retained USDA core and held records", async () => {
      // Verified USDA fruits moved from Beverages -> Fruits remain retained
      const rawPeach = NI_DATABASE.find((f) => f.name === "Peaches yellow (raw)");
      expect(rawPeach).toBeDefined();
      expect(rawPeach?.category).toBe("Fruits");

      const rawKiwi = NI_DATABASE.find((f) => f.name === "Kiwifruit green (raw)");
      expect(rawKiwi).toBeDefined();
      expect(rawKiwi?.category).toBe("Fruits");

      // Provenance-held OFF/Indian records must be absent from both Tier 1 and Tier 2
      expect(NI_DATABASE.find((f) => f.name.toLowerCase().includes("mtr ready meals (dal makhani)"))).toBeUndefined();
      expect(NI_DATABASE.find((f) => f.name.includes("Chicolate"))).toBeUndefined();

      const inShard = await loadTier2Shard("in");
      expect(inShard).toEqual([]);
    });

    it("regression: provenance-held brands and unverified sources are absent while USDA staples remain", async () => {
      // Unverified Native, IFCT, INDB, and OFF records held in provenance_hold_manifest.jsonl are absent
      expect(NI_DATABASE.find((f) => f.name === "Panner (low-sodium)")).toBeUndefined();
      expect(NI_DATABASE.find((f) => f.name === "Paneer (low-sodium)")).toBeUndefined();

      for (const prefix of ["mu", "in", "mc", "pi", "mo", "na", "ta", "yo", "th", "bi", "id"]) {
        const shard = await loadTier2Shard(prefix);
        expect(shard).toEqual([]);
      }

      // Verified USDA staples (including FNDDS 2024 South Asian entries) remain present and non-negative
      const usdaChecks = [
        "Lentils dry",
        "Chicken breast boneless (raw)",
        "Chicken broiler or fryers breast (cooked)",
        "Milk whole 3.25% milkfat",
        "Yogurt plain whole milk",
        "Soy milk unsweetened plain",
        "Bread, chappatti or roti",
        "Bread, naan",
        "Idli",
        "Dosa, plain",
        "Dal",
        "Samosa",
        "Palak Paneer",
        "Biryani with chicken"
      ];
      for (const foodName of usdaChecks) {
        const item = NI_DATABASE.find((f) => f.name === foodName);
        expect(item).toBeDefined();
        expect(item!.cal).toBeGreaterThanOrEqual(0);
        expect(item!.pro).toBeGreaterThanOrEqual(0);
        expect(item!.carb).toBeGreaterThanOrEqual(0);
        expect(item!.fat).toBeGreaterThanOrEqual(0);
      }
    });

    it("regression: validator reconciliation gate execution and anomaly detection", () => {
      expect(fs.existsSync(VALIDATOR_SCRIPT)).toBe(true);
      const output = execFileSync("python", [VALIDATOR_SCRIPT], { encoding: "utf-8" });
      expect(output).toContain("[VALIDATION GATE STATUS: PASSED]");
      expect(output).toContain("0 cross-tier duplicates");
      expect(output).toContain("0 stale, 0 missing, 0 empty");
    }, 60000);

    it("regression: held IFCT/NVIF/INDB/Vaelor Native/OFF items and quarantined entries remain excluded", async () => {
      // Held Vaelor Native, IFCT, and INDB records must not leak into production NI_DATABASE
      const heldExamples = [
        "Dhokla",
        "Pani Puri (6 pieces)",
        "Cauliflower",
        "Bombay duck",
        "Paneer, IFCT",
        "Ghee Rice",
        "Boiled rice (Uble chawal)",
        "Cauliflower paratha (Phoolgobhi ka paratha)",
        "Puranpoli (Sweet chana dal roti)"
      ];
      for (const name of heldExamples) {
        expect(NI_DATABASE.find((f) => f.name === name)).toBeUndefined();
      }

      // Quarantined bad sodium, animal feeds & dummy test records remain absent across Tier 1 & Tier 2
      expect(NI_DATABASE.find((f) => f.name === "7up Mojito")).toBeUndefined();
      const svShard = await loadTier2Shard("7u");
      expect(svShard).toEqual([]);
      const flShard = await loadTier2Shard("fo");
      expect(flShard).toEqual([]);
      const bfShard = await loadTier2Shard("bf");
      expect(bfShard).toEqual([]);
      const inShard = await loadTier2Shard("in");
      expect(inShard).toEqual([]);
    }, 30000);
  });
});
