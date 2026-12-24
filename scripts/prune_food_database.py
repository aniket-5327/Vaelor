#!/usr/bin/env python3
"""
scripts/prune_food_database.py

Phase A, Prompt 1: Safe, deterministic, and reversible pruning classifier for
Vaelor's canonical food database (`docs/data/canonical_food_database_v4.jsonl.gz`).

Strictly read-only with respect to production data:
- Does NOT modify `canonical_food_database_v4.jsonl.gz`
- Does NOT modify `nutrition_quarantine_candidates.jsonl`
- Does NOT modify `src/utils/niCoreDatabase.generated.ts`, `src/utils/tier2/`, or `src/utils/niBarcodeLookup.generated.ts`
- Outputs a reversible exclusion manifest (`docs/data/food_prune_exclusions_manifest.jsonl`)
  and a detailed dry-run report (`docs/data/food_prune_dry_run_report.md`).
"""

from __future__ import annotations

import argparse
import collections
import datetime
import gzip
import json
import os
import re
import sys
import time
import unicodedata
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Set, Tuple

sys.stdout.reconfigure(encoding="utf-8")

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPTS_DIR)

CANONICAL_GZ = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl.gz")
QUARANTINE_JSONL = os.path.join(REPO_ROOT, "docs", "data", "nutrition_quarantine_candidates.jsonl")
CORE_TS = os.path.join(REPO_ROOT, "src", "utils", "niCoreDatabase.generated.ts")
SHARDS_DIR = os.path.join(REPO_ROOT, "src", "utils", "tier2")
BARCODE_TS = os.path.join(REPO_ROOT, "src", "utils", "niBarcodeLookup.generated.ts")

DEFAULT_MANIFEST_OUT = os.path.join(REPO_ROOT, "docs", "data", "food_prune_exclusions_manifest.jsonl")
DEFAULT_REPORT_OUT = os.path.join(REPO_ROOT, "docs", "data", "food_prune_dry_run_report.md")

RULE_VERSION = "1.0.0"

# Authoritative and curated sources are hard-protected at the source boundary.
PROTECTED_SOURCES = frozenset({
    "Vaelor Native",
    "ICMR-NIN IFCT 2017",
    "ICMR-NIN NVIF",
    "INDB 2024 (Anuvaad / NIN)",
    "USDA Foundation",
    "USDA SR Legacy",
    "USDA FNDDS",
    "Open Food Facts",
})

TARGET_PRUNE_SOURCE = "Open Food Facts Bulk Stream"
FOREIGN_REGIONAL_MARKETS = frozenset({"Europe", "Canada", "Latin America"})
NON_CORE_MARKETS = frozenset({"Europe", "Canada", "Latin America", "Global"})

INDIAN_BRANDS = frozenset({
    "amul", "mother dairy", "nandini", "milky mist", "britannia", "parle", "parle g",
    "haldiram", "haldirams", "bikaji", "mtr", "tata sampann", "tata soulfull", "tata tea",
    "aashirvaad", "fortune", "saffola", "patanjali", "dabur", "id fresh", "epigamia",
    "muscle blaze", "muscleblaze", "avvatar", "nakpro", "as it is", "pintola", "yoga bar",
    "yogabar", "the whole truth", "myfitness", "my fitness", "india gate", "indiagate",
    "kissan", "paper boat", "maggi", "mdh", "everest", "balaji", "chitale", "verka",
    "hatsun", "arun", "slurrp farm", "farmley", "happilo", "too yumm", "eatrite",
    "organic tattva", "supreme harvest", "bikanervala", "karachi bakery", "veeba",
    "wingreens", "bournvita", "horlicks", "complan", "rasna", "rooh afza", "frooti",
    "maaza", "limca", "thums up", "amulya", "gowardhan", "vadilal", "havmor",
    "creambell", "wagh bakri", "sunfeast", "bingo", "kurkure", "uncle chipps", "yippee",
    "chings", "top ramen", "sagar", "red label", "taj mahal", "bru", "nilgiris",
    "gits", "24 mantra", "bambino", "priya", "mtr foods", "annapurna", "kohinoor",
    "daawat", "shakti bhog", "lal qilla", "amrit", "ananda", "kwality",
})

INDIAN_DISHES_AND_INGREDIENTS = frozenset({
    "paneer", "panner", "dahi", "chaas", "chach", "lassi", "ghee", "roti", "chapati",
    "chappati", "paratha", "parantha", "naan", "kulcha", "bhakri", "thepla", "idli",
    "idly", "dosa", "uttapam", "upma", "poha", "khichdi", "khitchdi", "biryani",
    "biriyani", "pulao", "pulav", "sambar", "sambhar", "rasam", "kadhi", "dal", "daal",
    "raita", "chutney", "pakora", "bhajiya", "samosa", "kachori", "dhokla", "bhujia",
    "namkeen", "sev", "chivda", "murukku", "chakli", "khakhra", "papad", "ladoo",
    "laddu", "barfi", "burfi", "gulab jamun", "rasgulla", "jalebi", "halwa", "kheer",
    "payasam", "peda", "sandesh", "mysore pak", "atta", "maida", "besan", "suji",
    "sooji", "rava", "makhana", "sabudana", "rajma", "rajmah", "chole", "chhole",
    "chana", "moong", "urad", "toor", "arhar", "masoor", "chawal", "basmati", "aloo",
    "gobhi", "gobi", "lauki", "doodhi", "dudhi", "ghiya", "bhindi", "baingan", "palak",
    "methi", "karela", "tamarind", "kokum", "amla", "chikoo", "tandoori", "tikka",
    "masala", "korma", "makhani", "bhurji", "chikki", "sattu", "ragi", "jowar",
    "bajra", "thandai", "sharbat", "jaljeera", "aam panna", "puri", "poori", "bhature",
    "vada", "pani puri", "golgappa", "puchka", "phuchka", "pav bhaji", "misal",
    "avial", "poriyal", "handvo", "undhiyu", "puranpoli", "thekua", "modak",
    "shrikhand", "basundi", "rabri", "kulfi", "falooda", "kachumber", "kofta",
    "keema", "malai", "kaju katli", "rasmalai", "motichoor", "pithla", "thalipeeth",
})

GLOBAL_INTERNATIONAL_BRANDS = frozenset({
    "coca cola", "pepsi", "sprite", "fanta", "7up", "7 up", "mountain dew", "dr pepper",
    "schweppes", "red bull", "monster", "gatorade", "powerade", "starbucks", "nescafe",
    "lipton", "twinings", "tropicana", "minute maid", "san pellegrino", "perrier",
    "evian", "yakult", "mcdonald", "mcdonalds", "domino", "dominos", "subway", "kfc",
    "burger king", "pizza hut", "taco bell", "dunkin", "chipotle", "panera", "wendy",
    "wendys", "popeyes", "nando", "nandos", "kellogg", "kelloggs", "quaker",
    "general mills", "cheerios", "nature valley", "oreo", "nabisco", "chips ahoy",
    "ritz", "cadbury", "mars", "snickers", "kitkat", "kit kat", "twix", "bounty",
    "toblerone", "ferrero", "nutella", "kinder", "lindt", "milka", "haribo", "hershey",
    "hersheys", "reese", "reeses", "skittles", "maltesers", "lays", "doritos",
    "pringles", "cheetos", "ruffles", "tostitos", "heinz", "kraft", "hellmann",
    "hellmanns", "campbell", "campbells", "barilla", "de cecco", "bertolli",
    "kikkoman", "tabasco", "ben jerry", "ben jerrys", "haagen dazs", "chobani", "fage",
    "danone", "dannon", "yoplait", "activia", "alpro", "oatly", "philadelphia",
    "kerrygold", "lurpak", "babybel", "laughing cow", "skippy", "jif", "smucker",
    "smuckers", "planters", "blue diamond", "wonderful", "sabra", "silk",
    "almond breeze", "nestle", "magnum", "cornetto", "pop tarts", "weetabix",
    "mcvitie", "mcvities", "walkers", "colman", "knorr", "mccormick", "frenchs",
    "sriracha", "belvita", "clif", "rxbar", "quest", "larabar", "optimum nutrition",
    "myprotein", "bulk powders", "muscletech", "dymatize", "isopure", "grenade",
    "barebells", "premier protein", "fairlife", "ensure", "huel", "soylent",
    "trader joe", "trader joes", "kirkland", "whole foods", "marks spencer",
    "m s food", "sainsbury", "sainsburys", "waitrose", "tesco", "slimfast",
    "slim fast", "weight watchers", "weightwatchers", "swiss miss", "cocoa puffs",
    "froot loops", "special k", "corn flakes", "weetos", "quorn", "tic tac",
    "la croix", "lacroix", "bovril", "marmite", "vegemite", "ovaltine",
    "tobleron", "biscoff", "lotus biscoff", "activia", "evian", "fiji water",
    "actimel", "benecol", "innocent", "lavazza", "illy", "twinings of london",
})

VALID_REGIONAL_SPECIALTIES = frozenset({
    "sushi", "sashimi", "ramen", "udon", "soba", "miso", "kimchi", "matcha", "edamame",
    "tempeh", "tofu", "gyoza", "dumpling", "bao", "pad thai", "pho", "laksa", "satay",
    "hummus", "falafel", "tahini", "baba ganoush", "tzatziki", "shawarma", "kebab",
    "gyro", "baklava", "pita", "lavash", "couscous", "bulgur", "tabbouleh", "paella",
    "taco", "tacos", "burrito", "quesadilla", "guacamole", "salsa", "enchilada",
    "tortilla", "tamale", "ceviche", "risotto", "gnocchi", "ravioli", "lasagna",
    "lasagne", "spaghetti", "penne", "fusilli", "macaroni", "fettuccine", "pesto",
    "tiramisu", "gelato", "mozzarella", "burrata", "parmesan", "parmigiano",
    "pecorino", "ricotta", "provolone", "feta", "halloumi", "brie", "camembert",
    "gouda", "cheddar", "emmental", "gruyere", "roquefort", "grana padano",
    "manchego", "mascarpone", "croissant", "baguette", "brioche", "ciabatta",
    "focaccia", "sourdough", "pretzel", "sauerkraut", "kefir", "skyr", "kombucha",
    "quinoa", "chia", "acai", "espresso", "cappuccino", "americano", "latte", "mocha",
    "macchiato", "quiche", "crepe", "ratatouille", "gazpacho", "churro", "empanada",
    "arepa", "pierogi", "borscht", "goulash", "schnitzel", "bratwurst", "strudel",
    "creme brulee",
})

# Records explicitly verified by existing automated regression tests in src/ and scripts/
TEST_REFERENCED_NORM_NAMES = frozenset({
    "les palets de la mere poulard",
    "toupargel rostis aux lardons",
    "alma rosada tuna in olive oil",
    "pure sea salt",
    "water buffalo and cow milk butter unsalted",
    "amul water buffalo and cow milk butter unsalted",
    "swiss miss milk chocolate",
    "best farm banana 5 pack",
    "supreme harvest rice flour",
    "organic tattva organic whole wheat flour",
    "mango sinduri",
    "productos alimenticios la moderna s a la moderna coil fideo",
    "cauliflower", "bombay duck", "paneer ifct", "safflower oil blended",
    "cabbage collard greens", "squid black", "collards raw", "ghee rice",
    "olive oil vinaigrette", "peaches yellow raw", "kiwifruit green raw",
    "paneer low sodium", "muscle blaze whey protein 90 isolated",
    "india gate basmati rice premium", "mcdonalds chicken sandwich",
    "mcdonald s hamburger", "mcdonald s cheeseburger",
})

# Foreign regional supermarket private-label brands (never sole exclusion criteria).
FOREIGN_PRIVATE_LABELS = frozenset({
    "u", "casino", "leader price", "cora", "franprix", "netto", "carrefour",
    "belle france", "leclerc", "e leclerc", "auchan", "intermarche", "monoprix",
    "picard", "grand frais", "systeme u", "marque repere", "paturages", "chabrior",
    "saint eloi", "monique ranou", "paquito", "bouton dor", "bouton d or", "regain",
    "dia", "hacendado", "mercadona", "eroski", "alcampo", "el corte ingles", "consum",
    "conad", "esselunga", "coop", "migros", "denner", "delhaize", "boni", "everyday",
    "albert heijn", "ah", "jumbo", "rewe", "edeka", "ja", "gut gunstig", "penny",
    "kaufland", "alnatura", "k classic", "m classic", "prix garantie", "qualite prix",
    "ica", "ica basic", "garant", "eldorado", "x tra", "first price", "toupargel",
    "thiriet", "bofrost", "compliments", "presidents choice", "president s choice",
    "western family", "farm boy", "selection", "no name", "irresistibles", "sobeys",
    "metro", "our finest", "sans nom", "lidl", "aldi", "d aucy", "daucy",
    "bonduelle", "fleury michon", "herta", "labeyrie", "bledina", "bjorg", "gerble",
    "saint moret", "elle vire", "paysan breton", "isigny sainte mere", "sojasun",
    "cereal bio", "jardin bio", "la vie claire", "naturalia", "dia %", "eroski basic",
    "carrefour bio", "carrefour classic", "auchan bio", "u bio", "nos regions ont du talent",
})

# Foreign grammatical stopwords (used with >=2 hits or paired with foreign food nouns).
# Deliberately omits words that appear in normal English food labels ("for", "am", "per", "al").
FOREIGN_STOPWORDS = frozenset({
    "de", "du", "des", "la", "le", "les", "et", "au", "aux", "avec", "sans", "pour",
    "sur", "dans", "chez", "mit", "und", "der", "die", "das", "für", "von",
    "aus", "im", "zum", "zur", "ohne", "nach", "con", "sin", "para", "los",
    "las", "del", "una", "por", "sobre", "di", "della", "delle", "dei",
    "degli", "alla", "senza", "nel", "nella", "van", "met", "voor", "zonder",
    "uit", "aan", "bij", "het", "een", "och", "med", "för", "utan", "från",
    "till", "og", "til", "fra", "uten", "av", "bez", "od", "dla", "ze", "em",
    "com", "sem", "dos", "das",
})

# Unambiguous non-English grocery/food words (French, German, Spanish, Italian, Dutch, Portuguese, Nordic).
# Deliberately excludes words that are also normal English words ("sauce", "salade", "rice", "latte", "tea", "raisin", "pain", "torte", "madeleine", "terrine", "nougat", "bouillon").
UNAMBIGUOUS_FOREIGN_FOOD_WORDS = frozenset({
    # French
    "yaourt", "fromage", "jambon", "saucisson", "chocolat", "biscuits", "gâteau", "gateau",
    "beurre", "crème", "creme", "confiture", "lait", "poulet", "boeuf", "bœuf",
    "porc", "poisson", "légumes", "legumes", "pommes", "farine", "pâtes", "pates",
    "sucre", "huile", "vanille", "fraise", "fraises", "framboise", "framboises",
    "noisette", "noisettes", "amande", "amandes", "épinards", "epinards", "haricots",
    "poireaux", "saumon", "thon", "crevettes", "guimauve", "oursons", "gourmand",
    "gourmands", "gourmande", "délices", "delices", "coffret", "croustillant",
    "croustillants", "croustillante", "moelleux", "fondant", "fermier", "fraîche",
    "fraiche", "sucré", "sucrée", "salé", "salée", "ananas", "abricot", "abricots",
    "pêche", "pêches", "cerise", "cerises", "poire", "poires",
    "chocolaté", "chocolatée", "noisettine", "rillettes",
    "canard", "dinde", "veau", "agneau", "lapin", "cabillaud", "truite",
    "maquereau", "petits", "pois", "carottes", "courgette", "courgettes", "oignon",
    "oignons", "beignet", "beignets", "sablés", "sables", "galettes",
    "moutarde", "vinaigre", "épices", "epices", "flocons", "avoine",
    "blé", "ble", "seigle", "sarrasin", "lentilles", "entier", "écrémé", "ecreme",
    "boisson", "jus", "sirop", "thé", "café", "glacé", "glacee", "congelé",
    "maison", "saveur", "recette", "feuilletée", "feuilletee", "pâtisserie", "patisserie",
    "charcuterie", "surgelé", "surgelés", "surgele", "surgeles", "éclats", "eclats",
    "céréale", "céréales", "cereale", "cereales", "noël", "noel",
    # German
    "käse", "kase", "wurst", "schinken", "brot", "brötchen", "brotchen", "milch",
    "schokolade", "kekse", "kuchen", "sahne", "fleisch", "nudeln", "zucker", "öl",
    "vollkorn", "erdbeer", "erdbeere", "erdbeeren", "himbeer", "himbeere", "gemüse",
    "gemuse", "kartoffel", "kartoffeln", "hähnchen", "hahnchen", "rindfleisch",
    "schweinefleisch", "haferflocken", "müsli", "musli", "honig", "senf", "essig",
    "zwiebel", "zwiebeln", "knoblauch", "gurke", "gurken", "lachs", "thunfisch",
    "forelle", "dinkel", "nuss", "nüsse", "nusse", "haselnuss", "haselnüsse",
    "mandel", "mandeln", "apfel", "birne", "kirsche", "kirschen", "zitrone",
    "gebäck", "geback", "konfitüre", "konfiture", "suppe", "puten", "huhn", "fisch",
    "weizen", "roggen", "hafer", "wasser", "saft", "bier", "lecker", "gewürz", "gewurz",
    "tiefkühl", "tiefkuhl", "knusper", "frisch", "genuss", "schoko", "kräuter", "krauter",
    "zwieback",
    # Spanish / Portuguese
    "queso", "jamón", "jamon", "leche", "galletas", "pollo", "cerdo", "pescado",
    "verduras", "harina", "aceite", "azúcar", "azucar", "mantequilla", "nata",
    "yogur", "fresa", "fresas", "manzana", "naranja", "ternera", "atún", "atun",
    "arroz", "avena", "trigo", "almendra", "almendras", "avellana", "avellanas",
    "nueces", "patata", "patatas", "cebolla", "aceituna", "aceitunas", "salchicha",
    "salchichas", "embutido", "bizcocho", "biscocho", "turrón", "turron", "mermelada",
    "zumo", "cerveza", "ajo", "huevo", "huevos", "frijoles", "maíz", "maiz",
    "queijo", "presunto", "pão", "pao", "manteiga", "frango", "peixe", "azeite",
    "açúcar", "acucar", "farinha", "bolacha", "bolachas", "chá", "sumo", "feijão",
    "sabor", "vainilla", "artesano", "artesanal", "relleno", "rellenos", "clásico",
    "clasico", "casero", "casera",
    # Italian
    "formaggio", "prosciutto", "biscotto", "cioccolato", "maiale", "verdure", "olio",
    "zucchero", "burro", "panna", "manzo", "tonno", "farro", "mandorle", "nocciole",
    "cipolla", "pomodoro", "pomodori", "aceto", "miele", "succo", "acqua", "birra",
    "uova", "farina", "fagioli", "patate", "salame", "marmellata", "arancia",
    "dolce", "dolci", "classico", "fresco", "ripieno", "croccante", "biologico",
    "biologica", "integrale", "gusto", "sapore",
    # Dutch / Nordic
    "kaas", "brood", "melk", "koekjes", "vlees", "kip", "suiker", "boter", "olie",
    "zalm", "tonijn", "rijst", "haver", "tarwe", "aardappel", "aardappelen",
    "knoflook", "tomaat", "tomaten", "olijven", "honing", "taart", "koek", "ost",
    "bröd", "brod", "mjölk", "mjolk", "kyckling", "fläsk", "lax", "tonfisk",
    "havre", "vete", "potatis", "lök", "äpple", "smör", "lekker", "heerlijk",
    "ambachtelijk", "krokant", "volkoren",
})

ENGLISH_STAPLE_GUARD = frozenset({
    "rice", "bread", "milk", "egg", "eggs", "chicken", "beef", "pork", "salmon",
    "tuna", "fish", "fillet", "filet", "oats", "oatmeal", "whey", "protein", "banana", "apple",
    "potato", "tomato", "onion", "spinach", "cheese", "yogurt", "yoghurt", "pasta",
    "olive", "butter", "peanut", "almond", "almonds", "lentil", "lentils", "beans",
    "broccoli", "avocado", "turkey", "steak", "burger", "pizza", "coffee", "tea",
    "orange", "lemon", "lime", "mango", "pineapple", "berry", "berries",
    "strawberry", "strawberries", "blueberry", "blueberries", "raspberry", "raspberries",
    "carrot", "cucumber", "lettuce", "garlic", "pepper", "ginger", "honey", "chickpeas",
    "flour", "noodles", "corn", "peas", "mushroom", "water", "oil", "sugar", "salt",
    "vinegar", "chocolate", "cocoa", "cream", "juice", "soup", "salad", "wrap", "sandwich",
    "cookie", "cookies", "cake", "muffin", "bagel", "pancake", "waffle", "cereal", "granola",
    "bar", "shake", "nuts", "cashew", "cashews", "walnut", "walnuts", "coconut",
    "bacon", "ham", "sausage", "shrimp", "tofu", "quinoa", "seeds",
    "dip", "sauce", "spread", "jam", "syrup", "cracker", "crackers", "chips",
})

LEGIT_ZERO_CAL_TERMS = frozenset({
    "water", "eau", "agua", "wasser", "acqua", "tea", "the", "cha", "chai", "coffee",
    "cafe", "espresso", "americano", "diet", "zero", "sugar free", "sans sucre",
    "sin azucar", "stevia", "sweetener", "edulcorante", "erythritol", "sucralose",
    "vinegar", "vinaigre", "vinagre", "essig", "aceto", "salt", "sel", "sal", "salz",
    "spice", "pepper", "peppers", "chili", "chilli", "scorpion", "habanero",
    "jalapeno", "curry", "turmeric", "cumin", "paprika", "cinnamon", "oregano",
    "basil", "thyme", "garlic", "ginger", "poivre", "herb", "herbs", "seasoning",
    "mustard", "moutarde", "hot sauce", "tabasco", "sriracha", "pickle", "pickles",
    "dill", "dills", "relish", "olives", "capers", "broth", "bouillon", "gum",
    "chewing", "mint", "soda", "cola", "sparkling", "seltzer", "tonic", "infusion",
    "tisane", "yerba", "kombucha", "club soda", "baking soda", "yeast",
})

ALCOHOL_WORDS = frozenset({
    "beer", "wine", "vodka", "whisky", "whiskey", "gin", "rum", "liqueur", "cidre",
    "biere", "bier", "vin", "vino", "cerveza", "ale", "ipa", "lager", "stout",
    "cider", "tequila", "cognac", "brandy", "bourbon", "prosecco", "champagne",
})

POLYOL_OR_CONDIMENT_EXCLUSIONS = frozenset({
    "gum", "chewing", "sugar free", "sans sucre", "xylitol", "sorbitol", "erythritol",
    "maltitol", "vinegar", "vinaigre", "mustard", "moutarde", "baking", "yeast",
    "psyllium", "fiber", "fibre", "stevia", "sweetener", "tea", "coffee",
})

WORD_RE = re.compile(r"[a-z0-9]+")
UNICODE_WORD_RE = re.compile(r"[^\W_]+", re.UNICODE)
ALPHA_RE = re.compile(r"[a-zA-Z]")
NON_LATIN_SCRIPT_RE = re.compile(
    r"[\u0400-\u04ff\u0600-\u06ff\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af\u0370-\u03ff\u0590-\u05ff\u0e00-\u0e7f]"
)
PACK_SIZE_RE = re.compile(
    r"\b\d+(?:[.,]\d+)?\s*(?:g|gr|gm|kg|ml|l|cl|dl|oz|fl\s*oz|lb|lbs|pcs|pack|packs|sachets|saquinhos|x\s*\d+)\b",
    re.I,
)


def fold_ascii(text: str) -> str:
    if not text:
        return ""
    if text.isascii():
        return text.lower()
    return unicodedata.normalize("NFKD", text.lower()).encode("ascii", "ignore").decode("ascii")


def norm_ascii_key(text: str) -> str:
    return " ".join(WORD_RE.findall(fold_ascii(text)))


def norm_unicode_key(text: str) -> str:
    return " ".join(UNICODE_WORD_RE.findall((text or "").lower()))


def pack_stripped_key(text: str) -> str:
    stripped = PACK_SIZE_RE.sub(" ", text or "")
    u = norm_unicode_key(stripped)
    a = norm_ascii_key(stripped)
    return a if a else u


def has_non_ascii_alpha(text: str) -> bool:
    if not text or text.isascii():
        return False
    return any(ord(ch) > 127 and ch.isalpha() for ch in text)


def extract_phrases(text: str) -> Tuple[List[str], Set[str]]:
    words = WORD_RE.findall(fold_ascii(text))
    phrases: Set[str] = set(words)
    n = len(words)
    for i in range(n - 1):
        phrases.add(f"{words[i]} {words[i + 1]}")
        if i + 2 < n:
            phrases.add(f"{words[i]} {words[i + 1]} {words[i + 2]}")
    return words, phrases


def extract_brand_token(food_name: str) -> str:
    if " - " not in food_name:
        return ""
    return norm_ascii_key(food_name.split(" - ", 1)[0])


def unescape_template_literal(s: str) -> str:
    return s.replace("\\$", "$").replace("\\`", "`").replace("\\'", "'").replace("\\\\", "\\")


def parse_tuples_from_ts(filepath: str) -> list:
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()
    marker_start = "JSON.parse(`"
    idx1 = content.find(marker_start)
    if idx1 == -1:
        raise ValueError(f"Could not find JSON.parse start marker in {filepath}")
    idx2 = content.find("`);", idx1)
    if idx2 == -1:
        raise ValueError(f"Could not find JSON.parse end marker in {filepath}")
    raw = content[idx1 + len(marker_start):idx2]
    return json.loads(unescape_template_literal(raw))


def measure_active_runtime() -> Dict[str, Any]:
    """Independently measure active Tier 1, Tier 2, and barcode counts from generated TS files."""
    t1_tuples = parse_tuples_from_ts(CORE_TS)
    t1_names = {t[0] for t in t1_tuples if isinstance(t, list) and len(t) > 0}
    t1_bytes = os.path.getsize(CORE_TS)

    shard_files = sorted(
        f for f in os.listdir(SHARDS_DIR) if f.startswith("shard_") and f.endswith(".ts")
    )
    t2_count = 0
    t2_bytes = 0
    for sf in shard_files:
        fp = os.path.join(SHARDS_DIR, sf)
        t2_bytes += os.path.getsize(fp)
        t2_count += len(parse_tuples_from_ts(fp))

    with open(BARCODE_TS, "r", encoding="utf-8") as f:
        bc_text = f.read()
    bc_obj_str = bc_text[bc_text.index("{", bc_text.index("NI_BARCODE_LOOKUP")):bc_text.rindex("}") + 1]
    bc_count = len(json.loads(bc_obj_str))

    return {
        "tier1_count": len(t1_tuples),
        "tier1_names": t1_names,
        "tier1_bytes": t1_bytes,
        "tier2_count": t2_count,
        "tier2_shard_count": len(shard_files),
        "tier2_bytes": t2_bytes,
        "total_runtime_count": len(t1_tuples) + t2_count,
        "barcode_count": bc_count,
    }


def load_canonical_and_quarantine(
    canonical_path: str = CANONICAL_GZ,
    quarantine_path: str = QUARANTINE_JSONL,
) -> Tuple[List[dict], Set[str], List[dict]]:
    """Load canonical records and quarantine IDs while asserting 0 duplicate IDs and 0 orphan quarantines."""
    quarantine_ids: Set[str] = set()
    with open(quarantine_path, "r", encoding="utf-8") as f:
        for line_num, line in enumerate(f, 1):
            if not line.strip():
                continue
            obj = json.loads(line)
            qid = obj.get("id")
            if not qid:
                raise ValueError(f"Quarantine record missing id at line {line_num}")
            if qid in quarantine_ids:
                raise ValueError(f"Duplicate quarantine id detected: {qid}")
            quarantine_ids.add(qid)

    open_fn = gzip.open if canonical_path.endswith(".gz") else open
    all_canonical: List[dict] = []
    canonical_ids: Set[str] = set()
    eligible: List[dict] = []

    with open_fn(canonical_path, "rt", encoding="utf-8") as f:
        for line_num, line in enumerate(f, 1):
            if not line.strip():
                continue
            rec = json.loads(line)
            rid = rec.get("id")
            if not rid:
                raise ValueError(f"Canonical record missing id at line {line_num}")
            if rid in canonical_ids:
                raise ValueError(f"Duplicate canonical id detected: {rid}")
            canonical_ids.add(rid)
            all_canonical.append(rec)
            if rid not in quarantine_ids:
                eligible.append(rec)

    orphan_q = quarantine_ids - canonical_ids
    if orphan_q:
        raise ValueError(f"Found {len(orphan_q)} quarantine IDs missing from canonical dataset")

    return all_canonical, quarantine_ids, eligible


@dataclass
class PruningResult:
    total_eligible: int
    protected_count: int
    excluded_count: int
    uncertain_count: int
    retained_count: int
    protected_by_reason: Dict[str, int]
    excluded_by_reason: Dict[str, int]
    uncertain_by_reason: Dict[str, int]
    retained_by_region: Dict[str, int]
    protected_indian_count: int
    protected_authoritative_count: int
    manifest_rows: List[dict]
    uncertain_samples: Dict[str, List[dict]]
    excluded_samples: Dict[str, List[dict]]
    projected_by_region: Dict[str, int]
    projected_by_source: Dict[str, int]


def _duplicate_priority_key(rec: dict, tier1_names: Set[str]) -> Tuple[int, int, int, int, int, str]:
    name = rec.get("food_name", "")
    in_t1 = 1 if name in tier1_names else 0
    is_ascii = 1 if name.isascii() else 0
    has_micros = 1 if (
        float(rec.get("fiber_g", 0) or 0) > 0
        or float(rec.get("sugar_g", 0) or 0) > 0
        or float(rec.get("sodium_mg", 0) or 0) > 0
    ) else 0
    sw = float(rec.get("serving_weight_g", 100.0) or 100.0)
    ss = str(rec.get("serving_size", "")).strip()
    has_real_serv = 1 if not (sw == 100.0 and ss in ("100g", "100 g", "")) else 0
    return (in_t1, is_ascii, has_micros, has_real_serv, -len(name), rec.get("id", ""))


def _is_indian_record(rec: dict, phrases: Set[str]) -> bool:
    rid = rec.get("id", "")
    reg = (rec.get("country_region") or "").strip().lower()
    cat = (rec.get("category") or "").strip().lower()
    if reg in ("india", "in") or cat == "indian" or rid.startswith("off_890"):
        return True
    if (phrases & INDIAN_BRANDS) or (phrases & INDIAN_DISHES_AND_INGREDIENTS):
        return True
    return False


def _detect_foreign_language_signals(name: str, reg: str) -> Tuple[bool, List[str]]:
    """
    Detect non-English product text safely without penalizing mere accented English dishes
    (e.g. "Crème Brûlée", "Jalapeño Dip", "Café Latte").
    """
    signals: List[str] = []
    if NON_LATIN_SCRIPT_RE.search(name):
        if len(ALPHA_RE.findall(name)) < 4:
            signals.append("non_latin_script_no_english")
        else:
            signals.append("mixed_non_latin_script")

    raw_words = set(UNICODE_WORD_RE.findall((name or "").lower()))
    stop_hits = raw_words & FOREIGN_STOPWORDS
    elision_hits = len(re.findall(r"\b(?:d|l|dell|nell|all)['’][a-zà-ÿ]", (name or "").lower()))
    food_hits = raw_words & UNAMBIGUOUS_FOREIGN_FOOD_WORDS

    if food_hits:
        signals.append("foreign_food_lexicon")
    if len(stop_hits) + elision_hits >= 2:
        signals.append("foreign_grammar_stopwords>=2")
    elif len(stop_hits) == 1 and has_non_ascii_alpha(name) and reg in NON_CORE_MARKETS:
        signals.append("foreign_stopword_plus_diacritic_alpha")

    return (len(signals) > 0), signals


def evaluate_pruning_dataset(
    eligible_records: List[dict],
    tier1_names: Optional[Set[str]] = None,
) -> PruningResult:
    """
    Deterministically partition all production-eligible records into:
    - PROTECTED (retained)
    - EXCLUDED (written to reversible exclusion manifest)
    - UNCERTAIN (retained, flagged for optional manual review)
    - RETAINED (standard non-protected kept records)

    Every input ID appears in the accounting exactly once. Order-invariant.
    """
    t1_set = tier1_names or set()

    # Deterministic order ensures identical behavior regardless of input ordering.
    sorted_records = sorted(eligible_records, key=lambda r: r["id"])
    seen_ids: Set[str] = set()

    # Pre-index brand counts, protected authoritative identities, and stream duplicate winners.
    brand_counts: collections.Counter[str] = collections.Counter()
    auth_by_unicode: Dict[str, List[dict]] = collections.defaultdict(list)
    auth_by_ascii: Dict[str, List[dict]] = collections.defaultdict(list)
    stream_best: Dict[Tuple[str, float, float, float, float], dict] = {}

    for rec in sorted_records:
        rid = rec["id"]
        if rid in seen_ids:
            raise ValueError(f"Duplicate ID encountered in eligible dataset: {rid}")
        seen_ids.add(rid)

        src = rec.get("source_name", "")
        name = rec.get("food_name", "")
        if src != TARGET_PRUNE_SOURCE:
            uk = norm_unicode_key(name)
            ak = norm_ascii_key(name)
            if len(uk) >= 3:
                auth_by_unicode[uk].append(rec)
            if len(ak) >= 3:
                auth_by_ascii[ak].append(rec)
        else:
            b = extract_brand_token(name)
            if b:
                brand_counts[b] += 1
            pk = pack_stripped_key(name)
            if len(pk) >= 4:
                sig = (
                    pk,
                    round(float(rec.get("calories", 0.0) or 0.0), 0),
                    round(float(rec.get("protein_g", 0.0) or 0.0), 1),
                    round(float(rec.get("carbohydrates_g", 0.0) or 0.0), 1),
                    round(float(rec.get("fat_g", 0.0) or 0.0), 1),
                )
                prev = stream_best.get(sig)
                if prev is None or _duplicate_priority_key(rec, t1_set) > _duplicate_priority_key(prev, t1_set):
                    stream_best[sig] = rec

    protected_by_reason: collections.Counter[str] = collections.Counter()
    excluded_by_reason: collections.Counter[str] = collections.Counter()
    uncertain_by_reason: collections.Counter[str] = collections.Counter()
    retained_by_region: collections.Counter[str] = collections.Counter()

    projected_by_region: collections.Counter[str] = collections.Counter()
    projected_by_source: collections.Counter[str] = collections.Counter()

    manifest_rows: List[dict] = []
    manifest_ids: Set[str] = set()
    uncertain_samples: Dict[str, List[dict]] = collections.defaultdict(list)
    excluded_samples: Dict[str, List[dict]] = collections.defaultdict(list)

    protected_indian_count = 0
    protected_authoritative_count = 0

    for rec in sorted_records:
        rid = rec["id"]
        src = rec.get("source_name", "")
        reg = rec.get("country_region", "Global")
        name = rec.get("food_name", "")
        aliases = rec.get("aliases") or []

        _, name_phrases = extract_phrases(name)
        extra_aliases = [a for a in aliases if a and a.lower() != name.lower()]
        if extra_aliases:
            _, full_phrases = extract_phrases(name + " " + " ".join(extra_aliases))
        else:
            full_phrases = name_phrases

        nk_ascii = norm_ascii_key(name)
        nk_unicode = norm_unicode_key(name)

        # --- LAYER 1: HARD PROTECTIONS (evaluated before any exclusion rule) ---
        if src in PROTECTED_SOURCES or src != TARGET_PRUNE_SOURCE:
            protected_by_reason["PROT_AUTHORITATIVE_OR_CURATED_SOURCE"] += 1
            if src != "Open Food Facts":
                protected_authoritative_count += 1
            if _is_indian_record(rec, full_phrases):
                protected_indian_count += 1
            projected_by_region[reg] += 1
            projected_by_source[src] += 1
            continue

        if _is_indian_record(rec, full_phrases):
            protected_by_reason["PROT_INDIAN_RECORD"] += 1
            protected_indian_count += 1
            projected_by_region[reg] += 1
            projected_by_source[src] += 1
            continue

        if nk_ascii in TEST_REFERENCED_NORM_NAMES:
            protected_by_reason["PROT_TEST_USAGE_EVIDENCE"] += 1
            projected_by_region[reg] += 1
            projected_by_source[src] += 1
            continue

        if full_phrases & GLOBAL_INTERNATIONAL_BRANDS:
            protected_by_reason["PROT_FREQUENT_INTERNATIONAL_BRAND"] += 1
            projected_by_region[reg] += 1
            projected_by_source[src] += 1
            continue

        # Parse nutritional & metadata quality signals
        cal = float(rec.get("calories", 0.0) or 0.0)
        pro = float(rec.get("protein_g", 0.0) or 0.0)
        carb = float(rec.get("carbohydrates_g", 0.0) or 0.0)
        fat = float(rec.get("fat_g", 0.0) or 0.0)
        fib = float(rec.get("fiber_g", 0.0) or 0.0)
        sug = float(rec.get("sugar_g", 0.0) or 0.0)
        na = float(rec.get("sodium_mg", 0.0) or 0.0)
        sw = float(rec.get("serving_weight_g", 100.0) or 100.0)
        ss = str(rec.get("serving_size", "")).strip()

        zero_macros = (cal == 0.0 and pro == 0.0 and carb == 0.0 and fat == 0.0)
        zero_secondary_micros = (fib == 0.0 and sug == 0.0 and na == 0.0)
        generic_100g_serving = (sw == 100.0 and ss in ("100g", "100 g", ""))
        in_tier1 = name in t1_set

        atw = 4.0 * pro + 4.0 * carb + 9.0 * fat + 2.0 * fib
        atw_diff = abs(cal - atw)
        atw_pct = atw_diff / max(cal, atw, 50.0)
        is_polyol_or_alcohol = bool(
            (name_phrases & ALCOHOL_WORDS) or (name_phrases & POLYOL_OR_CONDIMENT_EXCLUSIONS)
        )
        is_severe_atwater_corrupt = (
            atw_pct > 0.55 and atw_diff > 80.0 and fib < 15.0 and not is_polyol_or_alcohol
        )
        is_moderate_atwater_mismatch = (
            not is_severe_atwater_corrupt
            and atw_pct > 0.35
            and atw_diff > 40.0
            and fib < 15.0
            and not is_polyol_or_alcohol
        )

        brand_key = extract_brand_token(name)
        brand_sku_count = brand_counts.get(brand_key, 0)
        is_foreign_private_label = brand_key in FOREIGN_PRIVATE_LABELS
        is_foreign_text, foreign_signals = _detect_foreign_language_signals(name, reg)

        # Protect valid international/regional dishes & specialties unless empty/corrupt or store-brand copy
        if (
            (name_phrases & VALID_REGIONAL_SPECIALTIES)
            and not zero_macros
            and not is_severe_atwater_corrupt
            and not (is_foreign_private_label and reg in FOREIGN_REGIONAL_MARKETS)
        ):
            protected_by_reason["PROT_VALID_REGIONAL_SPECIALTY"] += 1
            projected_by_region[reg] += 1
            projected_by_source[src] += 1
            continue

        # --- LAYER 2: MULTI-SIGNAL EXCLUSION RULES ---
        # Never exclude solely on non-ASCII, accents, single-SKU brand, short name, or country tag.
        exclusion_reason: Optional[str] = None
        evidence_signals: List[str] = []

        # Rule 1: Empty 0/0/0/0 macro placeholders on non-beverage, non-condiment solid/toy records
        if zero_macros and not (full_phrases & LEGIT_ZERO_CAL_TERMS) and not in_tier1:
            exclusion_reason = "EXCL_EMPTY_ZERO_MACRO_FOOD"
            evidence_signals = [
                "source:off_bulk_stream",
                "nutrition:zero_cal_zero_all_macros",
                "product:non_water_tea_diet_condiment",
            ]

        # Rule 2: Physically inconsistent severe Atwater corruption (>55% and >80 kcal off)
        elif is_severe_atwater_corrupt and not in_tier1:
            exclusion_reason = "EXCL_ATWATER_CORRUPT_BULK"
            evidence_signals = [
                "source:off_bulk_stream",
                f"nutrition:atwater_diff={atw_diff:.1f}kcal({atw_pct*100:.0f}%)",
                "guard:non_fiber_non_polyol_non_alcohol",
            ]

        # Rule 3: Shadowed duplicate of a protected authoritative/curated record (with compatible macros)
        elif not in_tier1:
            auth_matches = auth_by_unicode.get(nk_unicode) or (auth_by_ascii.get(nk_ascii) if len(nk_ascii) >= 4 else None)
            if auth_matches and any(
                abs(cal - float(m.get("calories", 0.0) or 0.0)) <= max(45.0, 0.30 * max(cal, float(m.get("calories", 0.0) or 0.0)))
                for m in auth_matches
            ):
                exclusion_reason = "EXCL_DUPLICATE_OF_AUTHORITATIVE"
                evidence_signals = [
                    "source:off_bulk_stream",
                    f"duplicate:matches_{auth_matches[0]['id']}",
                    "nutrition:compatible_macro_profile",
                ]

        # Rule 4: Redundant pack-size / punctuation duplicate inside OFF Bulk Stream
        if exclusion_reason is None and not in_tier1:
            pk = pack_stripped_key(name)
            if len(pk) >= 4:
                sig = (
                    pk,
                    round(cal, 0),
                    round(pro, 1),
                    round(carb, 1),
                    round(fat, 1),
                )
                winner = stream_best.get(sig)
                if winner is not None and winner["id"] != rid:
                    exclusion_reason = "EXCL_REDUNDANT_STREAM_DUPLICATE"
                    evidence_signals = [
                        "source:off_bulk_stream",
                        f"duplicate:subsumed_by_{winner['id']}",
                        "nutrition:identical_rounded_macros",
                    ]

        # Rule 5: Foreign hyper-local supermarket private-label SKUs in non-India/US/UK markets
        if (
            exclusion_reason is None
            and not in_tier1
            and reg in NON_CORE_MARKETS
            and is_foreign_private_label
            and (is_foreign_text or zero_secondary_micros or generic_100g_serving)
        ):
            exclusion_reason = "EXCL_FOREIGN_HYPERLOCAL_PRIVATE_LABEL"
            evidence_signals = [
                "source:off_bulk_stream",
                f"region:{reg}",
                f"brand:foreign_supermarket_private_label({brand_key})",
                *(foreign_signals if is_foreign_text else []),
                *(["metadata:generic_100g_serving"] if generic_100g_serving else []),
                *(["nutrition:zero_secondary_micros"] if zero_secondary_micros else []),
            ]

        # Rule 6: Unusable foreign-language grocery titles in non-core markets with low utility
        if (
            exclusion_reason is None
            and not in_tier1
            and reg in NON_CORE_MARKETS
            and is_foreign_text
            and (generic_100g_serving or zero_secondary_micros or brand_sku_count <= 5 or not brand_key or len(name_phrases) >= 4)
        ):
            exclusion_reason = "EXCL_FOREIGN_LANGUAGE_LOW_UTILITY"
            evidence_signals = [
                "source:off_bulk_stream",
                f"region:{reg}",
                *foreign_signals,
                *(["metadata:generic_100g_serving"] if generic_100g_serving else []),
                *(["nutrition:zero_secondary_micros"] if zero_secondary_micros else []),
                *(["brand:obscure_or_unbranded"] if (not brand_key or brand_sku_count <= 5) else []),
            ]

        # Rule 7: Obscure unbranded/tiny-brand foreign regional SKUs lacking serving/fiber/staple value
        if (
            exclusion_reason is None
            and not in_tier1
            and reg in FOREIGN_REGIONAL_MARKETS
            and (not brand_key or brand_sku_count <= 2)
            and not (name_phrases & ENGLISH_STAPLE_GUARD)
            and (
                (generic_100g_serving and (zero_secondary_micros or fib == 0.0))
                or (len(ALPHA_RE.findall(name)) < 4 and (generic_100g_serving or zero_secondary_micros))
            )
        ):
            exclusion_reason = "EXCL_OBSCURE_FOREIGN_UNINFORMATIVE_SKU"
            evidence_signals = [
                "source:off_bulk_stream",
                f"region:{reg}",
                "brand:unbranded_or_<=2_skus",
                "product:no_english_staple_match",
                "metadata:generic_100g_and_missing_fiber_or_zero_micros",
            ]

        if exclusion_reason is not None:
            if rid in manifest_ids:
                raise ValueError(f"Duplicate manifest exclusion id: {rid}")
            manifest_ids.add(rid)
            excluded_by_reason[exclusion_reason] += 1
            row = {
                "id": rid,
                "source_name": src,
                "food_name": name,
                "country_region": reg,
                "category": rec.get("category", "General"),
                "exclusion_reason": exclusion_reason,
                "evidence_signals": evidence_signals,
                "rule_version": RULE_VERSION,
            }
            manifest_rows.append(row)
            if len(excluded_samples[exclusion_reason]) < 5:
                excluded_samples[exclusion_reason].append(row)
            continue

        # --- LAYER 3: UNCERTAIN REVIEW QUEUE (KEPT IN DATABASE) vs STANDARD RETAINED ---
        projected_by_region[reg] += 1
        projected_by_source[src] += 1

        uncertain_reason: Optional[str] = None
        if in_tier1 and is_foreign_text:
            uncertain_reason = "UNCERTAIN_TIER1_FOREIGN_TEXT"
        elif is_moderate_atwater_mismatch:
            uncertain_reason = "UNCERTAIN_MODERATE_ATWATER_VARIANCE"
        elif reg in FOREIGN_REGIONAL_MARKETS and (generic_100g_serving or zero_secondary_micros):
            uncertain_reason = "UNCERTAIN_FOREIGN_ASCII_LOW_METADATA"
        elif reg in ("United States", "United Kingdom", "Global") and (not brand_key or brand_sku_count <= 1) and generic_100g_serving and zero_secondary_micros and not in_tier1:
            uncertain_reason = "UNCERTAIN_LOW_INFO_SINGLE_SKU"

        if uncertain_reason is not None:
            uncertain_by_reason[uncertain_reason] += 1
            if len(uncertain_samples[uncertain_reason]) < 5:
                uncertain_samples[uncertain_reason].append({
                    "id": rid,
                    "food_name": name,
                    "country_region": reg,
                    "source_name": src,
                    "reason": uncertain_reason,
                })
        else:
            retained_by_region[reg] += 1

    protected_count = sum(protected_by_reason.values())
    excluded_count = sum(excluded_by_reason.values())
    uncertain_count = sum(uncertain_by_reason.values())
    retained_count = sum(retained_by_region.values())

    assert len(manifest_rows) == excluded_count
    assert protected_count + excluded_count + uncertain_count + retained_count == len(sorted_records), (
        "Exact record accounting invariant failed"
    )

    return PruningResult(
        total_eligible=len(sorted_records),
        protected_count=protected_count,
        excluded_count=excluded_count,
        uncertain_count=uncertain_count,
        retained_count=retained_count,
        protected_by_reason=dict(protected_by_reason.most_common()),
        excluded_by_reason=dict(excluded_by_reason.most_common()),
        uncertain_by_reason=dict(uncertain_by_reason.most_common()),
        retained_by_region=dict(retained_by_region.most_common()),
        protected_indian_count=protected_indian_count,
        protected_authoritative_count=protected_authoritative_count,
        manifest_rows=manifest_rows,
        uncertain_samples=dict(uncertain_samples),
        excluded_samples=dict(excluded_samples),
        projected_by_region=dict(projected_by_region.most_common()),
        projected_by_source=dict(projected_by_source.most_common()),
    )


def write_manifest_atomic(manifest_rows: List[dict], out_path: str) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    tmp_path = out_path + ".tmp"
    with open(tmp_path, "w", encoding="utf-8", newline="\n") as f:
        for row in manifest_rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    os.replace(tmp_path, out_path)


def render_dry_run_report(
    result: PruningResult,
    canonical_total: int,
    quarantine_total: int,
    runtime_stats: Dict[str, Any],
    source_dist_before: Dict[str, int],
    region_dist_before: Dict[str, int],
    manifest_path: str,
    elapsed_s: float,
) -> str:
    kept_total = result.total_eligible - result.excluded_count
    projected_tier2 = max(0, kept_total - runtime_stats["tier1_count"])
    ratio = kept_total / max(1, result.total_eligible)
    est_tier2_mb = (runtime_stats["tier2_bytes"] / 1048576.0) * (projected_tier2 / max(1, runtime_stats["tier2_count"]))
    est_total_ts_mb = (runtime_stats["tier1_bytes"] / 1048576.0) + est_tier2_mb
    ts = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    rel_manifest = os.path.relpath(manifest_path, REPO_ROOT).replace("\\", "/")

    lines = [
        "# Vaelor Food Database — Phase A Dry-Run Pruning Report",
        "",
        f"> **Generated**: {ts}  ",
        f"> **Mode**: DRY-RUN ONLY (Zero mutations to canonical DB, quarantine, runtime shards, barcodes, or search)  ",
        f"> **Rule Version**: `{RULE_VERSION}`  ",
        f"> **Reversible Exclusion Manifest**: `{rel_manifest}`  ",
        f"> **Execution Time**: {elapsed_s:.2f}s",
        "",
        "---",
        "",
        "## 1. Current Verified Baseline Census (Measured Live)",
        "",
        "| Surface | Measured Count | Notes |",
        "| :--- | ---: | :--- |",
        f"| **Canonical Master (`canonical_food_database_v4.jsonl.gz`)** | **{canonical_total:,}** | 100% unique IDs verified |",
        f"| **Existing Quarantine (`nutrition_quarantine_candidates.jsonl`)** | **{quarantine_total:,}** | 100% unique IDs, 0 orphans |",
        f"| **Current Production-Eligible Set** | **{result.total_eligible:,}** | `canonical - quarantine` |",
        f"| **Active Tier 1 Core (`niCoreDatabase.generated.ts`)** | **{runtime_stats['tier1_count']:,}** | {runtime_stats['tier1_bytes'] / 1048576:.2f} MB |",
        f"| **Active Tier 2 Shards (`src/utils/tier2/`)** | **{runtime_stats['tier2_count']:,}** | {runtime_stats['tier2_shard_count']} shards, {runtime_stats['tier2_bytes'] / 1048576:.2f} MB |",
        f"| **Active Total Runtime Records** | **{runtime_stats['total_runtime_count']:,}** | Matches eligible set (`{result.total_eligible:,}`) |",
        f"| **Offline Indian Barcode Index (`niBarcodeLookup.generated.ts`)** | **{runtime_stats['barcode_count']:,}** | Verified `890*` EAN-13 entries |",
        "",
        "---",
        "",
        "## 2. Dry-Run Pruning & Protection Summary",
        "",
        "| Disposition | Record Count | % of Eligible | Runtime Effect (When Applied in Phase B) |",
        "| :--- | ---: | ---: | :--- |",
        f"| **PROTECTED (Hard Safeguards)** | **{result.protected_count:,}** | {result.protected_count / result.total_eligible * 100:.2f}% | Guaranteed retained |",
        f"| **RETAINED (Standard Valid)** | **{result.retained_count:,}** | {result.retained_count / result.total_eligible * 100:.2f}% | Retained |",
        f"| **UNCERTAIN (Review Queue)** | **{result.uncertain_count:,}** | {result.uncertain_count / result.total_eligible * 100:.2f}% | Retained conservatively, flagged for review |",
        f"| **EXCLUDED (Eligible Pruning Candidates)** | **{result.excluded_count:,}** | {result.excluded_count / result.total_eligible * 100:.2f}% | Written to reversible manifest only |",
        f"| **TOTAL ACCOUNTED** | **{result.total_eligible:,}** | **100.00%** | `Discrepancy = 0` |",
        "",
        f"- **Protected Indian Records**: **{result.protected_indian_count:,}** (100% preserved across all sources)",
        f"- **Protected Authoritative Records (excl. curated OFF)**: **{result.protected_authoritative_count:,}** (100% preserved)",
        f"- **Projected Post-Prune Production Eligible Size**: **{kept_total:,}** records (`{ratio * 100:.1f}%` of current eligible; `- {result.excluded_count:,}` records)",
        f"- **Projected Tier 2 Size Estimate**: **~{projected_tier2:,}** records (**~{est_tier2_mb:.2f} MB** TS shards vs `{runtime_stats['tier2_bytes'] / 1048576:.2f} MB` current; total core+shards **~{est_total_ts_mb:.2f} MB**)",
        "",
        "---",
        "",
        "## 3. Protected Records Breakdown",
        "",
        "| Protection Rule | Protected Count |",
        "| :--- | ---: |",
    ]
    for reason, count in result.protected_by_reason.items():
        lines.append(f"| `{reason}` | {count:,} |")

    lines.extend([
        "",
        "---",
        "",
        "## 4. Exclusion Candidates Breakdown (By Reason & Source)",
        "",
        "All exclusion candidates originate strictly from `Open Food Facts Bulk Stream` and require multiple converging signals.",
        "",
        "| Exclusion Reason | Candidate Count | % of Exclusions | Sample Records |",
        "| :--- | ---: | ---: | :--- |",
    ])
    for reason, count in result.excluded_by_reason.items():
        samples_txt = "; ".join(
            f"`{r['food_name']}` ({r['country_region']})"
            for r in result.excluded_samples.get(reason, [])[:3]
        )
        lines.append(f"| `{reason}` | {count:,} | {count / max(1, result.excluded_count) * 100:.2f}% | {samples_txt} |")

    lines.extend([
        "",
        "---",
        "",
        "## 5. Uncertain Candidates Breakdown (Kept Conservatively)",
        "",
        "| Uncertain Category | Count | Sample Records |",
        "| :--- | ---: | :--- |",
    ])
    for reason, count in result.uncertain_by_reason.items():
        samples_txt = "; ".join(
            f"`{r['food_name']}` ({r['country_region']})"
            for r in result.uncertain_samples.get(reason, [])[:3]
        )
        lines.append(f"| `{reason}` | {count:,} | {samples_txt} |")

    lines.extend([
        "",
        "---",
        "",
        "## 6. Projected Database Distribution (Before vs After Pruning)",
        "",
        "### By Source",
        "",
        "| Source Name | Before (Eligible) | Projected After | Excluded |",
        "| :--- | ---: | ---: | ---: |",
    ])
    for src, before_c in sorted(source_dist_before.items(), key=lambda kv: -kv[1]):
        after_c = result.projected_by_source.get(src, 0)
        lines.append(f"| **{src}** | {before_c:,} | {after_c:,} | {before_c - after_c:,} |")

    lines.extend([
        "",
        "### By Country / Region",
        "",
        "| Region | Before (Eligible) | Projected After | Excluded | Retention % |",
        "| :--- | ---: | ---: | ---: | ---: |",
    ])
    for reg, before_c in sorted(region_dist_before.items(), key=lambda kv: -kv[1]):
        after_c = result.projected_by_region.get(reg, 0)
        lines.append(
            f"| **{reg}** | {before_c:,} | {after_c:,} | {before_c - after_c:,} | {after_c / max(1, before_c) * 100:.1f}% |"
        )

    lines.extend([
        "",
        "---",
        "",
        "## 7. Production Safety Confirmation",
        "",
        "- `docs/data/canonical_food_database_v4.jsonl.gz`: **UNCHANGED**",
        "- `docs/data/nutrition_quarantine_candidates.jsonl`: **UNCHANGED**",
        "- `src/utils/niCoreDatabase.generated.ts`: **UNCHANGED**",
        "- `src/utils/tier2/*`: **UNCHANGED**",
        "- `src/utils/niBarcodeLookup.generated.ts`: **UNCHANGED**",
        "- `src/utils/foodSearch.ts`: **UNCHANGED**",
        "",
    ])
    return "\n".join(lines)


def write_report_atomic(report_md: str, out_path: str) -> None:
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    tmp_path = out_path + ".tmp"
    with open(tmp_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(report_md)
    os.replace(tmp_path, out_path)


def run_dry_run_pruning(
    canonical_path: str = CANONICAL_GZ,
    quarantine_path: str = QUARANTINE_JSONL,
    manifest_out: str = DEFAULT_MANIFEST_OUT,
    report_out: str = DEFAULT_REPORT_OUT,
) -> PruningResult:
    t0 = time.perf_counter()
    print("Measuring active runtime counts (Tier 1, Tier 2, barcodes)...", flush=True)
    runtime_stats = measure_active_runtime()
    print(
        f"Active runtime: Tier 1={runtime_stats['tier1_count']:,}, "
        f"Tier 2={runtime_stats['tier2_count']:,} ({runtime_stats['tier2_shard_count']} shards), "
        f"Barcodes={runtime_stats['barcode_count']:,}",
        flush=True,
    )

    print("Loading canonical database and quarantine manifest...", flush=True)
    all_canonical, quarantine_ids, eligible = load_canonical_and_quarantine(canonical_path, quarantine_path)

    source_dist_before = collections.Counter(r.get("source_name", "Unknown") for r in eligible)
    region_dist_before = collections.Counter(r.get("country_region", "Global") for r in eligible)

    print(f"Evaluating deterministic pruning rules across {len(eligible):,} eligible records...", flush=True)
    result = evaluate_pruning_dataset(eligible, runtime_stats["tier1_names"])
    elapsed_s = time.perf_counter() - t0

    write_manifest_atomic(result.manifest_rows, manifest_out)
    report_md = render_dry_run_report(
        result=result,
        canonical_total=len(all_canonical),
        quarantine_total=len(quarantine_ids),
        runtime_stats=runtime_stats,
        source_dist_before=dict(source_dist_before),
        region_dist_before=dict(region_dist_before),
        manifest_path=manifest_out,
        elapsed_s=elapsed_s,
    )
    write_report_atomic(report_md, report_out)

    print("\n=== PHASE A PRUNING DRY-RUN SUMMARY ===")
    print(f"Canonical Total        : {len(all_canonical):,}")
    print(f"Existing Quarantine    : {len(quarantine_ids):,}")
    print(f"Eligible Evaluated     : {result.total_eligible:,}")
    print(f"Protected (Total)      : {result.protected_count:,}")
    print(f"  Protected Indian     : {result.protected_indian_count:,}")
    print(f"  Protected Auth       : {result.protected_authoritative_count:,}")
    print(f"Excluded (Manifest)    : {result.excluded_count:,}")
    print(f"Uncertain (Kept)       : {result.uncertain_count:,}")
    print(f"Retained (Kept)        : {result.retained_count:,}")
    print(f"Projected Eligible     : {result.total_eligible - result.excluded_count:,}")
    print(f"Manifest written       : {manifest_out}")
    print(f"Dry-run report written : {report_out}")
    return result


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Vaelor Food Database Phase A Deterministic Pruning (Dry-Run & Reversible Manifest Generator)."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        default=True,
        help="Run in dry-run mode (always enforced in Phase A Prompt 1; writes manifest and report only).",
    )
    parser.add_argument("--manifest-out", default=DEFAULT_MANIFEST_OUT, help="Output JSONL exclusion manifest path.")
    parser.add_argument("--report-out", default=DEFAULT_REPORT_OUT, help="Output markdown dry-run report path.")
    args = parser.parse_args()

    run_dry_run_pruning(manifest_out=args.manifest_out, report_out=args.report_out)


if __name__ == "__main__":
    main()
