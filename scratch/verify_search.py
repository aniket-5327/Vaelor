import re
import sys

file_path = r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\src\components\ProgressScreen.tsx"

with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# Locate NI_DATABASE array
db_match = re.search(r"const NI_DATABASE:\s*NIFood\[\]\s*=\s*\[(.*?)\];", content, re.DOTALL)
if not db_match:
    print("Error: Could not find NI_DATABASE")
    sys.exit(1)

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
    db_foods.append(data)

def search_emulate(query):
    q = query.lower().strip()
    q_singular = q[:-1] if (q.endswith("s") and len(q) > 3) else q
    
    results = []
    for f in db_foods:
        name_lower = f["name"].lower()
        if (q == "egg" or q == "eggs" or q_singular == "egg") and "veggie" in name_lower:
            continue
        if q in name_lower or q_singular in name_lower:
            results.append(f["name"])
    return results

# Test search queries relevant to the new regional foods
test_queries = ["fried rice", "hakka", "manchurian", "kebab", "momo", "dosa", "idli", "jhol", "ilish", "malai", "doi", "sandesh", "ghonto", "maach"]

print("=== RUNNING SEARCH VERIFICATION ===")
all_passed = True
for q in test_queries:
    res = search_emulate(q)
    print(f"Query '{q}' returned {len(res)} results:")
    for r in res:
        print(f"  - {r}")
    if len(res) == 0:
        print(f"FAILED: Query '{q}' returned no results!")
        all_passed = False

if all_passed:
    print("\nSUCCESS: Search verification completed successfully. All test queries returned matching new and existing entries.")
else:
    print("\nFAILED: Some search verification tests failed.")
    sys.exit(1)
