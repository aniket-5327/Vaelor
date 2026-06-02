import re

file_path = r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\src\components\ProgressScreen.tsx"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

db_match = re.search(r"const NI_DATABASE:\s*NIFood\[\]\s*=\s*\[(.*?)\];", content, re.DOTALL)
if not db_match:
    print("Could not find NI_DATABASE")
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
    for key in ["cal", "pro", "carb", "fat", "gramsPerPiece", "gramsPerServing"]:
        match = re.search(rf'{key}:\s*([\d\.]+)', entry)
        if match:
            data[key] = float(match.group(1)) if "." in match.group(1) else int(match.group(1))
        else:
            data[key] = None
    db_foods.append(data)

print(f"Loaded {len(db_foods)} foods.")

# 1. Look for Exact Duplicates (identical names)
names = [f["name"] for f in db_foods]
seen_names = {}
duplicates = []
for i, name in enumerate(names):
    name_lower = name.lower()
    if name_lower in seen_names:
        duplicates.append((seen_names[name_lower], name))
    else:
        seen_names[name_lower] = name

print("\n--- EXACT DUPLICATES (Same name) ---")
if duplicates:
    for dup in duplicates:
        print(f"Duplicate found: '{dup[0]}' and '{dup[1]}'")
else:
    print("No exact duplicate names found.")

# 2. Look for Near-Duplicates / Similar Names
print("\n--- NEAR DUPLICATES (Similar words) ---")
grouped_by_keywords = {}
for f in db_foods:
    name_clean = re.sub(r"\s*\(.*?\)", "", f["name"].lower()).strip()
    words = tuple(sorted([w for w in name_clean.split() if w not in ["cooked", "raw", "plain", "dry", "mixed", "with", "per", "pack", "whole", "1", "single", "piece", "serving"]]))
    if len(words) >= 2:
        grouped_by_keywords.setdefault(words, []).append(f["name"])

for words, group in grouped_by_keywords.items():
    if len(group) > 1:
        print(f"Similar group {words}: {group}")

# 3. Look for Redundant / Identical Macros
print("\n--- IDENTICAL MACROS & CATEGORY ---")
macro_map = {}
for f in db_foods:
    key = (f["cal"], f["pro"], f["carb"], f["fat"], f["category"])
    macro_map.setdefault(key, []).append(f["name"])

for macros, group in macro_map.items():
    if len(group) > 1:
        print(f"Identical macros {macros}: {group}")
