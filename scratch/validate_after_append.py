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

new_food_names = {
    "Chicken Fried Rice", "Veg Fried Rice", "Veg Hakka Noodles", "Chicken Hakka Noodles",
    "Chili Chicken", "Chili Paneer", "Veg Manchurian", "Chicken Manchurian",
    "Chicken Tikka Kebab", "Paneer Tikka Kebab", "Hara Bhara Kebab", "Chicken Fried Momos",
    "Lemon Rice", "Rava Dosa", "Rava Idli", "Pesarattu", "Appam", "Avial",
    "Tomato Rice", "Coconut Rice", "Vegetable Kurma",
    "Machher Jhol", "Shorshe Ilish", "Chingri Malai Curry", "Chholar Dal",
    "Mishti Doi", "Sandesh", "Muri Ghonto", "Doi Maach"
}

errors = []

# Validate the new foods specifically
print("\n=== VALIDATING NEWLY ADDED FOODS (EXPANSION PACK #2) ===")
added_count = 0
for f in db_foods:
    name = f["name"]
    if name in new_food_names:
        added_count += 1
        cal = f["cal"]
        pro = f["pro"]
        carb = f["carb"]
        fat = f["fat"]
        
        calc_cal = pro * 4 + carb * 4 + fat * 9
        diff = abs(cal - calc_cal)
        
        # 1. Atwater check
        if diff > 0.05:
            errors.append(f"New Food '{name}': Atwater mismatch. Declared {cal}, calculated {calc_cal:.1f}")
            
        # 2. Portion check sanity
        gs = f["gramsPerServing"]
        gp = f["gramsPerPiece"]
        if gs is not None and (gs < 10 or gs > 1000):
            errors.append(f"New Food '{name}': serving size {gs}g is outside sane range [10, 1000]")
        if gp is not None and (gp < 1 or gp > 1000):
            errors.append(f"New Food '{name}': piece size {gp}g is outside sane range [1, 1000]")
            
        # 3. Category validation
        valid_cats = {"Protein", "Dairy", "Indian", "Carbs", "FastFood", "Snacks", "Drinks", "Vegetables", "Fruits", "Fats", "Instant"}
        if f["category"] not in valid_cats:
            errors.append(f"New Food '{name}': invalid category '{f['category']}'")

print(f"Verified {added_count} newly added foods in NI_DATABASE.")
if added_count != 29:
    errors.append(f"Mismatch in added count: expected 29 new foods, but found {added_count} in database.")

# Global duplicate check
print("\n=== GLOBAL DUPLICATE CHECK ===")
names = [f["name"] for f in db_foods]
duplicate_names = set([x for x in names if names.count(x) > 1])
if duplicate_names:
    errors.append(f"Duplicate food names found globally: {duplicate_names}")
else:
    print("SUCCESS: Global database name uniqueness verified.")

if errors:
    print("\n--- VALIDATION ERRORS ---")
    for err in errors:
        print(err)
    sys.exit(1)
else:
    print("\nAll validation checks for Expansion Pack #2 passed successfully!")
