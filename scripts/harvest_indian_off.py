#!/usr/bin/env python3
"""
harvest_indian_off.py — Complete Open Food Facts EOF streaming Indian product harvester
and Phase A atomic database updater for Vaelor.

Key invariants:
- Streams complete OFF bulk CSV dump to true EOF (never early-stops or barcode-samples).
- Strict physical/Atwater validation without fabricating missing nutrition values.
- Indian brand normalization & display-name formatting matching Vaelor conventions.
- Preserves existing canonical, quarantined, and reversible prune exclusion sets cleanly.
"""

from __future__ import annotations

import argparse
import collections
import csv
import gzip
import io
import json
import math
import os
import re
import sys
import time
import urllib.request
from typing import Dict, Iterable, List, Optional, Set, Tuple

sys.stdout.reconfigure(encoding="utf-8")
csv.field_size_limit(10 * 1024 * 1024)

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

from food_db_checks import (
    classify_preparation_state,
    extract_piece_weight_g,
    is_pure_oil_or_fat_product,
    is_sodium_valid,
    load_active_exclusion_ids,
)
from ingest_phase2_expansion import _normalize_region_tokens
from prune_food_database import (
    FOREIGN_PRIVATE_LABELS,
    FOREIGN_STOPWORDS,
    LEGIT_ZERO_CAL_TERMS,
    UNAMBIGUOUS_FOREIGN_FOOD_WORDS,
    has_non_ascii_alpha,
    norm_ascii_key,
    norm_unicode_key,
)
from validate_food_database import validate_production_record

OFF_STREAM_URL = "https://static.openfoodfacts.org/data/en.openfoodfacts.org.products.csv.gz"
CANONICAL_GZ = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl.gz")
QUARANTINE_JSONL = os.path.join(REPO_ROOT, "docs", "data", "nutrition_quarantine_candidates.jsonl")
PRUNE_MANIFEST_JSONL = os.path.join(REPO_ROOT, "docs", "data", "food_prune_exclusions_manifest.jsonl")
STAGED_INDIAN_CANDIDATES = os.path.join(REPO_ROOT, "docs", "data", "phase_a_indian_off_candidates.jsonl")
STAGED_INDIAN_BARCODES_890 = os.path.join(REPO_ROOT, "docs", "data", "phase_a_indian_barcodes_890.jsonl")
PHASE_A_REPORT_MD = os.path.join(REPO_ROOT, "docs", "data", "phase_a_completion_report.md")

INDIAN_COUNTRY_TOKENS = frozenset({"en:india", "india", "in", "fr:inde", "en:bharat"})
INDIAN_EAN13_RE = re.compile(r"^890\d{10}$")
VALID_CODE_RE = re.compile(r"^[0-9A-Za-z_-]{4,32}$")
ALPHA_RE = re.compile(r"[A-Za-z]")
UNICODE_ALPHA_RE = re.compile(r"[^\W\d_]", re.UNICODE)
CONTROL_OR_MOJIBAKE_RE = re.compile(r"[\x00-\x1f\uFFFD]")
SERVING_CLEAN_RE = re.compile(r"[^\x20-\x7E\u00A0-\u024F]")

DUMMY_PRODUCT_NAMES = frozenset({
    "test", "dummy", "sample", "unknown", "unknown product", "product",
    "food", "item", "na", "n a", "none", "null", "asdf", "qwerty",
    "xxx", "abc", "no name", "sans nom", "sin nombre", "unnamed", "temp",
})

NON_FOOD_PATTERNS = re.compile(
    r"\b(?:shampoo\w*|conditioner\w*|body\s*wash|face\s*wash|hand\s*wash|soap\w*|toothpaste|dentifrice|"
    r"lotion\w*|sunscreen|moisturizer|moisturiser|deodorant|perfume\w*|cologne|cosmetic\w*|shaving|"
    r"detergent\w*|dishwash\w*|cleaner|sanitizer|sanitiser|mosquito|agarbatti|incense|dhoop|"
    r"cat\s*food|dog\s*food|pet\s*food|bird\s*food|fish\s*food|animal\s*feed|goat\s*feed|cattle\s*feed|"
    r"poultry\s*feed|feed\s*grade|hair\s*oil|beard\s*oil|essential\s*oil|massage\s*oil|body\s*oil|"
    r"cold\s*cream|face\s*cream|hand\s*cream|night\s*cream|day\s*cream|skin\s*cream|anti[\s-]*aging|"
    r"cough\s*syrup|ointment|balm|mouthwash|lipstick|kajal|eyeliner|foundation\s*cream|"
    r"laundry|floor\s*cleaner|toilet\s*cleaner|bleach|disinfectant)\b",
    re.I,
)

# Parent-company or variant brand aliases mapped to canonical Vaelor brand casing
CANONICAL_INDIAN_BRANDS: Dict[str, str] = {
    "amul": "Amul",
    "amul india": "Amul",
    "gcmmf": "Amul",
    "mother dairy": "Mother Dairy",
    "nandini": "Nandini",
    "kmf nandini": "Nandini",
    "milky mist": "Milky Mist",
    "akshayakalpa": "Akshayakalpa",
    "country delight": "Country Delight",
    "govardhan": "Gowardhan",
    "gowardhan": "Gowardhan",
    "amulya": "Amulya",
    "epigamia": "Epigamia",
    "id": "iD Fresh",
    "id fresh": "iD Fresh",
    "id fresh food": "iD Fresh",
    "mtr": "MTR",
    "mtr foods": "MTR",
    "haldiram": "Haldiram's",
    "haldirams": "Haldiram's",
    "haldiram s": "Haldiram's",
    "haldiram's": "Haldiram's",
    "bikaji": "Bikaji",
    "bikano": "Bikano",
    "balaji": "Balaji Wafers",
    "balaji wafers": "Balaji Wafers",
    "chitale": "Chitale Bandhu",
    "chitale bandhu": "Chitale Bandhu",
    "tata": "Tata",
    "tata sampann": "Tata Sampann",
    "tata consumer": "Tata Consumer",
    "tata tea": "Tata Tea",
    "itc": "ITC",
    "aashirvaad": "Aashirvaad",
    "sunfeast": "Sunfeast",
    "bingo": "Bingo!",
    "yippee": "YiPPee!",
    "parle": "Parle",
    "parle agro": "Parle Agro",
    "parle products": "Parle",
    "britannia": "Britannia",
    "britannia industries": "Britannia",
    "pintola": "Pintola",
    "myfitness": "MyFitness",
    "my fitness": "MyFitness",
    "alpino": "Alpino",
    "yoga bar": "Yoga Bar",
    "yogabar": "Yoga Bar",
    "the whole truth": "The Whole Truth",
    "whole truth": "The Whole Truth",
    "muscleblaze": "MuscleBlaze",
    "muscle blaze": "MuscleBlaze",
    "optimum nutrition": "Optimum Nutrition",
    "dabur": "Dabur",
    "patanjali": "Patanjali",
    "patanjali ayurved": "Patanjali",
    "baidyanath": "Baidyanath",
    "sri sri tattva": "Sri Sri Tattva",
    "zandu": "Zandu",
    "himalaya": "Himalaya",
    "fortune": "Fortune",
    "saffola": "Saffola",
    "marico": "Marico",
    "organic tattva": "Organic Tattva",
    "24 mantra": "24 Mantra Organic",
    "24 mantra organic": "24 Mantra Organic",
    "india gate": "India Gate",
    "indiagate": "India Gate",
    "daawat": "Daawat",
    "kohinoor": "Kohinoor",
    "lal qilla": "Lal Qilla",
    "mdh": "MDH",
    "everest": "Everest",
    "catch": "Catch",
    "badshah": "Badshah",
    "suhana": "Suhana",
    "ramdev": "Ramdev",
    "eastern": "Eastern",
    "chings": "Ching's Secret",
    "ching s": "Ching's Secret",
    "ching's": "Ching's Secret",
    "ching's secret": "Ching's Secret",
    "maggi": "Maggi",
    "nestle": "Nestlé",
    "nestlé": "Nestlé",
    "nestle india": "Nestlé",
    "cadbury": "Cadbury",
    "mondelez": "Cadbury",
    "bournvita": "Bournvita",
    "horlicks": "Horlicks",
    "complan": "Complan",
    "protinex": "Protinex",
    "ensure": "Ensure",
    "boost": "Boost",
    "glucon d": "Glucon-D",
    "rasna": "Rasna",
    "paper boat": "Paper Boat",
    "raw pressery": "Raw Pressery",
    "maaza": "Maaza",
    "frooti": "Frooti",
    "slice": "Slice",
    "tropicana": "Tropicana",
    "real": "Réal",
    "thums up": "Thums Up",
    "limca": "Limca",
    "bisleri": "Bisleri",
    "kinley": "Kinley",
    "coca cola": "Coca-Cola",
    "pepsi": "Pepsi",
    "pepsico": "Pepsi",
    "lays": "Lay's",
    "lay s": "Lay's",
    "lay's": "Lay's",
    "kurkure": "Kurkure",
    "doritos": "Doritos",
    "too yumm": "Too Yumm!",
    "slurrp farm": "Slurrp Farm",
    "bagrrys": "Bagrry's",
    "bagrry s": "Bagrry's",
    "bagrry's": "Bagrry's",
    "kelloggs": "Kellogg's",
    "kellogg s": "Kellogg's",
    "kellogg's": "Kellogg's",
    "quaker": "Quaker",
    "kissan": "Kissan",
    "veeba": "Veeba",
    "funfoods": "Dr. Oetker FunFoods",
    "dr oetker": "Dr. Oetker FunFoods",
    "wingreens": "Wingreens Farms",
    "del monte": "Del Monte",
    "tops": "Tops",
    "gits": "Gits",
    "priya": "Priya",
    "mai": "Maiyas",
    "maiyas": "Maiyas",
    "vadilal": "Vadilal",
    "havmor": "Havmor",
    "kwality walls": "Kwality Wall's",
    "kwality wall s": "Kwality Wall's",
    "kwality wall's": "Kwality Wall's",
    "hamdard": "Hamdard",
    "rooh afza": "Hamdard",
    "bru": "Bru",
    "nescafe": "Nescafé",
    "nescafé": "Nescafé",
    "brooke bond": "Brooke Bond",
    "taj mahal": "Brooke Bond Taj Mahal",
    "red label": "Brooke Bond Red Label",
    "wagh bakri": "Wagh Bakri",
    "society": "Society Tea",
    "knorr": "Knorr",
    "wai wai": "Wai Wai",
    "top ramen": "Top Ramen",
    "nissin": "Nissin",
    "amrutanjan": "Amrutanjan",
    "organic india": "Organic India",
    "kapiva": "Kapiva",
    "plix": "Plix",
    "oziva": "OZiva",
    "wellbeing nutrition": "Wellbeing Nutrition",
    "fast up": "Fast&Up",
    "fast&up": "Fast&Up",
    "nakpro": "Nakpro",
    "avvatar": "Avvatar",
    "as it is": "AS-IT-IS",
    "as it is nutrition": "AS-IT-IS",
    "ritebite": "RiteBite Max Protein",
    "max protein": "RiteBite Max Protein",
    "urban platter": "Urban Platter",
    "happilo": "Happilo",
    "farmley": "Farmley",
    "nutraj": "Nutraj",
    "tulsi": "Tulsi",
    "rostaa": "Rostaa",
    "cornitos": "Cornitos",
    "makino": "Makino",
    "acti ii": "Act II",
    "act ii": "Act II",
    "ferrero": "Ferrero",
    "kinder": "Kinder",
    "oreo": "Oreo",
    "mcvities": "McVitie's",
    "mcvitie s": "McVitie's",
    "lotus biscoff": "Lotus Biscoff",
    "herbalife": "Herbalife",
    "amway": "Amway Nutrilite",
    "nutrilite": "Nutrilite",
    "supreme harvest": "Supreme Harvest",
    "good life": "Reliance Good Life",
    "best farm": "Best Farm",
    "bb royal": "bb Royal",
    "bigbasket": "BigBasket",
    "fresho": "Fresho",
    "tasties": "Tasties",
    "super saver": "Super Saver",
    "healthy life": "Healthy Life",
    "d mart": "DMart",
    "dmart": "DMart",
    "premia": "Premia",
    "24 mantra organic": "24 Mantra Organic",
    "more": "More",
    "spencers": "Spencer's",
    "heritage": "Heritage",
    "dodla": "Dodla Dairy",
    "hatsun": "Hatsun",
    "arokya": "Arokya",
    "arun": "Arun Icecreams",
    "ibaco": "ibaco",
    "verka": "Verka",
    "saras": "Saras",
    "vita": "Vita",
    "sanchi": "Sanchi",
    "sudha": "Sudha Dairy",
    "omfed": "OMFED",
    "milma": "Milma",
    "aavin": "Aavin",
    "vijaya": "Vijaya Dairy",
    "sumul": "Sumul",
    "chitale": "Chitale Bandhu",
    "prabhat": "Prabhat",
    "parle g": "Parle-G",
    "parle-g": "Parle-G",
}

KNOWN_INDIAN_SUBBRAND_FIRST = frozenset({
    "aashirvaad", "sunfeast", "bingo", "yippee", "maggi", "bournvita",
    "kissan", "lays", "lay s", "lay's", "kurkure", "doritos", "horlicks",
    "taaza", "gold", "parle g", "parle-g", "amul", "mother dairy",
    "haldiram", "haldirams", "haldiram's", "bikaji", "pintola",
    "yoga bar", "the whole truth", "muscleblaze", "tata sampann",
    "organic tattva", "india gate", "daawat", "mtr", "id fresh",
})

GENERIC_CONGLOMERATES = frozenset({
    "itc", "itc limited", "hindustan unilever", "hul", "unilever",
    "pepsico", "nestle", "nestlé", "mondelez", "mondelez international",
    "mondelez india", "gcmmf", "gujarat cooperative milk marketing federation",
    "marico", "dabur india", "britannia industries", "tata consumer products",
    "reliance retail", "future consumer", "adani wilmar",
})

INDIAN_SPECIFIC_WORDS = frozenset({
    "paneer", "dahi", "curd", "ghee", "lassi", "chaas", "buttermilk",
    "masala", "biryani", "pulao", "roti", "chapati", "paratha", "naan",
    "bhujia", "namkeen", "sev", "mixture", "chivda", "chiwda", "khakhra",
    "dhokla", "thepla", "idli", "dosa", "vada", "sambar", "rasam", "upma",
    "poha", "khichdi", "halwa", "laddu", "ladoo", "barfi", "burfi", "peda",
    "gulab jamun", "rasgulla", "jalebi", "soan papdi", "chikki", "gajak",
    "mathri", "papad", "appalam", "murukku", "chakli", "achaar", "pickle",
    "chutney", "atta", "maida", "besan", "sooji", "suji", "rava", "dal",
    "daal", "moong", "toor", "arhar", "urad", "chana", "rajma", "chole",
    "makhana", "sattu", "ragi", "bajra", "jowar", "chai", "thandai",
    "badam", "kaju", "pista", "kesar", "elaichi", "jeera", "ajwain",
    "hing", "haldi", "mirchi", "aam", "imli", "kokum", "amla", "jaggery", "gur",
    "rusk", "khari", "toast", "biscuit", "cookies", "noodles", "vermicelli",
    "paan", "supari", "saunf", "mukwas", "mukhwas",
})

ALCOHOL_WORDS = frozenset({
    "beer", "wine", "vodka", "whisky", "whiskey", "gin", "rum", "liqueur",
    "cidre", "cider", "bierre", "biere", "bier", "cerveza", "birra", "brut",
    "champagne", "prosecco", "tequila", "brandy", "cognac", "sake", "soju",
    "alcohol", "alcoholic", "lager", "ipa", "ale", "stout",
})

POLYOL_OR_GUM_WORDS = frozenset({
    "gum", "chewing", "mentos", "tic tac", "mints", "mint", "xylitol",
    "sorbitol", "maltitol", "erythritol", "isomalt", "stevia", "monk fruit",
    "sugar free", "sugar-free", "polyol", "polyols", "pastilles",
})

CATEGORY_STOPWORDS = frozenset({"none", "null", "unknown"})


def _parse_finite_float(val: object) -> Optional[float]:
    if val is None:
        return None
    s = str(val).strip()
    if not s or s.lower() in ("none", "null", "nan", "inf", "-inf", "na", "n/a"):
        return None
    try:
        num = float(s)
    except ValueError:
        return None
    if not math.isfinite(num):
        return None
    return num


def clean_barcode(raw_code: str, raw_url: str = "") -> str:
    code = (raw_code or "").strip()
    if not code and raw_url:
        code = raw_url.rstrip("/").split("/")[-1].strip()
    if not code or not VALID_CODE_RE.match(code):
        return ""
    return code


def normalize_indian_brand(raw_brand: str) -> str:
    """
    Normalize OFF comma/semicolon-separated `brands` field into a single clean canonical brand.
    Prefers specific consumer product brands over conglomerate parent names.
    """
    raw = str(raw_brand or "").strip()
    if not raw or CONTROL_OR_MOJIBAKE_RE.search(raw):
        return ""

    raw_parts = [re.sub(r"^[a-z]{2,3}:", "", p.strip()) for p in re.split(r"[,;|]+", raw)]
    candidates: List[str] = []
    seen_norm = set()

    for part in raw_parts:
        clean = re.sub(r"\s+", " ", part).strip(" -_.,'\"")
        if not clean or len(clean) < 2:
            continue
        if clean.lower() in CATEGORY_STOPWORDS:
            continue
        nk = norm_ascii_key(clean) or norm_unicode_key(clean)
        if not nk or nk in seen_norm:
            continue
        seen_norm.add(nk)
        mapped = CANONICAL_INDIAN_BRANDS.get(nk)
        if mapped:
            candidates.append(mapped)
        else:
            # Smart title-case only when OFF stores all-lower or ALL-CAPS
            if clean.islower() or clean.isupper():
                candidates.append(clean.title())
            else:
                candidates.append(clean)

    if not candidates:
        return ""

    # Prefer well-known sub-brand over conglomerate (e.g. "ITC, Aashirvaad" -> "Aashirvaad")
    for cand in candidates:
        nk = norm_ascii_key(cand)
        if nk in KNOWN_INDIAN_SUBBRAND_FIRST and nk not in GENERIC_CONGLOMERATES:
            return cand

    for cand in candidates:
        nk = norm_ascii_key(cand)
        if nk not in GENERIC_CONGLOMERATES:
            return cand

    return candidates[0]


def build_display_name(raw_name: str, norm_brand: str) -> str:
    clean_name = re.sub(r"\s+", " ", raw_name).strip()
    if not norm_brand:
        return clean_name

    name_low = clean_name.lower()
    brand_low = norm_brand.lower()
    name_nk = norm_ascii_key(clean_name)
    brand_nk = norm_ascii_key(norm_brand)
    name_compact = name_nk.replace(" ", "")
    brand_compact = brand_nk.replace(" ", "")

    if (
        name_low.startswith(brand_low)
        or (brand_nk and (name_nk.startswith(brand_nk) or f" {brand_nk} " in f" {name_nk} "))
        or (len(brand_compact) >= 4 and name_compact.startswith(brand_compact))
    ):
        return clean_name

    return f"{norm_brand} - {clean_name}"


_CAT_NUT_OIL_RE = re.compile(
    r"\b(?:peanut\s+butter|almond\s+butter|nut\s+butter|cashew|cashews|almond|almonds|"
    r"walnut|walnuts|pistachio|pistachios|pista|flax\s*seeds?|chia\s*seeds?|sesame|til|"
    r"pumpkin\s+seeds?|sunflower\s+seeds?|makhana|fox\s*nuts?|olive\s+oil|mustard\s+oil|"
    r"coconut\s+oil|groundnut\s+oil|sunflower\s+oil|sesame\s+oil|ghee|pure\s+butter|unsalted\s+butter|salted\s+butter)\b",
    re.I,
)
_CAT_DAIRY_RE = re.compile(
    r"\b(?:milk|paneer|cheese|curd|dahi|yogurt|yoghurt|lassi|chaas|buttermilk|"
    r"khoya|mawa|shrikhand|ice\s+cream|kulfi|fresh\s+cream|cooking\s+cream|whipping\s+cream|butter)\b",
    re.I,
)
_CAT_PROTEIN_RE = re.compile(
    r"\b(?:whey|protein\s+powder|protein\s+isolate|soy\s+protein|pea\s+protein|casein|collagen|"
    r"soy\s+chunks?|soya\s+chunks?|soya\s+granules?|"
    r"chicken|mutton|lamb|fish|prawns?|shrimp|tuna|salmon|egg|eggs|tofu|tempeh|"
    r"dal|daal|lentils?|rajma|chana|moong|toor|arhar|urad|chickpeas?)\b",
    re.I,
)
_CAT_BEV_RE = re.compile(
    r"\b(?:beverages?|drinks?|water|juice|soda|cola|tea|chai|coffee|espresso|latte|"
    r"milkshake|smoothie|squash|sharbat|sherbet|thandai|beer|wine|kombucha|"
    r"energy\s+drink|electrolyte)\b",
    re.I,
)
_CAT_SNACK_RE = re.compile(
    r"\b(?:snacks?|namkeen|bhujia|sev|mixture|chivda|chiwda|khakhra|papad|appalam|"
    r"murukku|chakli|chips|crisps|wafers?|crackers?|popcorn|biscuits?|cookies?|good\s+day|rusk|rusks|"
    r"khari|chocolate|chocolates|candy|candies|sweets?|mithai|barfi|burfi|laddu|ladoo|"
    r"halwa|soan\s+papdi|chikki|gulab\s+jamun|rasgulla|protein\s+bar|granola\s+bar|"
    r"cereal\s+bar|puffs?|nachos|makhana\s+roasted)\b",
    re.I,
)
_CAT_FASTFOOD_RE = re.compile(
    r"\b(?:fast\s+foods?|pizza|burger|sandwich|noodles?|ramen|macaroni|pasta|"
    r"vermicelli|seviyan|ketchup|mayo|mayonnaise|chutney|pickle|pickles|achaar|sauce|soup|ready\s+meal)\b",
    re.I,
)
_CAT_FRUIT_RE = re.compile(
    r"\b(?:fruits?|apples?|bananas?|oranges?|mangoes?|mango|grapes?|berry|berries|"
    r"pineapples?|papayas?|guavas?|pomegranates?|dates|raisins?)\b",
    re.I,
)
_CAT_VEG_RE = re.compile(
    r"\b(?:vegetables?|spinach|palak|broccoli|carrots?|tomatoes?|tomato|onions?|potatoes?|potato|"
    r"cucumbers?|lettuce|peas|mushrooms?|bhindi|okra|brinjal|cauliflower)\b",
    re.I,
)
_CAT_CARB_RE = re.compile(
    r"\b(?:rice|basmati|flour|atta|maida|suji|sooji|rava|semolina|oats|oatmeal|"
    r"muesli|cereal|cereals|breakfast\s+cereal|corn\s+flakes|bread|roti|chapati|paratha|poha|dalia|daliya|ragi|"
    r"millets?|jowar|bajra|quinoa|wheat|honey|sugar|jaggery|gur)\b",
    re.I,
)
_OFF_UMBRELLA_CATS_RE = re.compile(
    r"\b(?:plant[\s-]+based[\s-]+foods[\s-]+and[\s-]+beverages|plant[\s-]+based[\s-]+foods|"
    r"beverages[\s-]+and[\s-]+beverages[\s-]+preparations|groceries|specific[\s-]+products)\b",
    re.I,
)
_EXTRA_FOREIGN_SPAM_WORDS = frozenset({
    "iorgute", "desidratado", "macarrão", "macarrao", "kyckling",
    "svensk", "tarallini", "caserecci", "gardskyckling", "frische",
})
_EGGLESS_RE = re.compile(r"\b(?:eggless|egg[\s-]*free|without\s+egg|100%\s+veg|pure\s+veg)\b", re.I)
_NON_VEG_WORD_RE = re.compile(
    r"\b(?:chicken|beef|pork|lamb|mutton|meat|fish|salmon|tuna|shrimp|prawns?|bacon|sausage|ham|pepperoni|salami)\b",
    re.I,
)
_EGG_WORD_RE = re.compile(r"\b(?:egg|eggs|egg\s+white|egg\s+yolk|omelet|omelette|anda)\b", re.I)


def map_veg_status_indian(name: str, cats_str: str, labels_str: str = "") -> str:
    label_low = (labels_str or "").lower()
    if "en:vegan" in label_low or "en:vegetarian" in label_low:
        return "veg"
    text = f"{name} {cats_str or ''}"
    if _NON_VEG_WORD_RE.search(text):
        return "non-veg"
    if _EGGLESS_RE.search(text):
        return "veg"
    if _EGG_WORD_RE.search(text):
        return "egg"
    return "veg"


def _classify_category_text(text: str, is_name_pass: bool = False) -> Optional[str]:
    if _CAT_NUT_OIL_RE.search(text) and not re.search(
        r"\b(?:biscuits?|cookies?|good\s+day|chocolate|ice\s+cream|butter\s+chicken|butter\s+paneer|masala)\b", text, re.I
    ):
        if re.search(r"\b(?:bread|loaf|bun)\b", text, re.I):
            return "Carbs"
        if re.search(r"\bbutter\b", text, re.I) and not re.search(
            r"\b(?:peanut|almond|cashew|nut|seed)\s+butter\b", text, re.I
        ):
            return "Dairy"
        return "Fats & Nuts"

    if _CAT_FASTFOOD_RE.search(text):
        return "Fast Food / Rest."

    if _CAT_PROTEIN_RE.search(text) and not re.search(
        r"\b(?:namkeen|bhujia|chips|biscuits?|cookies?|soup|noodles?|eggless)\b", text, re.I
    ):
        return "Protein"

    if _CAT_SNACK_RE.search(text):
        return "Snacks"

    if _CAT_DAIRY_RE.search(text) and not re.search(
        r"\b(?:cream\s+biscuit|cream\s+cracker|butter\s+biscuit|butter\s+cookies?|cheese\s+balls?|cheese\s+chips)\b",
        text,
        re.I,
    ):
        if re.search(r"\b(?:bread|rusk|bun|pav)\b", text, re.I):
            return "Carbs"
        return "Dairy"

    if _CAT_CARB_RE.search(text) and is_name_pass:
        return "Carbs"

    if _CAT_BEV_RE.search(text) and not re.search(r"\b(?:flour|atta|rice|biscuits?|rusks?|tea\s+cake)\b", text, re.I):
        return "Beverages"

    if _CAT_FRUIT_RE.search(text):
        return "Fruits"

    if _CAT_VEG_RE.search(text):
        return "Vegetables"

    if _CAT_CARB_RE.search(text):
        return "Carbs"

    return None


def map_indian_category(cats_str: str, display_name: str, cal: float, pro: float, carb: float, fat: float) -> str:
    # Check pure cooking oils & extreme-fat items first
    if is_pure_oil_or_fat_product(display_name, "") or (
        cal >= 750.0 and fat >= 75.0 and pro <= 5.0 and carb <= 5.0
    ):
        return "Fats & Nuts"

    # Pass 1: Classify primarily from product display_name so OFF umbrella tags never override ("Brown Rice" vs "vegetables")
    by_name = _classify_category_text(display_name, is_name_pass=True)
    if by_name:
        return by_name

    # Pass 2: Fall back to leaf categories with umbrella tags stripped
    clean_cats = _OFF_UMBRELLA_CATS_RE.sub(" ", (cats_str or "").replace("en:", "").replace("-", " "))
    by_cats = _classify_category_text(clean_cats, is_name_pass=False)
    if by_cats:
        return by_cats

    return "Snacks" if pro + carb + fat > 0 else "General"


def is_multi_country_foreign_spam(countries_str: str, is_890: bool, display_name: str, cats_str: str, norm_brand: str) -> bool:
    """
    Reject non-Indian European/Latin private labels or foreign-language entries falsely
    tagged with India / en:india (e.g., Conad, Meine Metzgerei, Lait de soja, Iorgute).
    """
    name_low = display_name.lower()
    raw_words = set(re.findall(r"[^\W\d_]+", name_low, re.UNICODE))
    brand_nk = norm_ascii_key(norm_brand)
    if brand_nk in CANONICAL_INDIAN_BRANDS or (raw_words & INDIAN_SPECIFIC_WORDS):
        return False

    if not is_890 and brand_nk in FOREIGN_PRIVATE_LABELS:
        return True

    stop_hits = len(raw_words & FOREIGN_STOPWORDS)
    foreign_lex_hits = bool(raw_words & (UNAMBIGUOUS_FOREIGN_FOOD_WORDS | _EXTRA_FOREIGN_SPAM_WORDS))
    if not is_890 and (foreign_lex_hits or stop_hits >= 2 or (stop_hits >= 1 and has_non_ascii_alpha(display_name))):
        return True

    if is_890 and (foreign_lex_hits or stop_hits >= 2) and not any(w in name_low for w in ("india", "masala", "chai")):
        # Catch fake European test barcodes starting with 8900... (like Italian "Tarallini caserecci")
        return True

    return False


def parse_and_validate_indian_off_row(row: Dict[str, str]) -> Tuple[Optional[dict], Optional[str], Dict[str, bool]]:
    """
    Validate and transform one OFF CSV row into a canonical Vaelor Indian record.
    Returns (record_or_none, rejection_reason_or_none, flags_dict).
    """
    code = clean_barcode(row.get("code") or "", row.get("url") or "")
    if not code:
        return None, "missing_or_invalid_code", {}

    is_890 = bool(INDIAN_EAN13_RE.match(code))
    countries_str = row.get("countries_tags") or row.get("countries_en") or row.get("countries") or ""
    country_tokens = _normalize_region_tokens(countries_str)
    has_india_tag = bool(country_tokens & INDIAN_COUNTRY_TOKENS)

    if not is_890 and not has_india_tag:
        return None, "not_indian", {}

    flags = {"is_890": is_890, "has_india_tag": has_india_tag}

    raw_name = (
        (row.get("product_name_en") or "").strip()
        or (row.get("product_name") or "").strip()
        or (row.get("generic_name") or "").strip()
        or (row.get("abbreviated_product_name") or "").strip()
    )
    if not raw_name or CONTROL_OR_MOJIBAKE_RE.search(raw_name):
        return None, "missing_or_corrupt_name", flags

    clean_raw_name = re.sub(r"\s+", " ", raw_name).strip()
    alpha_count = len(UNICODE_ALPHA_RE.findall(clean_raw_name))
    if alpha_count < 2 or norm_ascii_key(clean_raw_name) in DUMMY_PRODUCT_NAMES:
        return None, "dummy_or_too_short_name", flags

    raw_brand = row.get("brands") or row.get("brands_tags") or ""
    norm_brand = normalize_indian_brand(raw_brand)
    display_name = build_display_name(clean_raw_name, norm_brand)

    if NON_FOOD_PATTERNS.search(display_name):
        return None, "non_food_or_personal_care", flags

    cats_str = row.get("categories_tags") or row.get("categories_en") or row.get("categories") or ""
    if cats_str and NON_FOOD_PATTERNS.search(cats_str.replace("-", " ")):
        return None, "non_food_category", flags

    if is_multi_country_foreign_spam(countries_str, is_890, display_name, cats_str, norm_brand):
        return None, "foreign_multicountry_spam", flags

    # Strictly parse macros WITHOUT fabricating missing values
    cal = _parse_finite_float(row.get("energy-kcal_100g"))
    if cal is None:
        e_kj = _parse_finite_float(row.get("energy-kj_100g"))
        if e_kj is None:
            e_kj = _parse_finite_float(row.get("energy_100g"))
        if e_kj is not None:
            cal = e_kj / 4.184

    pro = _parse_finite_float(row.get("proteins_100g"))
    carb = _parse_finite_float(row.get("carbohydrates_100g"))
    fat = _parse_finite_float(row.get("fat_100g"))

    if cal is None or pro is None or carb is None or fat is None:
        return None, "incomplete_macros", flags

    if cal < 0.0 or pro < 0.0 or carb < 0.0 or fat < 0.0:
        return None, "negative_macro", flags
    if cal > 950.0:
        return None, "calorie_density_exceeded", flags
    if pro > 101.0 or carb > 101.0 or fat > 101.0 or (pro + carb + fat) > 100.5:
        return None, "macro_mass_exceeded", flags

    fiber = _parse_finite_float(row.get("fiber_100g"))
    if fiber is not None and (fiber < 0.0 or fiber > 100.5):
        return None, "invalid_fiber", flags
    fiber_val = round(fiber, 1) if fiber is not None else 0.0

    sugar = _parse_finite_float(row.get("sugars_100g"))
    if sugar is not None and (sugar < 0.0 or sugar > 100.5):
        return None, "invalid_sugar", flags
    sugar_val = round(sugar, 1) if sugar is not None else 0.0
    if sugar_val > carb + 2.0:
        return None, "sugar_exceeds_carbs", flags

    sodium_g = _parse_finite_float(row.get("sodium_100g"))
    if sodium_g is None:
        salt_g = _parse_finite_float(row.get("salt_100g"))
        if salt_g is not None:
            sodium_g = salt_g / 2.5
    if sodium_g is not None and sodium_g < 0.0:
        return None, "negative_sodium", flags
    sodium_mg = round(sodium_g * 1000.0, 1) if sodium_g is not None else 0.0

    na_ok, _ = is_sodium_valid(sodium_mg, display_name)
    if not na_ok:
        return None, "sodium_exceeds_ceiling", flags

    macro_sum = pro + carb + fat
    if cal == 0.0 and macro_sum > 1.0:
        return None, "zero_cal_high_macro", flags

    name_words = set(re.findall(r"[a-z]+", norm_ascii_key(display_name)))
    if cal == 0.0 and macro_sum == 0.0:
        is_legit_zero = bool(
            (name_words & LEGIT_ZERO_CAL_TERMS)
            or any(t in display_name.lower() for t in LEGIT_ZERO_CAL_TERMS if " " in t)
        )
        if not is_legit_zero:
            return None, "zero_cal_empty_macros", flags

    # Atwater physical sanity check
    alcohol_g = _parse_finite_float(row.get("alcohol_100g")) or 0.0
    if alcohol_g < 0.0 or alcohol_g > 100.0:
        alcohol_g = 0.0
    polyols_g = _parse_finite_float(row.get("polyols_100g")) or 0.0
    if polyols_g < 0.0 or polyols_g > 100.0:
        polyols_g = 0.0

    energy_floor = (9.0 * fat + 4.0 * pro) * 0.75
    if (9.0 * fat + 4.0 * pro) > 30.0 and cal < energy_floor:
        return None, "atwater_below_floor", flags

    atw_std = 4.0 * pro + 4.0 * carb + 9.0 * fat + 7.0 * alcohol_g + 2.4 * polyols_g
    atw_fib = 4.0 * pro + 4.0 * max(0.0, carb - fiber_val) + 2.0 * fiber_val + 9.0 * fat + 7.0 * alcohol_g + 2.4 * polyols_g
    best_diff = min(abs(cal - atw_std), abs(cal - atw_fib))
    max_e = max(cal, atw_std)
    has_polyol_word = bool(name_words & POLYOL_OR_GUM_WORDS) or bool(name_words & ALCOHOL_WORDS)
    if max_e > 80.0 and best_diff > max(45.0, 0.45 * max_e) and not has_polyol_word:
        return None, "atwater_mismatch", flags

    # Serving size extraction without fabrication
    raw_serv_desc = str(row.get("serving_size") or "").strip()
    raw_serv_desc = SERVING_CLEAN_RE.sub("", re.sub(r"\s+", " ", raw_serv_desc)).strip()
    serv_weight = 100.0
    has_explicit_serving = False

    if raw_serv_desc:
        match_wt = re.search(r"(\d+(?:\.\d+)?)\s*(g|ml|oz)\b", raw_serv_desc, re.IGNORECASE)
        if match_wt:
            val = float(match_wt.group(1))
            unit_str = match_wt.group(2).lower()
            cand_wt = round(val * 28.3495, 1) if unit_str == "oz" else round(val, 1)
            if 0.0 < cand_wt <= 2500.0:
                serv_weight = cand_wt
                has_explicit_serving = True

    if not has_explicit_serving:
        sq = _parse_finite_float(row.get("serving_quantity"))
        if sq is not None and 0.0 < sq <= 2500.0:
            serv_weight = round(sq, 1)
            if not raw_serv_desc:
                raw_serv_desc = f"{int(serv_weight) if serv_weight.is_integer() else serv_weight}g"
            has_explicit_serving = True

    serv_desc = raw_serv_desc[:64] if raw_serv_desc else "100g"
    cal_r = round(cal, 1)
    pro_r = round(pro, 1)
    carb_r = round(carb, 1)
    fat_r = round(fat, 1)

    category = map_indian_category(cats_str, display_name, cal_r, pro_r, carb_r, fat_r)
    veg_status = map_veg_status_indian(display_name, cats_str, row.get("labels_tags") or "")
    prep_state = classify_preparation_state(display_name, category, default="packaged")

    aliases: List[str] = []
    seen_al = set()
    for a in (clean_raw_name.lower(), display_name.lower()):
        if a and a not in seen_al:
            aliases.append(a)
            seen_al.add(a)
    if norm_brand:
        compact_no_brand = f"{norm_brand.lower()} {clean_raw_name.lower()}"
        if compact_no_brand not in seen_al:
            aliases.append(compact_no_brand)

    confidence = "high" if (fiber is not None and sugar is not None and sodium_g is not None and has_explicit_serving) else "medium"
    rec = {
        "id": f"off_{code}",
        "food_name": display_name,
        "aliases": aliases,
        "country_region": "India",
        "category": category,
        "subcategory": category,
        "veg_status": veg_status,
        "preparation_state": prep_state,
        "serving_size": serv_desc,
        "serving_unit": "serving",
        "serving_weight_g": round(serv_weight, 1),
        "calories": cal_r,
        "protein_g": pro_r,
        "carbohydrates_g": carb_r,
        "fat_g": fat_r,
        "fiber_g": fiber_val,
        "sugar_g": sugar_val,
        "sodium_mg": sodium_mg,
        "source_name": "Open Food Facts Bulk Stream",
        "source_citation": f"Open Food Facts Barcode {code}",
        "confidence": confidence,
        "notes": f"Indian packaged product harvested from full Open Food Facts EOF stream ({'EAN-13 890*' if is_890 else 'India country tag'})",
    }

    is_ok, val_reasons = validate_production_record(rec)
    if not is_ok:
        return None, f"validation_gate:{','.join(val_reasons)}", flags

    return rec, None, flags


def _record_quality_score(rec: dict) -> Tuple[int, int, int, int, int, str]:
    code = rec["id"].replace("off_", "", 1)
    is_890 = 1 if INDIAN_EAN13_RE.match(code) else 0
    has_brand = 1 if " - " in rec.get("food_name", "") else 0
    non_100g = 1 if abs(float(rec.get("serving_weight_g", 100.0)) - 100.0) > 0.1 else 0
    micro_richness = sum(1 for k in ("fiber_g", "sugar_g", "sodium_mg") if float(rec.get(k, 0.0) or 0.0) > 0.0)
    is_ascii = 1 if rec.get("food_name", "").isascii() else 0
    # Lexicographically smaller barcode wins on exact tie (reverse str compare not trivial, prefer 13-digit EAN)
    return (is_890, has_brand, non_100g, micro_richness, is_ascii, rec["id"])


def _record_signature(r: dict) -> Tuple[str, float, float, float, float, str, float]:
    cal = round(float(r.get("calories", 0.0) or 0.0), 1)
    pro = round(float(r.get("protein_g", 0.0) or 0.0), 1)
    carb = round(float(r.get("carbohydrates_g", 0.0) or 0.0), 1)
    fat = round(float(r.get("fat_g", 0.0) or 0.0), 1)
    cat = r.get("category", "General") or "General"
    raw_serv = float(r.get("serving_weight_g", 100.0) or 100.0)
    serv_g = round(raw_serv if raw_serv > 0 else 100.0, 1)
    return (r.get("food_name", ""), cal, pro, carb, fat, cat, serv_g)


NEEDED_OFF_COLUMNS = (
    "code", "url", "product_name_en", "product_name", "generic_name",
    "abbreviated_product_name", "brands", "brands_en", "brands_tags",
    "categories_tags", "categories_en", "categories", "labels_tags",
    "countries_tags", "countries_en", "countries", "serving_size",
    "serving_quantity", "energy-kcal_100g", "energy-kj_100g", "energy_100g",
    "proteins_100g", "carbohydrates_100g", "fat_100g", "fiber_100g",
    "sugars_100g", "sodium_100g", "salt_100g", "alcohol_100g", "polyols_100g",
)


def _iter_indexed_csv_rows(text_stream: io.TextIOBase) -> Iterable[Tuple[bool, Optional[Dict[str, str]]]]:
    """
    Fast indexed CSV reader that counts EVERY row to EOF while constructing
    slim dicts only for potential Indian (`890*` / `in` / `bharat`) rows.
    """
    reader = csv.reader(text_stream, delimiter="\t")
    try:
        header = next(reader)
    except StopIteration:
        return
    col_idx = {col: header.index(col) for col in NEEDED_OFF_COLUMNS if col in header}
    idx_code = col_idx.get("code")
    idx_url = col_idx.get("url")
    c_idxs = [i for k in ("countries_tags", "countries_en", "countries") if (i := col_idx.get(k)) is not None]
    col_items = tuple(col_idx.items())

    for vals in reader:
        n_vals = len(vals)
        raw_code = vals[idx_code].strip() if (idx_code is not None and idx_code < n_vals) else ""
        if not raw_code and idx_url is not None and idx_url < n_vals:
            raw_url = vals[idx_url]
            is_890_cand = "890" in raw_url
        else:
            is_890_cand = raw_code.startswith("890")

        is_in_cand = False
        if not is_890_cand:
            for ci in c_idxs:
                if ci < n_vals:
                    cv = vals[ci].lower()
                    if cv and ("in" in cv or "bharat" in cv):
                        is_in_cand = True
                        break

        if not is_890_cand and not is_in_cand:
            yield (False, None)
            continue

        row_dict = {col: (vals[idx] if idx < n_vals else "") for col, idx in col_items}
        yield (True, row_dict)


def open_off_csv_reader(input_path: Optional[str]) -> Iterable[Tuple[bool, Optional[Dict[str, str]]]]:
    """Stream the complete Open Food Facts CSV dataset cleanly to true EOF (never swallowing truncation)."""
    if input_path:
        open_fn = (lambda: gzip.open(input_path, "rt", encoding="utf-8", errors="replace")) if input_path.endswith(".gz") else (lambda: open(input_path, "r", encoding="utf-8", errors="replace"))
        with open_fn() as f:
            yield from _iter_indexed_csv_rows(f)
    else:
        req = urllib.request.Request(
            OFF_STREAM_URL,
            headers={"User-Agent": "Vaelor-FoodPipeline/2.0 (phase-a-indian-harvest@vaelor.app)"},
        )
        with urllib.request.urlopen(req, timeout=180) as resp:
            expected_len = resp.headers.get("Content-Length")
            with gzip.GzipFile(fileobj=resp) as gz:
                text_stream = io.TextIOWrapper(gz, encoding="utf-8", errors="replace")
                yield from _iter_indexed_csv_rows(text_stream)
                _ = gz.read()
            if expected_len and resp.length not in (None, 0):
                raise IOError(f"Premature HTTP stream termination ({resp.length} unread bytes)")


def harvest_indian_off(
    input_path: Optional[str] = None,
    canonical_gz: str = CANONICAL_GZ,
    quarantine_path: str = QUARANTINE_JSONL,
    prune_manifest_path: str = PRUNE_MANIFEST_JSONL,
    staged_out_path: str = STAGED_INDIAN_CANDIDATES,
    staged_barcodes_out_path: Optional[str] = STAGED_INDIAN_BARCODES_890,
) -> dict:
    """
    Stream full OFF dataset to EOF and stage validated, deduplicated Indian products.
    """
    t0 = time.time()
    print("Loading existing canonical & exclusion state for strict deduplication...", flush=True)
    quarantine_ids, prune_ids, excluded_ids = load_active_exclusion_ids(
        quarantine_path, prune_manifest_path=prune_manifest_path
    )

    existing_all_ids: Set[str] = set()
    active_norm_names: Set[str] = set()
    active_sigs: Set[Tuple[str, float, float, float, float, str, float]] = set()
    existing_canonical_count = 0

    with gzip.open(canonical_gz, "rt", encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            existing_canonical_count += 1
            rec = json.loads(line)
            rid = rec["id"]
            existing_all_ids.add(rid)
            if rid not in excluded_ids:
                nk = norm_unicode_key(rec["food_name"])
                if nk:
                    active_norm_names.add(nk)
                active_sigs.add(_record_signature(rec))

    print(
        f"Existing canonical={existing_canonical_count:,} | quarantine={len(quarantine_ids):,} | "
        f"pruned={len(prune_ids):,} | active_eligible={len(existing_all_ids) - len(excluded_ids):,}",
        flush=True,
    )

    total_rows_examined = 0
    non_indian_rows = 0
    indian_rows_seen = 0
    indian_890_seen = 0
    indian_tag_seen = 0
    valid_indian_rows = 0

    rejection_reasons: collections.Counter[str] = collections.Counter()
    dedup_existing_id = 0
    dedup_existing_name = 0
    dedup_internal_barcode = 0
    dedup_internal_name = 0
    dedup_exact_sig_collision = 0

    best_by_barcode: Dict[str, dict] = {}
    source_desc = input_path if input_path else OFF_STREAM_URL
    print(f"Streaming complete Open Food Facts CSV to EOF from: {source_desc}", flush=True)

    for maybe_indian, row in open_off_csv_reader(input_path):
        total_rows_examined += 1
        if not maybe_indian or row is None:
            non_indian_rows += 1
            if total_rows_examined % 500000 == 0:
                print(
                    f"  EOF stream progress: {total_rows_examined:,} rows examined | "
                    f"Indian seen={indian_rows_seen:,} | valid={valid_indian_rows:,} ({time.time() - t0:.1f}s)",
                    flush=True,
                )
            continue

        rec, err, flags = parse_and_validate_indian_off_row(row)
        if flags:
            indian_rows_seen += 1
            if flags.get("is_890"):
                indian_890_seen += 1
            if flags.get("has_india_tag"):
                indian_tag_seen += 1

        if err is not None:
            if err == "not_indian":
                non_indian_rows += 1
            else:
                rejection_reasons[err] += 1
            if total_rows_examined % 500000 == 0:
                print(
                    f"  EOF stream progress: {total_rows_examined:,} rows examined | "
                    f"Indian seen={indian_rows_seen:,} | valid={valid_indian_rows:,} ({time.time() - t0:.1f}s)",
                    flush=True,
                )
            continue

        valid_indian_rows += 1
        rid = rec["id"]

        if rid in existing_all_ids:
            dedup_existing_id += 1
            continue

        prev_b = best_by_barcode.get(rid)
        if prev_b is not None:
            dedup_internal_barcode += 1
            if _record_quality_score(rec) > _record_quality_score(prev_b):
                best_by_barcode[rid] = rec
            continue

        best_by_barcode[rid] = rec

        if total_rows_examined % 500000 == 0:
            print(
                f"  EOF stream progress: {total_rows_examined:,} rows examined | "
                f"Indian seen={indian_rows_seen:,} | valid={valid_indian_rows:,} ({time.time() - t0:.1f}s)",
                flush=True,
            )

    # Secondary deduplication cleanly by normalized food_name (NO ugly barcode suffixes in display names).
    # All valid non-excluded 890* EAN-13 pack SKUs are still preserved cleanly for offline barcode resolution.
    best_by_name: Dict[str, dict] = {}
    barcode_890_records: List[dict] = []
    for rec in sorted(best_by_barcode.values(), key=_record_quality_score, reverse=True):
        is_890 = bool(INDIAN_EAN13_RE.match(rec["id"].replace("off_", "", 1)))
        if is_890:
            barcode_890_records.append(rec)

        nk = norm_unicode_key(rec["food_name"])
        sig = _record_signature(rec)
        if sig in active_sigs:
            dedup_exact_sig_collision += 1
            continue
        if nk in active_norm_names:
            dedup_existing_name += 1
            continue
        if nk in best_by_name:
            dedup_internal_name += 1
            continue
        best_by_name[nk] = rec

    # Ensure zero exact signature collisions among newly staged records
    final_records: List[dict] = []
    new_sigs_seen = set(active_sigs)
    for rec in sorted(best_by_name.values(), key=lambda r: r["id"]):
        sig = _record_signature(rec)
        if sig in new_sigs_seen:
            dedup_exact_sig_collision += 1
            continue
        new_sigs_seen.add(sig)
        final_records.append(rec)

    os.makedirs(os.path.dirname(staged_out_path), exist_ok=True)
    tmp_out = staged_out_path + ".tmp"
    with open(tmp_out, "w", encoding="utf-8", newline="\n") as out:
        for rec in final_records:
            out.write(json.dumps(rec, ensure_ascii=False) + "\n")
    os.replace(tmp_out, staged_out_path)

    if staged_barcodes_out_path:
        os.makedirs(os.path.dirname(staged_barcodes_out_path), exist_ok=True)
        tmp_bc = staged_barcodes_out_path + ".tmp"
        with open(tmp_bc, "w", encoding="utf-8", newline="\n") as bc_out:
            for rec in sorted(barcode_890_records, key=lambda r: r["id"]):
                bc_out.write(json.dumps(rec, ensure_ascii=False) + "\n")
        os.replace(tmp_bc, staged_barcodes_out_path)

    ean890_harvested = sum(1 for r in final_records if INDIAN_EAN13_RE.match(r["id"].replace("off_", "", 1)))
    brand_counts = collections.Counter(
        r["food_name"].split(" - ", 1)[0] if " - " in r["food_name"] else "(Unbranded)"
        for r in final_records
    )
    cat_counts = collections.Counter(r["category"] for r in final_records)

    summary = {
        "total_rows_examined": total_rows_examined,
        "non_indian_rows": non_indian_rows,
        "indian_rows_seen": indian_rows_seen,
        "indian_890_seen": indian_890_seen,
        "indian_tag_seen": indian_tag_seen,
        "rejected_total": sum(rejection_reasons.values()),
        "rejection_reasons": dict(rejection_reasons.most_common()),
        "valid_indian_rows": valid_indian_rows,
        "dedup_existing_id": dedup_existing_id,
        "dedup_existing_name": dedup_existing_name,
        "dedup_internal_barcode": dedup_internal_barcode,
        "dedup_internal_name": dedup_internal_name,
        "dedup_exact_sig_collision": dedup_exact_sig_collision,
        "harvested_new_count": len(final_records),
        "harvested_890_ean13_in_canonical": ean890_harvested,
        "harvested_890_ean13_total_barcodes": len(barcode_890_records),
        "top_brands": brand_counts.most_common(25),
        "categories": dict(cat_counts.most_common()),
        "elapsed_sec": round(time.time() - t0, 2),
        "staged_path": staged_out_path,
        "staged_barcodes_path": staged_barcodes_out_path,
    }
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Harvest all eligible Indian products from complete OFF EOF stream.")
    parser.add_argument("--input", default=None, help="Optional local path to en.openfoodfacts.org.products.csv.gz")
    parser.add_argument("--out", default=STAGED_INDIAN_CANDIDATES, help="Output JSONL path for staged Indian candidates")
    args = parser.parse_args()
    res = harvest_indian_off(input_path=args.input, staged_out_path=args.out)
    print("\n=== INDIAN OFF EOF HARVEST SUMMARY ===", flush=True)
    print(json.dumps(res, indent=2, ensure_ascii=False), flush=True)
