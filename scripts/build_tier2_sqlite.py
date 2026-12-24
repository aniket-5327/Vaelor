#!/usr/bin/env python3
"""
build_tier2_sqlite.py — Compiles Tier 2 Extended (~485,000 foods) into a disk-backed
SQLite database with FTS5 and B-Tree prefix indexes for Vaelor Nutritional Intelligence.
"""

import sqlite3
import json
import os
import re
import time

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JSONL_INPUT = os.path.join(REPO_ROOT, "docs", "data", "canonical_food_database_v4.jsonl")
DB_OUTPUT = os.path.join(REPO_ROOT, "public", "food_db_tier2.sqlite")

TIER1_TARGET_SIZE = 15000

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
    text = re.sub(r"['’‘`\-–—_]", "", text)
    text = re.sub(r"[.,/#!$%^&*;:{}=~()[\]]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text

def is_high_value_staple(food_name, category):
    name_lower = food_name.lower()
    words = re.findall(r'[a-z0-9]+', name_lower)
    return any(w in COMMON_STAPLE_KEYWORDS for w in words)

def build_sqlite_database():
    os.makedirs(os.path.dirname(DB_OUTPUT), exist_ok=True)
    if os.path.exists(DB_OUTPUT):
        os.remove(DB_OUTPUT)
        
    print(f"Reading canonical dataset: {JSONL_INPUT}...")
    
    tier1_ids = set()
    all_records = []
    
    with open(JSONL_INPUT, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                all_records.append(json.loads(line))
                
    total_count = len(all_records)
    print(f"Total canonical records loaded: {total_count:,}")
    
    # 1. Mandatory Tier 1 Sources (same extraction as generate_tiered_databases.py)
    for item in all_records:
        src = item.get("source_name", "")
        cat = item.get("category", "")
        doc_id = item.get("id", "")
        
        is_core_source = src in [
            "Vaelor Native",
            "ICMR-NIN IFCT 2017",
            "ICMR-NIN NVIF",
            "USDA Foundation",
            "USDA SR Legacy",
            "USDA FNDDS"
        ] or cat.lower() == "indian"
        
        if is_core_source and doc_id not in tier1_ids:
            tier1_ids.add(doc_id)
            
    # 2. Add high-value common whole foods
    for item in all_records:
        doc_id = item.get("id", "")
        if doc_id in tier1_ids: continue
        name = item.get("food_name", "")
        cat = item.get("category", "")
        if len(tier1_ids) < TIER1_TARGET_SIZE and is_high_value_staple(name, cat):
            tier1_ids.add(doc_id)
            
    # 3. Add OFF curated
    for item in all_records:
        doc_id = item.get("id", "")
        if doc_id in tier1_ids: continue
        if len(tier1_ids) < TIER1_TARGET_SIZE and item.get("source_name") == "Open Food Facts":
            tier1_ids.add(doc_id)
            
    tier2_records = [item for item in all_records if item.get("id", "") not in tier1_ids]
    print(f"Tier 1 records: {len(tier1_ids):,}")
    print(f"Tier 2 records to index into SQLite: {len(tier2_records):,}")
    
    print(f"Connecting to SQLite database: {DB_OUTPUT}...")
    conn = sqlite3.connect(DB_OUTPUT)
    cur = conn.cursor()
    
    # Performance pragmas for bulk load & fast read
    cur.execute("PRAGMA journal_mode = OFF;")
    cur.execute("PRAGMA synchronous = OFF;")
    cur.execute("PRAGMA page_size = 4096;")
    
    # Create tables:
    # 1. `foods` table with B-tree indexed normalized columns
    # 2. `foods_fts` FTS5 virtual table for lightning-fast token & prefix search
    cur.execute("""
        CREATE TABLE foods (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            norm_name TEXT NOT NULL,
            compact_name TEXT NOT NULL,
            cal REAL NOT NULL,
            pro REAL NOT NULL,
            carb REAL NOT NULL,
            fat REAL NOT NULL,
            category TEXT NOT NULL,
            serving_g REAL NOT NULL
        );
    """)
    
    cur.execute("""
        CREATE VIRTUAL TABLE foods_fts USING fts5(
            name,
            norm_name,
            content='foods',
            content_rowid='id'
        );
    """)
    
    print("Inserting Tier 2 records into SQLite...")
    t0 = time.perf_counter()
    
    food_rows = []
    fts_rows = []
    
    for idx, r in enumerate(tier2_records, 1):
        name = r.get("food_name", "")
        norm = normalize_text(name)
        compact = norm.replace(" ", "")
        cal = round(float(r.get("calories", 0.0)), 1)
        pro = round(float(r.get("protein_g", 0.0)), 1)
        carb = round(float(r.get("carbohydrates_g", 0.0)), 1)
        fat = round(float(r.get("fat_g", 0.0)), 1)
        cat = r.get("category", "General")
        serv_g = round(float(r.get("serving_weight_g", 100.0)), 1)
        
        food_rows.append((idx, name, norm, compact, cal, pro, carb, fat, cat, serv_g))
        fts_rows.append((idx, name, norm))
        
        if len(food_rows) >= 50000:
            cur.executemany("INSERT INTO foods (id, name, norm_name, compact_name, cal, pro, carb, fat, category, serving_g) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", food_rows)
            cur.executemany("INSERT INTO foods_fts (rowid, name, norm_name) VALUES (?, ?, ?)", fts_rows)
            food_rows.clear()
            fts_rows.clear()
            
    if food_rows:
        cur.executemany("INSERT INTO foods (id, name, norm_name, compact_name, cal, pro, carb, fat, category, serving_g) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", food_rows)
        cur.executemany("INSERT INTO foods_fts (rowid, name, norm_name) VALUES (?, ?, ?)", fts_rows)
        food_rows.clear()
        fts_rows.clear()
        
    print(f"Data inserted in {time.perf_counter() - t0:.2f}s. Creating B-Tree indexes...")
    t1 = time.perf_counter()
    
    cur.execute("CREATE INDEX idx_foods_norm_name ON foods (norm_name);")
    cur.execute("CREATE INDEX idx_foods_compact_name ON foods (compact_name);")
    
    # Optimize FTS index
    cur.execute("INSERT INTO foods_fts(foods_fts) VALUES('optimize');")
    
    conn.commit()
    conn.close()
    
    db_size_mb = os.path.getsize(DB_OUTPUT) / (1024 * 1024)
    print(f"SQLite build completed in {time.perf_counter() - t1:.2f}s!")
    print(f"Database Output: {DB_OUTPUT} ({db_size_mb:.2f} MB)")
    
    # Test queries
    test_conn = sqlite3.connect(DB_OUTPUT)
    test_cur = test_conn.cursor()
    
    test_queries = ["amul", "subway", "kellogg", "domino", "doritos", "heinz", "cadbury"]
    print("\nBenchmark SQLite Query Latencies:")
    for q in test_queries:
        norm_q = normalize_text(q)
        start = time.perf_counter()
        
        # Test 1: Exact prefix query via B-tree index
        test_cur.execute("SELECT name, cal, pro, carb, fat, category, serving_g FROM foods WHERE norm_name LIKE ? OR compact_name LIKE ? LIMIT 40", (f"{norm_q}%", f"{norm_q}%"))
        results = test_cur.fetchall()
        
        # If few results, test FTS token match
        if len(results) < 5:
            test_cur.execute("SELECT f.name, f.cal, f.pro, f.carb, f.fat, f.category, f.serving_g FROM foods_fts MATCH ? JOIN foods f ON f.id = foods_fts.rowid LIMIT 40", (f"{norm_q}*",))
            results = test_cur.fetchall()
            
        elapsed_ms = (time.perf_counter() - start) * 1000
        top_name = results[0][0] if results else "NO MATCH"
        print(f"  Query '{q}': {len(results)} results in {elapsed_ms:.2f} ms | Top: '{top_name}'")
        
    test_conn.close()

if __name__ == "__main__":
    build_sqlite_database()
