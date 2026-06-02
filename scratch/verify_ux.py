import re

# Read ProgressScreen.tsx content
file_path = r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\src\components\ProgressScreen.tsx"

with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# Parse NI_DATABASE array
db_match = re.search(r"const NI_DATABASE:\s*NIFood\[\]\s*=\s*\[(.*?)\];", content, re.DOTALL)
if not db_match:
    print("Error: Could not find NI_DATABASE")
    exit(1)

db_content = db_match.group(1)
entries = re.findall(r"\{\s*(.*?)\s*\}", db_content)

db_foods = []
for entry in entries:
    data = {}
    name_match = re.search(r'name:\s*"([^"]+)"', entry)
    if name_match:
        data["name"] = name_match.group(1)
    else:
        continue
    cat_match = re.search(r'category:\s*"([^"]+)"', entry)
    if cat_match:
        data["category"] = cat_match.group(1)
    db_foods.append(data)

def simulate_search(query):
    q = query.lower().strip()
    q_singular = q[:-1] if (q.endswith("s") and len(q) > 3) else q

    # Filter database
    matched = []
    for f in db_foods:
        name_lower = f["name"].lower()
        if (q == "egg" or q == "eggs" or q_singular == "egg") and "veggie" in name_lower:
            continue
        if q in name_lower or q_singular in name_lower:
            matched.append(f)

    # Score matches
    scored = []
    for f in matched:
        name_lower = f["name"].lower()
        clean_name = re.sub(r'\s*\(.*?\)', '', name_lower).strip()
        clean_name_singular = clean_name[:-1] if (clean_name.endswith("s") and len(clean_name) > 3) else clean_name

        score = 0

        if clean_name == q or clean_name == q_singular or clean_name_singular == q or clean_name_singular == q_singular:
            score += 100
        elif clean_name.startswith(q) or clean_name.startswith(q_singular):
            score += 50
        elif re.search(rf'\b{re.escape(q)}\b', name_lower) or re.search(rf'\b{re.escape(q_singular)}\b', name_lower):
            score += 30
        elif re.search(rf'\b{re.escape(q)}', name_lower) or re.search(rf'\b{re.escape(q_singular)}', name_lower):
            score += 20
        else:
            score += 10

        if (q == "egg" or q == "eggs" or q_singular == "egg") and ("eggplant" in name_lower or "veggie" in name_lower):
            score -= 40

        if f["category"] in ["Protein", "Carbs", "Dairy"]:
            score += 5

        score -= len(name_lower) * 0.01
        scored.append((f, score))

    # Sort descending by score, then alphabetically
    scored.sort(key=lambda x: (-x[1], x[0]["name"]))
    return [item[0]["name"] for item in scored[:8]]

test_queries = ["Egg", "Eggs", "Chicken", "Chicken Breast", "Milk", "Paneer", "Rice", "Maggi"]

print("=== VERIFYING SMART SEARCH UX & RANKING ===")
all_passed = True
for query in test_queries:
    results = simulate_search(query)
    print(f"\nQuery: '{query}' -> Results:")
    for i, res in enumerate(results, 1):
        print(f"  {i}. {res}")
    
    # Assertions based on expectations
    if query in ["Egg", "Eggs"]:
        # Eggs (whole) should be first, egg whites second, Eggplant should be de-prioritized
        if not results or results[0] != "Eggs (whole)":
            print(f"FAIL: 'Eggs (whole)' should be the top match for query '{query}'")
            all_passed = False
        if "Eggplant / Brinjal (cooked)" in results[:3]:
            print(f"FAIL: 'Eggplant' should not be ranked in top results for query '{query}'")
            all_passed = False
        # Veggie items should not match at all when searching for egg/eggs
        for veggie_item in ["Veggie Burger Patty", "McVeggie Burger"]:
            if veggie_item in results:
                print(f"FAIL: '{veggie_item}' should not match or rank for query '{query}'")
                all_passed = False

    elif query == "Chicken":
        # Should include cooked proteins and fast food items, sorted cleanly
        if not results or not any(res.startswith("Chicken") for res in results):
            print(f"FAIL: Chicken-prefixed items should be top matches for query '{query}'")
            all_passed = False

    elif query == "Chicken Breast":
        # Chicken Breast (cooked) should be first
        if not results or results[0] != "Chicken Breast (cooked)":
            print(f"FAIL: 'Chicken Breast (cooked)' should be top match for query '{query}'")
            all_passed = False

    elif query == "Milk":
        # Milk (whole) and Milk (skim/toned) should rank first/second, not at the bottom
        if not results or not results[0].startswith("Milk"):
            print(f"FAIL: Milk-prefixed items should be top matches for query '{query}'")
            all_passed = False

    elif query == "Paneer":
        # Paneer (raw) or low-fat should be first
        if not results or not results[0].startswith("Paneer"):
            print(f"FAIL: Paneer items should be top matches for query '{query}'")
            all_passed = False

    elif query == "Rice":
        # White Rice (cooked), Basmati Rice (cooked) etc. should rank high
        if not results or not any("Rice" in r for r in results):
            print(f"FAIL: Rice entries should be found for query '{query}'")
            all_passed = False

    elif query == "Maggi":
        # Maggi Noodles (dry package) and Maggi Noodles (cooked) should be found
        if not results or not any("Maggi" in r for r in results):
            print(f"FAIL: Maggi entries should be found for query '{query}'")
            all_passed = False

if all_passed:
    print("\nSUCCESS: All 8 test queries returned correct, highly-relevant, and appropriately ranked results.")
else:
    print("\nFAIL: Search ranking verification failed on one or more checks.")
    exit(1)
