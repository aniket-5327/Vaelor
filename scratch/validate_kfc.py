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
        
    cat_match = re.search(r'category:\s*"([^"]+)"', entry)
    if cat_match:
        data["category"] = cat_match.group(1)
        
    for key in ["cal", "pro", "carb", "fat", "gramsPerPiece", "gramsPerServing"]:
        match = re.search(rf'{key}:\s*([\d\.]+)', entry)
        if match:
            val_str = match.group(1)
            if "." in val_str:
                data[key] = float(val_str)
            else:
                data[key] = int(val_str)
        elif key in ["cal", "pro", "carb", "fat"]:
            data[key] = 0.0
        else:
            data[key] = None
    db_foods.append(data)

print(f"Total foods in database: {len(db_foods)}")

errors = []

# Validate the new KFC food entry
kfc_entry = next((f for f in db_foods if f["name"] == "KFC Chicken Strips (India)"), None)
if not kfc_entry:
    errors.append("Error: 'KFC Chicken Strips (India)' not found in database!")
else:
    print("\n=== VALIDATING KFC ENTRY ===")
    cal = kfc_entry["cal"]
    pro = kfc_entry["pro"]
    carb = kfc_entry["carb"]
    fat = kfc_entry["fat"]
    gp = kfc_entry["gramsPerPiece"]
    gs = kfc_entry["gramsPerServing"]
    category = kfc_entry["category"]
    
    # 1. Atwater check
    calc_cal = pro * 4 + carb * 4 + fat * 9
    diff = abs(cal - calc_cal)
    print(f"Name: {kfc_entry['name']}")
    print(f"Category: {category}")
    print(f"Macros: {cal} kcal, {pro}g Pro, {carb}g Carb, {fat}g Fat")
    print(f"Portions: Piece={gp}g, Serving={gs}g")
    
    if diff > 0.01:
        errors.append(f"KFC Atwater discrepancy: declared {cal}, calculated {calc_cal:.1f}")
    else:
        print("SUCCESS: KFC Atwater equation matches perfectly!")
        
    # 2. Portion size validation
    if gp != 47 or gs != 141:
        errors.append(f"KFC portion sizes are incorrect: expected piece=47, serving=141, got piece={gp}, serving={gs}")
    else:
        print("SUCCESS: KFC portion sizes are correct!")

# Global duplicate check
print("\n=== GLOBAL DUPLICATE CHECK ===")
names = [f["name"] for f in db_foods]
duplicate_names = set([x for x in names if names.count(x) > 1])
if duplicate_names:
    errors.append(f"Duplicate food names found globally: {duplicate_names}")
else:
    print("SUCCESS: Global database name uniqueness verified.")

# Search emulation check
print("\n=== SEARCH EMULATION CHECK ===")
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

res_kfc = search_emulate("kfc")
res_strips = search_emulate("strips")
print("Search 'kfc' results:", res_kfc)
print("Search 'strips' results:", res_strips)

if "KFC Chicken Strips (India)" not in res_kfc:
    errors.append("Search for 'kfc' failed to return the KFC entry.")
if "KFC Chicken Strips (India)" not in res_strips:
    errors.append("Search for 'strips' failed to return the KFC entry.")

if errors:
    print("\n--- VALIDATION ERRORS ---")
    for err in errors:
        print(err)
    sys.exit(1)
else:
    print("\nAll validation checks for KFC entry passed successfully!")
