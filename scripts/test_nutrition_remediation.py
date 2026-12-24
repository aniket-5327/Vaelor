import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from food_db_checks import (
    classify_preparation_state,
    extract_piece_weight_g,
    is_pure_oil_or_fat_product,
    is_pure_salt_name,
    is_sodium_valid,
)
from ingest_indian_sources import (
    build_ifct_canonical_record,
    is_plausible_indb_cooked_dish,
    parse_ifct_aliases,
)
from generate_tiered_databases import sanitize_authoritative_aliases
from audit_cofid_ogl import audit_cofid_xlsx, classify_cofid_row
from ingest_usda_fndds import (
    FNDDS_ID_PREFIX,
    build_fndds_canonical_record,
    map_wweia_category,
    should_skip_fndds_food,
)


class NutritionRemediationHelperTests(unittest.TestCase):
    def test_preparation_state_word_boundary_no_substring_traps(self):
        # Must NOT match 'raw' inside 'prawn', 'rawas', 'strawberry'
        self.assertEqual(classify_preparation_state("Prawn Masala (cooked)", "Indian"), "cooked")
        self.assertEqual(classify_preparation_state("Grilled Shrimp / Prawns", "Protein"), "cooked")
        self.assertEqual(classify_preparation_state("Rawas / Indian Salmon (cooked)", "Protein"), "cooked")
        self.assertEqual(classify_preparation_state("Goan Prawn Curry (Coconut)", "Indian"), "cooked")
        self.assertEqual(classify_preparation_state("Kela Ki Sabzi (Raw Banana)", "Indian"), "cooked")
        self.assertEqual(classify_preparation_state("Epigamia Strawberry Greek Yogurt", "Dairy"), "packaged")
        self.assertEqual(classify_preparation_state("Sting Energy Drink (Strawberry)", "Beverages"), "packaged")

        # Must NOT match 'boiled' inside 'parboiled'
        self.assertEqual(classify_preparation_state("Rice, parboiled, milled", "Carbs"), "raw")

        # Explicit cooked / roasted / fried / raw detection
        self.assertEqual(classify_preparation_state("Egg, poultry, omlet", "Protein"), "cooked")
        self.assertEqual(classify_preparation_state("Wheat, vermicelli, roasted", "Carbs"), "roasted")
        self.assertEqual(classify_preparation_state("Banana", "Fruits"), "raw")
        self.assertEqual(classify_preparation_state("Almonds", "Fats & Nuts"), "raw")
        self.assertEqual(classify_preparation_state("Olive Oil", "Fats & Nuts"), "raw")
        self.assertEqual(classify_preparation_state("Paneer (raw)", "Dairy"), "raw")

    def test_pure_oil_or_fat_no_false_quarantine_substrings(self):
        # False substring traps that MUST return False
        self.assertFalse(is_pure_oil_or_fat_product("Cabbage, collard greens", "Vegetables"))
        self.assertFalse(is_pure_oil_or_fat_product("Collards (raw)", "Vegetables"))
        self.assertFalse(is_pure_oil_or_fat_product("Les palets de la mère Poulard", "Carbs"))
        self.assertFalse(is_pure_oil_or_fat_product("Lardon", "Carbs"))
        self.assertFalse(is_pure_oil_or_fat_product("Gratin dauphinois aux lardons", "Carbs"))
        self.assertFalse(is_pure_oil_or_fat_product("Alma Rosada - Tuna in Olive Oil", "Protein"))
        self.assertFalse(is_pure_oil_or_fat_product("Ghee Rice", "Indian"))
        self.assertFalse(is_pure_oil_or_fat_product("Makhana (roasted with ghee)", "Snacks"))
        self.assertFalse(is_pure_oil_or_fat_product("Olive Oil Vinaigrette", "Fats & Nuts"))
        self.assertFalse(is_pure_oil_or_fat_product("Frybread made with lard (Navajo)", "Carbs"))
        self.assertFalse(is_pure_oil_or_fat_product("Fast foods potato french fried in vegetable oil", "Carbs"))
        self.assertFalse(is_pure_oil_or_fat_product("Margarine-like vegetable oil spread 20% fat", "Fats & Nuts"))

        # True pure cooking oil/fat products
        self.assertTrue(is_pure_oil_or_fat_product("Trader Giotto's - Extra Virgin Olive Oil", "Fats & Nuts"))
        self.assertTrue(is_pure_oil_or_fat_product("Foodtown - Vegetable oil", "Fats & Nuts"))
        self.assertTrue(is_pure_oil_or_fat_product("Ghee", "Fats & Nuts"))
        self.assertTrue(is_pure_oil_or_fat_product("Pure Lard", "Fats & Nuts"))

    def test_sodium_physical_bounds_and_salt_exception(self):
        self.assertEqual(is_sodium_valid(-1.0, "Sample Food"), (False, "SODIUM_NEGATIVE"))
        self.assertEqual(is_sodium_valid(38800.0, "Seasoned Salt"), (True, None))
        self.assertEqual(is_sodium_valid(39500.0, "Processed Food"), (True, None))
        self.assertEqual(is_sodium_valid(39501.0, "Nabisco - OREO"), (False, "SODIUM_EXCEEDS_SALT_CEILING"))
        self.assertEqual(is_sodium_valid(40000.0, "Candia - Candy UP chocolat"), (False, "SODIUM_EXCEEDS_SALT_CEILING"))
        self.assertEqual(is_sodium_valid(55075.0, "Sainsbury's - Prawns"), (False, "SODIUM_EXCEEDS_SALT_CEILING"))

        # Pure salt EU Regulation 1169/2011 salt/2.5 rounding -> 40,000 mg permitted, >40,000 rejected
        self.assertTrue(is_pure_salt_name("Pure Sea Salt"))
        self.assertTrue(is_pure_salt_name("Bad Reichenhaller - Alpen JodSalz"))
        self.assertFalse(is_pure_salt_name("Made In Nature - Sea Salted Whole Cashews"))
        self.assertEqual(is_sodium_valid(40000.0, "Pure Sea Salt"), (True, None))
        self.assertEqual(is_sodium_valid(39960.0, "Bad Reichenhaller - Alpen JodSalz"), (True, None))
        self.assertEqual(is_sodium_valid(42000.0, "Himalayan pink salt grinder"), (False, "SODIUM_EXCEEDS_SALT_CEILING"))
        self.assertEqual(is_sodium_valid(97800.0, "la baleine - Sel minéraux de Mar"), (False, "SODIUM_EXCEEDS_SALT_CEILING"))

    def test_extract_piece_weight_projection(self):
        # Multi-piece serving with distinct 1-piece weight
        dhokla = {
            "food_name": "Dhokla",
            "category": "Indian",
            "serving_unit": "piece",
            "serving_weight_g": 150.0,
            "piece_weight_g": 50.0,
        }
        self.assertEqual(extract_piece_weight_g(dhokla), 50.0)

        # Single-piece fallback when serving_unit == "piece" and non-beverage
        roti = {
            "food_name": "Chapati / Roti",
            "category": "Indian",
            "serving_unit": "piece",
            "serving_weight_g": 35.0,
        }
        self.assertEqual(extract_piece_weight_g(roti), 35.0)

        # Liquid beverages must not project piece weights even if mis-tagged serving_unit=piece
        espresso = {
            "food_name": "Espresso Shot (plain)",
            "category": "Beverages",
            "serving_unit": "piece",
            "serving_weight_g": 30.0,
        }
        self.assertIsNone(extract_piece_weight_g(espresso))

        # D3: serving_unit="serving" with explicit single-piece weight text
        rasgulla = {
            "food_name": "Bikaji - Rasgulla",
            "category": "Indian",
            "serving_unit": "serving",
            "serving_size": "1 piece (50g)",
            "serving_weight_g": 50.0,
        }
        self.assertEqual(extract_piece_weight_g(rasgulla), 50.0)

        # D3: serving_unit="serving" with multi-piece count and total weight divides cleanly
        flank_steak = {
            "food_name": "Marketside - Flank Steak",
            "category": "Protein",
            "serving_unit": "serving",
            "serving_size": "4 pieces (112 g)",
            "serving_weight_g": 112.0,
        }
        self.assertEqual(extract_piece_weight_g(flank_steak), 28.0)

        # D3: serving_unit="serving" with unambiguous singular "piece" text uses serving_weight_g
        empanada = {
            "food_name": "Restaurant Latino empanadas",
            "category": "Prepared",
            "serving_unit": "serving",
            "serving_size": "piece",
            "serving_weight_g": 89.0,
        }
        self.assertEqual(extract_piece_weight_g(empanada), 89.0)

        # D3: ambiguous plural/mixed serving descriptions must NOT infer piece weight
        for ambig in ("pieces", "serving 6 pieces", "pieces 1.6oz", "1 cup (240g)", "100g"):
            rec = {
                "food_name": "Ambiguous Item",
                "category": "Snacks",
                "serving_unit": "serving",
                "serving_size": ambig,
                "serving_weight_g": 40.0,
            }
            self.assertIsNone(extract_piece_weight_g(rec), f"Expected None for {ambig!r}")

        # D3: beverage guard still applies when serving_unit="serving"
        beer = {
            "food_name": "LPG - Bierre",
            "category": "Beverages",
            "serving_unit": "serving",
            "serving_size": "4 piece (240 g)",
            "serving_weight_g": 240.0,
        }
        self.assertIsNone(extract_piece_weight_g(beer))

    def test_ifct_and_indb_helpers(self):
        aliases = parse_ifct_aliases("Pigeon pea, red gram, dal", "H. Arhar dal; Tel. Kandipappu]")
        self.assertIn("arhar dal", aliases)
        self.assertIn("kandipappu", aliases)
        self.assertTrue(all("]" not in a for a in aliases))

        squid = build_ifct_canonical_record({
            "code": "R004",
            "name": "Squid, black",
            "scie": "Loligo sp.",
            "lang": "H. Samudra phena",
            "grup": "Marine Mollusks",
            "calories": 80.1,
            "protein_g": 16.5,
            "carbohydrates_g": 0.0,
            "fat_g": 1.5,
            "fiber_g": 0.0,
            "sugar_g": 0.0,
            "sodium_mg": 140.0,
        })
        self.assertEqual(squid["category"], "Protein")
        self.assertEqual(squid["veg_status"], "non-veg")

        self.assertTrue(is_plausible_indb_cooked_dish({
            "energy_kcal": "117.2",
            "protein_g": "2.6",
            "carb_g": "25.7",
            "fat_g": "0.2",
            "sodium_mg": "1.1",
        }))
        # Reject deep-fry oil-pot artifact (746 kcal / 82g fat on pakora/kofta)
        self.assertFalse(is_plausible_indb_cooked_dish({
            "energy_kcal": "746.0",
            "protein_g": "2.0",
            "carb_g": "8.0",
            "fat_g": "82.0",
            "sodium_mg": "200.0",
        }))

    def test_sanitize_authoritative_aliases(self):
        # Verified corrupted IFCT / USDA / Vaelor Native collisions are stripped while authentic regional names stay
        wheat_refined = sanitize_authoritative_aliases(
            "Wheat flour, refined",
            ["moida", "maida", "maido", "oat", "maida mavu"],
        )
        self.assertEqual(wheat_refined, ["moida", "maida", "maido", "maida mavu"])

        wheat_atta = sanitize_authoritative_aliases(
            "Wheat flour, atta",
            ["ata", "oat unno lota ghaun no lot", "kaneek"],
        )
        self.assertEqual(wheat_atta, ["ata", "kaneek"])

        bitter_gourd = sanitize_authoritative_aliases(
            "Bitter gourd, jagged, teeth ridges, short",
            ["kerela", "karela", "lauki", "doodhi", "dudhi", "ghiya"],
        )
        self.assertEqual(bitter_gourd, ["kerela", "karela"])

        rajmah = sanitize_authoritative_aliases(
            "Rajmah, black",
            ["razma", "kale rajmah", "arhar dal", "toor dal", "tuar dal", "pigeon pea"],
        )
        self.assertEqual(rajmah, ["razma", "kale rajmah"])

        garlic = sanitize_authoritative_aliases(
            "Garlic, small cloves",
            ["lasun", "poondu", "ajwain", "ajwain seeds"],
        )
        self.assertEqual(garlic, ["lasun", "poondu"])

        ground_nut = sanitize_authoritative_aliases(
            "Ground nut",
            ["peanut", "moog phali", "til", "black sesame", "gingelly"],
        )
        self.assertEqual(ground_nut, ["peanut", "moog phali"])

        fish = sanitize_authoritative_aliases(
            "Allathi",
            ["tenpounder", "poomeen", "place of collection: mumbai and goa", "vizag", "chennai"],
        )
        self.assertEqual(fish, ["tenpounder", "poomeen"])

        veg_soup = sanitize_authoritative_aliases(
            "Manchow Soup (Veg)",
            ["manchow soup chicken", "veg manchow soup"],
        )
        self.assertEqual(veg_soup, ["veg manchow soup"])

        colocasia = sanitize_authoritative_aliases("Colocasia", ["arwi", "taro"])
        self.assertIn("arbi", colocasia)
        self.assertIn("arwi", colocasia)

    def test_fndds_filtering_mapping_and_provenance(self):
        # Excludes paneer lactose recipe anomaly (fdc_id 2705740)
        self.assertEqual(
            should_skip_fndds_food(
                "2705740",
                "Cheese, paneer",
                "Cheese",
                {"208": 299.0, "203": 15.86, "205": 22.46, "204": 15.52, "269": 23.33},
                set(),
            ),
            "paneer_lactose_artifact",
        )
        # Excludes alcohol, infant formula, and NFS catch-all survey items
        self.assertEqual(
            should_skip_fndds_food(
                "1", "Beer", "Beer", {"208": 43.0, "203": 0.5, "205": 3.5, "204": 0.0, "221": 3.9}, set()
            ),
            "alcohol",
        )
        self.assertEqual(
            should_skip_fndds_food(
                "2", "Yogurt, NFS", "Yogurt, regular", {"208": 60.0, "203": 4.0, "205": 6.0, "204": 2.0}, set()
            ),
            "ambiguous_survey_catchall",
        )
        self.assertEqual(
            should_skip_fndds_food(
                "3", "Lentils dry", "Beans, peas, legumes", {"208": 352.0, "203": 24.6, "205": 63.4, "204": 1.1}, {"lentils dry"}
            ),
            "duplicate_of_existing_usda",
        )
        # Accepts genuine South Asian roti record with deterministic ID, piece weight, and CC0 citation
        roti_nut = {"208": 299.0, "203": 7.85, "205": 46.13, "204": 9.2, "291": 4.9, "269": 1.1, "307": 295.0}
        self.assertIsNone(should_skip_fndds_food("2707713", "Bread, chappatti or roti", "Yeast breads", roti_nut, set()))
        rec = build_fndds_canonical_record(
            "2707713",
            "Bread, chappatti or roti",
            "Yeast breads",
            roti_nut,
            [{"seq_num": "1", "portion_description": '1 large chappatti or roti (8")', "gram_weight": "52.0"}],
        )
        self.assertEqual(rec["id"], f"{FNDDS_ID_PREFIX}2707713")
        self.assertEqual(rec["source_name"], "USDA FNDDS")
        self.assertIn("CC0 1.0", rec["source_citation"])
        self.assertEqual(rec["category"], "Carbs")
        self.assertEqual(rec["serving_unit"], "piece")
        self.assertEqual(rec["piece_weight_g"], 52.0)

    def test_cofid_ogl_exclusion_gate(self):
        # Rejects NIN, WHO/FAO, USDA, journal citations, and opaque Updated recipes
        self.assertEqual(
            classify_cofid_row("Gopalan et al. (1980) Nutritive value of Indian foods", "Literature sources")[0],
            "excluded",
        )
        self.assertEqual(
            classify_cofid_row("Updated 2014", "Recipe")[0],
            "excluded",
        )
        self.assertEqual(
            classify_cofid_row("LGC, Fruit and vegetables, 1989-1990; and SR26, 2013", "10 samples")[0],
            "excluded",
        )
        # Accepts pure UK Government survey citations strictly as candidate while workbook gate stays False
        self.assertEqual(
            classify_cofid_row("LGC, Nutrient survey of flours and grains, 2005", "11 samples, 9 products")[0],
            "strict_crown_candidate",
        )


if __name__ == "__main__":
    unittest.main()
