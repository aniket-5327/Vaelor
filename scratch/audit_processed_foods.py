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

print("=== DRY / UNCOOKED / BRANDED PROCESSED FOODS AUDIT ===")
for entry in entries:
    name_match = re.search(r'name:\s*"([^"]+)"', entry)
    if not name_match:
        continue
    name = name_match.group(1)
    name_lower = name.lower()
    
    # Check for processed / instant keywords
    is_processed = any(k in name_lower for k in ["noodles", "ramen", "cup", "instant", "packaged", "momo", "fries", "burger", "pizza", "canned"])
    is_dry_raw = any(k in name_lower for k in ["dry", "raw", "pack"])
    
    # Skip valid categories (meat, vegetables, oats, sattu, fruits, nuts, grains)
    is_excluded = any(k in name_lower for k in ["chicken", "beef", "fish", "prawn", "mutton", "egg", "sprout", "oats", "sattu", "almond", "peanut", "cashew", "walnut", "pistachio", "fruit", "seed", "vegetable", "paneer", "tofu", "tempeh", "curd", "ghee", "butter"])
    
    if is_processed and not is_excluded:
        print(f"Processed item: '{name}'")
    elif is_dry_raw and not is_excluded:
        print(f"Dry/Raw item: '{name}'")
