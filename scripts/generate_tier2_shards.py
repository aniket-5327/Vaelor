#!/usr/bin/env python3
"""
generate_tier2_shards.py — Tier 2 Extended Database Shard Generator.
Delegates to unified tiered database generator to ensure atomic synchronization
between Tier 1 Core and Tier 2 Shards, preventing count drift and cross-tier duplicates.
"""

import json
import os
import re
import sys
import gzip
from collections import defaultdict

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSONL_INPUT = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl")
QUARANTINE_INPUT = os.path.join(REPO_ROOT, "docs", "data", "nutrition_quarantine_candidates.jsonl")
SHARDS_DIR = os.path.join(REPO_ROOT, "src", "utils", "tier2")

TIER1_TARGET_SIZE = 15000

from generate_tiered_databases import generate_tiered_databases

COMMON_STAPLE_KEYWORDS = {
    "rice", "bread", "milk", "egg", "chicken", "beef", "pork", "salmon", "tuna", "fish",
    "oats", "oatmeal", "whey", "protein", "banana", "apple", "potato", "tomato", "onion",
    "spinach", "cheese", "yogurt", "curd", "dahi", "paneer", "pasta", "spaghetti", "oil",
    "olive oil", "butter", "ghee", "peanut butter", "almond", "lentil", "dal", "beans",
    "tofu", "broccoli", "avocado", "turkey", "steak", "burger", "pizza", "coffee", "tea",
    "orange", "strawberry", "blueberry", "carrot", "cucumber", "lettuce", "garlic", "ginger",
    "honey", "protein bar", "chickpeas", "chana", "flour", "roti", "chapati", "paratha",
    "biryani", "noodles", "corn", "peas", "mushroom", "cottage cheese", "greek yogurt"
}

def normalize_text(text):
    if not text: return ""
    text = text.lower()
    text = re.sub(r"['’‘`]", "", text)
    text = re.sub(r"[-–—_.,/#!$%^&*;:{}=~()[\]]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text

def is_high_value_staple(food_name, category):
    name_lower = food_name.lower()
    words = re.findall(r'[a-z0-9]+', name_lower)
    return any(w in COMMON_STAPLE_KEYWORDS for w in words)

def generate_shards():
    print("[TIER 2 GENERATOR] Delegating to unified tiered database generator...")
    print("[TIER 2 GENERATOR] Synchronizing Tier 1 Core and Tier 2 Shards atomically...")
    return generate_tiered_databases()

if __name__ == "__main__":
    generate_shards()
