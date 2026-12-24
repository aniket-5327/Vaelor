"""Shared food-database validation, preparation-state, oil/fat, sodium, and piece-weight helpers."""

from __future__ import annotations

import json
import os
import re
from typing import Optional, Set, Tuple

PURE_SALT_NAME_RE = re.compile(
    r"(?:\b(?:sea|table|pink|himalayan|kosher|rock|coarse|fine|iodised|iodized|pickling|mineral|culinary|grey|gray|fleur\s+de)\s+salts?\b"
    r"|\b(?:pure|100%)\s+[\w\s]*salts?\b"
    r"|(?:jodsalz|meersalz|speisesalz|opalsalz|opal\s+salz|salz)\b"
    r"|\bsel\b"
    r"|\bsal\s+(?:de\s+mesa|marina|fina|gruesa)\b"
    r"|\bnacl\b)",
    re.I,
)

NON_SALT_CARRIER_RE = re.compile(
    r"\b(?:salted|unsalted|chocolat\w*|oreo|mojito|prawn\w*|pizza|ham|egg\w*|molasses|coconut\s+milk|"
    r"pudding|nutty|chewy|rice|pasta|fussili|fusilli|pâté|pate|saucisse|jambon|filet|hühnerfilet|"
    r"cafe|café|fromage|papaye|pangasius|chilpotles|truffle|tartufo|chips|crisps|crackers|pretzels|"
    r"popcorn|butter|margarine|cheese|peanut\w*|almond\w*|cashew\w*|pistachio\w*|bread|chicken|beef|pork)\b",
    re.I,
)

_SALT_MAX_NON_SALT_MG = 39500.0
_SALT_MAX_PURE_SALT_EU_ROUNDED_MG = 40000.0

_COMPOSITE_OIL_EXCLUDE_RE = re.compile(
    r"\b(?:in\s+(?:extra\s+virgin\s+)?(?:olive|sunflower|vegetable|canola|soybean|sesame|mustard|palm|peanut|corn)\s+oil"
    r"|with\s+(?:extra\s+virgin\s+)?(?:olive|sunflower|vegetable|canola|sesame|mustard|coconut)\s+oil"
    r"|(?:with|in)\s+ghee\b"
    r"|(?:made|prepared|cooked|fried|baked|roasted)\s+(?:with|in)\s+(?:ghee|lard|tallow|shortening|butter|[\w\s]*oil)"
    r"|aux\s+lardons?\b|\blardons?\b|\bpoulard\b|\bcollards?\b"
    r"|à\s+l['’]?huile|al\s+olio|en\s+aceite|con\s+(?:aceite|manteca)"
    r"|vinaigrette|dressing|mayo|mayonnaise|aioli|pesto|hummus|spread|creamer|cream\s+substitute"
    r"|fat[\s-]*free|\d+%\s*fat|ghee\s+rice|makhana|frybread|french\s+fried|french\s+fries"
    r"|tuna|sardine\w*|anchov\w*|mackerel|salmon|oyster\w*|cracker\w*|biscuit\w*|palets"
    r"|peanut\s+butter|almond\s+butter|cashew\s+butter|walnut\s+butter|hazelnut\s+butter"
    r"|sunflower\s+(?:seed\s+)?butter|pumpkin\s+seed\s+butter|apple\s+butter|cocoa\s+butter"
    r"|shea\s+butter|cookie\s+butter|butter\s+chicken|butter\s+naan|butter\s+paneer|butter\s+masala"
    r"|butter\s+toffee|buttermilk|butterscotch|garlic\s+butter|herb\s+butter|honey\s+butter)\b",
    re.I,
)

_PURE_OIL_FAT_RE = re.compile(
    r"\b(?:olive\s+oil|coconut\s+oil|canola\s+oil|sunflower\s+oil|vegetable\s+oil|"
    r"sesame\s+oil|avocado\s+oil|grapeseed\s+oil|mustard\s+oil|palm\s+oil|"
    r"peanut\s+oil|groundnut\s+oil|soybean\s+oil|corn\s+oil|walnut\s+oil|"
    r"flaxseed\s+oil|safflower\s+oil|rice\s+bran\s+oil|rapeseed\s+oil|"
    r"almond\s+oil|mct\s+oil|cooking\s+oil|huile|olio|olijfolie|aceite|"
    r"pflanzenöl|pflanzenoel|clarified\s+butter|ghee|lard|tallow|shortening|schmalz|saindoux)\b",
    re.I,
)

_LIQUID_BEV_NAME_RE = re.compile(
    r"\b(?:tea|coffee|chai|latte|cappuccino|americano|espresso|mocha|macchiato|frappuccino|"
    r"juice|smoothie|shake|milkshake|lassi|chaas|buttermilk|sherbet|sharbat|drink|soda|cola|"
    r"soup|water|kombucha|mojito|thandai|kahwa|jal\s*jeera|aam\s*panna|badam\s+milk|"
    r"bcaa\s+drink|electrolyte|energy\s+drink|red\s+bull|monster|yakult|protein\s+water)\b",
    re.I,
)

_EXPLICIT_BOILED_RE = re.compile(r"\bboiled\b", re.I)
_EXPLICIT_ROASTED_RE = re.compile(r"\broasted\b", re.I)
_EXPLICIT_FRIED_RE = re.compile(
    r"\b(?:fried|deep[\s-]*fried|pan[\s-]*fried|stir[\s-]*fried|pakora|samosa|bhajiya|"
    r"jalebi|poori|puri|bhature|kachori|medu\s+vada)\b",
    re.I,
)
_COOKED_DISH_RE = re.compile(
    r"\b(?:cooked|grilled|baked|steamed|braised|sauteed|sautéed|poached|stewed|simmered|tandoori|"
    r"masala|curry|sabzi|subzi|bhurji|biryani|biriyani|pulao|pulav|paratha|parantha|roti|chapati|naan|"
    r"kulcha|bhakri|thepla|dosa|idli|uttapam|upma|poha|khichdi|khitchdi|kadhi|sambar|rasam|korma|"
    r"vindaloo|xacuti|balchao|balchão|pickle|chutney|omlet|omelet|omelette|halwa|kheer|payasam|"
    r"barfi|burfi|ladoo|laddu|gulab\s+jamun|rasgulla|sandwich|burger|pizza|pasta|noodles|soup|"
    r"kebab|kabab|tikka|lababdar|pasanda|do\s+pyaza|manchurian|chilla|momos|frankie|bowl|meal|thali|"
    r"dal\s+tadka|dal\s+makhani|dal\s+fry|palak\s+paneer|matar\s+paneer|shahi\s+paneer|kadai\s+paneer|"
    r"butter\s+chicken|paneer\s+butter|dum\s+aloo|avial|poriyal|handvo|undhiyu|dhokla|pav\s+bhaji|misal)\b",
    re.I,
)
_PACKAGED_RE = re.compile(
    r"\b(?:packaged|canned|jarred|bottled|ready[\s-]*to[\s-]*drink|energy\s+drink|zero\s+sugar|"
    r"diet\s+soda|coca[\s-]*cola|pepsi|sprite|limca|thums\s+up|maaza|red\s+bull|monster|yakult|"
    r"epigamia|greek\s+yogurt|strawberry\s+milk|protein\s+bar|candy|doritos|chocolate\s+bar|"
    r"snickers|biscuit|cookies|chips)\b",
    re.I,
)
_RAW_WORD_RE = re.compile(r"\b(?:raw|fresh|parboiled|uncooked|unprepared)\b", re.I)
_INTRINSIC_RAW_STAPLE_RE = re.compile(
    r"\b(?:olive\s+oil|coconut\s+oil|mustard\s+oil|sunflower\s+oil|sesame\s+oil|palm\s+oil|"
    r"rice\s+bran\s+oil|groundnut\s+oil|avocado\s+oil|flaxseed\s+oil|walnut\s+oil|mct\s+oil|ghee|butter|"
    r"honey|sugar|salt|flour|atta|maida|suji|sooji|rava|semolina|whey\s+protein|casein\s+protein|"
    r"soy\s+protein|pea\s+protein|collagen\s+protein|protein\s+powder|milk\s+powder|"
    r"almonds|peanuts|cashews|walnuts|pistachios|hazelnuts|macadamia|brazil\s+nuts|pecans|pine\s+nuts|"
    r"chia\s+seeds|flaxseeds|sunflower\s+seeds|pumpkin\s+seeds|hemp\s+seeds|sesame\s+seeds|"
    r"poppy\s+seeds|melon\s+seeds|watermelon\s+seeds|mixed\s+seeds|strawberries|blueberries|"
    r"raspberries|blackberries|cherries|grapes|banana|apple|orange|mango|papaya|guava|watermelon|"
    r"pomegranate|pineapple|kiwi|pear|litchi|lychee|coconut\s*\(fresh|chikoo|sapodilla|dragon\s+fruit|"
    r"amla|peach|plum|avocado|fig\s*\(fresh|apricot\s*\(fresh|cantaloupe|muskmelon|honeydew|grapefruit|"
    r"tangerine|mandarin|passion\s+fruit|star\s*fruit|carambola|custard\s+apple|wood\s+apple|mulberry|"
    r"longan|rambutan|mangosteen|tamarind|kokum|jujube|karonda|phalsa|dates\s*\(dried|raisins|"
    r"milk\s*\((?:whole|skim|toned|2%|desi|fresh)|toned\s+milk|buffalo\s+milk|coconut\s+milk|"
    r"cheddar\s+cheese|feta\s+cheese|cream\s+cheese|cottage\s+cheese|paneer\s*\(raw|coconut\s+water)\b",
    re.I,
)


def is_pure_salt_name(food_name: str) -> bool:
    """Return True if food_name identifies pure salt/table salt rather than a salted food product."""
    if not food_name:
        return False
    if NON_SALT_CARRIER_RE.search(food_name):
        return False
    return bool(PURE_SALT_NAME_RE.search(food_name))


def is_sodium_valid(sodium_mg: float, food_name: str = "") -> Tuple[bool, Optional[str]]:
    """
    Validate sodium density in mg/100g.
    Pure NaCl contains ~39,342 mg Na/100g. EU Regulation 1169/2011 salt/2.5 rounding
    produces 40,000 mg/100g on valid commercial pure salts; anything above 39,500 on
    non-salt foods or above 40,000 on pure salts is physically impossible.
    """
    try:
        val = float(sodium_mg or 0.0)
    except (TypeError, ValueError):
        return (False, "SODIUM_INVALID_TYPE")
    if val < 0.0:
        return (False, "SODIUM_NEGATIVE")
    ceiling = _SALT_MAX_PURE_SALT_EU_ROUNDED_MG if is_pure_salt_name(food_name) else _SALT_MAX_NON_SALT_MG
    if val > ceiling:
        return (False, "SODIUM_EXCEEDS_SALT_CEILING")
    return (True, None)


def is_pure_oil_or_fat_product(food_name: str, category: str = "") -> bool:
    """
    Word-boundary classifier identifying genuine standalone cooking oils/fats.
    Prevents substring traps like 'collard' -> 'lard', 'poulard' -> 'lard', or
    composite dishes ('Tuna in Olive Oil', 'Ghee Rice', 'Makhana roasted with ghee').
    """
    if not food_name:
        return False
    if _COMPOSITE_OIL_EXCLUDE_RE.search(food_name):
        return False
    if _COOKED_DISH_RE.search(food_name):
        return False
    return bool(_PURE_OIL_FAT_RE.search(food_name))


def classify_preparation_state(food_name: str, category: str = "", default: str = "raw") -> str:
    """
    Word-boundary preparation state classifier safe against substring bugs
    such as matching 'raw' inside 'prawn', 'rawas', 'strawberry', or 'boiled' inside 'parboiled'.
    """
    name = (food_name or "").strip()
    if not name:
        return default
    # Parenthetical cooked cues take precedence over raw ingredient words like "(Raw Banana)"
    if re.search(r"\(\s*cooked\b", name, re.I):
        return "cooked"
    if _COOKED_DISH_RE.search(name):
        return "cooked"
    if _EXPLICIT_BOILED_RE.search(name):
        return "boiled"
    if _EXPLICIT_FRIED_RE.search(name):
        return "fried"
    if _EXPLICIT_ROASTED_RE.search(name):
        return "roasted"
    if _PACKAGED_RE.search(name):
        return "packaged"
    if _RAW_WORD_RE.search(name) or _INTRINSIC_RAW_STAPLE_RE.search(name):
        return "raw"
    return default


def is_liquid_or_beverage_item(food_name: str, category: str = "") -> bool:
    """Return True if a record represents a liquid beverage rather than a discrete countable piece."""
    if category == "Beverages":
        return True
    return bool(_LIQUID_BEV_NAME_RE.search(food_name or ""))


_PIECE_COUNT_GRAMS_RE = re.compile(
    r"^\s*(\d+)\s+pieces?\s*\(\s*(\d+(?:\.\d+)?)\s*g\s*\)\s*$", re.I
)
_SINGLE_PIECE_SERVING_RE = re.compile(
    r"^\s*(?:1\s+)?piece(?:\s*\(1\s+serving\))?\s*$", re.I
)


def extract_piece_weight_g(record: dict) -> Optional[float]:
    """
    Project discrete piece weight (grams) for Tier 1 / Tier 2 tuples.
    Returns explicit positive `piece_weight_g` if set; otherwise, for
    non-beverage records:
    - returns `serving_weight_g` when `serving_unit == "piece"`
    - when `serving_unit == "serving"`, extracts per-piece weight only from
      unambiguous piece-based `serving_size` text (e.g. "1 piece (50g)",
      "4 pieces (112 g)", "piece", "1 piece"). Ambiguous descriptions return None.
    """
    pw = record.get("piece_weight_g")
    if pw is not None:
        try:
            pw_f = round(float(pw), 1)
            if pw_f > 0:
                return pw_f
        except (TypeError, ValueError):
            pass

    if is_liquid_or_beverage_item(
        record.get("food_name", ""), record.get("category", "")
    ):
        return None

    serving_unit = record.get("serving_unit")
    if serving_unit == "piece":
        sw = record.get("serving_weight_g")
        if sw is not None:
            try:
                sw_f = round(float(sw), 1)
                if sw_f > 0:
                    return sw_f
            except (TypeError, ValueError):
                pass
    elif serving_unit == "serving":
        serving_size = str(record.get("serving_size") or "").strip()
        m = _PIECE_COUNT_GRAMS_RE.match(serving_size)
        if m:
            count = int(m.group(1))
            total_g = float(m.group(2))
            if count >= 1 and total_g > 0:
                per_piece = round(total_g / count, 1)
                if per_piece > 0:
                    return per_piece
        elif _SINGLE_PIECE_SERVING_RE.match(serving_size):
            sw = record.get("serving_weight_g")
            if sw is not None:
                try:
                    sw_f = round(float(sw), 1)
                    if sw_f > 0:
                        return sw_f
                except (TypeError, ValueError):
                    pass
    return None


def load_manifest_ids(
    manifest_path: Optional[str],
    existing_excluded: Optional[Set[str]] = None,
    canonical_ids: Optional[Set[str]] = None,
    label: str = "manifest",
) -> Set[str]:
    """Load unique IDs from a JSONL exclusion/hold manifest and guard against duplicates, overlaps, and orphans."""
    manifest_ids: Set[str] = set()
    if manifest_path and os.path.exists(manifest_path):
        with open(manifest_path, "r", encoding="utf-8") as f:
            for line_num, line in enumerate(f, 1):
                if not line.strip():
                    continue
                obj = json.loads(line)
                mid = obj.get("id")
                if not mid:
                    raise ValueError(f"{label} entry missing id at line {line_num}")
                if mid in manifest_ids:
                    raise ValueError(f"Duplicate ID in {label}: {mid}")
                if existing_excluded and mid in existing_excluded:
                    raise ValueError(f"ID present in both existing exclusions and {label}: {mid}")
                manifest_ids.add(mid)

    if canonical_ids is not None:
        orphan_m = manifest_ids - canonical_ids
        if orphan_m:
            raise ValueError(f"Found {len(orphan_m)} {label} IDs not in canonical dataset")

    return manifest_ids


def load_active_exclusion_ids(
    quarantine_path: str,
    prune_manifest_path: Optional[str] = None,
    canonical_ids: Optional[Set[str]] = None,
) -> Tuple[Set[str], Set[str], Set[str]]:
    """
    Load unique quarantine IDs and optional reversible prune manifest exclusion IDs.
    Verifies zero internal duplicate IDs, strict disjointness between quarantine and
    pruned exclusions, and zero orphan IDs missing from canonical_ids if provided.
    """
    if not os.path.exists(quarantine_path):
        raise FileNotFoundError(f"Quarantine candidates file not found: {quarantine_path}")

    quarantine_ids: Set[str] = set()
    with open(quarantine_path, "r", encoding="utf-8") as f:
        for line_num, line in enumerate(f, 1):
            if not line.strip():
                continue
            obj = json.loads(line)
            qid = obj.get("id") or obj.get("food_id")
            if not qid:
                raise ValueError(f"Quarantine entry missing id at line {line_num}")
            if qid in quarantine_ids:
                raise ValueError(f"Duplicate ID in quarantine file: {qid}")
            quarantine_ids.add(qid)

    if len(quarantine_ids) == 0:
        raise ValueError("Quarantine candidate set cannot be empty")

    prune_ids = load_manifest_ids(
        prune_manifest_path,
        existing_excluded=quarantine_ids,
        canonical_ids=canonical_ids,
        label="prune manifest",
    )

    combined_ids = quarantine_ids | prune_ids
    if canonical_ids is not None:
        orphan_q = quarantine_ids - canonical_ids
        if orphan_q:
            raise ValueError(f"Found {len(orphan_q)} quarantine IDs not in canonical dataset")

    return quarantine_ids, prune_ids, combined_ids


def load_all_exclusion_ids(
    quarantine_path: str,
    prune_manifest_path: Optional[str] = None,
    provenance_hold_path: Optional[str] = None,
    canonical_ids: Optional[Set[str]] = None,
) -> Tuple[Set[str], Set[str], Set[str], Set[str]]:
    """
    Load quarantine, reversible prune manifest, and reversible provenance-hold exclusion IDs.
    Guarantees strict disjointness across all three sets and returns
    (quarantine_ids, prune_ids, hold_ids, all_excluded_ids).
    """
    quarantine_ids, prune_ids, base_excluded = load_active_exclusion_ids(
        quarantine_path,
        prune_manifest_path=prune_manifest_path,
        canonical_ids=canonical_ids,
    )
    hold_ids = load_manifest_ids(
        provenance_hold_path,
        existing_excluded=base_excluded,
        canonical_ids=canonical_ids,
        label="provenance hold manifest",
    )
    return quarantine_ids, prune_ids, hold_ids, (base_excluded | hold_ids)
