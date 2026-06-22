import re
import json

file_path = r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\src\utils\niDatabase.ts"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# find all lines matching the food object pattern
# Example: { name: "Chicken Breast (cooked)",     cal: 165, pro: 31,   carb: 0,    fat: 3.6, category: "Protein", gramsPerServing: 170 },
pattern = r'\{\s*name:\s*"([^"]+)",\s*cal:\s*([\d\.]+),\s*pro:\s*([\d\.]+),\s*carb:\s*([\d\.]+),\s*fat:\s*([\d\.]+),\s*category:\s*"([^"]+)"'
matches = re.findall(pattern, content)

print(f"Regex found {len(matches)} matches.")

# Let's write the names and categories to a json
db_foods = []
for m in matches:
    db_foods.append({
        "name": m[0],
        "cal": float(m[1]),
        "pro": float(m[2]),
        "carb": float(m[3]),
        "fat": float(m[4]),
        "category": m[5]
    })

with open(r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\scratch\parsed_db.json", "w", encoding="utf-8") as f:
    json.dump(db_foods, f, indent=2)

print("Saved to parsed_db.json. Last 5 items:")
for f in db_foods[-5:]:
    print(f)
