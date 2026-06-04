import re

# Read ProgressScreen.tsx to extract the names in NI_DATABASE
file_path = r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\src\components\ProgressScreen.tsx"

with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# Find the NI_DATABASE array content
# We will look for const NI_DATABASE: NIFood[] = [ ... ]
db_match = re.search(r"const NI_DATABASE:\s*NIFood\[\]\s*=\s*\[(.*?)\];", content, re.DOTALL)
if not db_match:
    print("Could not find NI_DATABASE definition in file.")
    exit(1)

db_content = db_match.group(1)

# Extract name strings
# { name: "Chicken Breast (cooked)", ... } or similar
names = re.findall(r'name:\s*["\'](.*?)["\']', db_content)
print(f"Loaded {len(names)} food names from NI_DATABASE.")

proposed_foods = [
    # Restaurant & Delivery
    "Chicken Fried Rice",
    "Veg Fried Rice",
    "Veg Hakka Noodles",
    "Chicken Hakka Noodles",
    "Chili Chicken",
    "Chili Paneer",
    "Veg Manchurian",
    "Chicken Manchurian",
    "Chicken Tikka Kebab",
    "Paneer Tikka Kebab",
    "Hara Bhara Kebab",
    "Chicken Fried Momos",
    # South Indian
    "Lemon Rice",
    "Rava Dosa",
    "Rava Idli",
    "Pesarattu",
    "Appam",
    "Avial",
    "Tomato Rice",
    "Coconut Rice",
    "Vegetable Kurma",
    # Bengali
    "Machher Jhol",
    "Shorshe Ilish",
    "Chingri Malai Curry",
    "Chholar Dal",
    "Mishti Doi",
    "Sandesh",
    "Muri Ghonto",
    "Doi Maach"
]

print("\n--- Checking for exact/substring matches in NI_DATABASE ---")
found_count = 0
for food in proposed_foods:
    # Check exact match
    exact_match = [n for n in names if n.lower() == food.lower()]
    # Check close match
    close_matches = [n for n in names if food.lower() in n.lower() or n.lower() in food.lower()]
    
    if exact_match:
        print(f"EXACT MATCH FOUND: '{food}' matches '{exact_match[0]}'")
        found_count += 1
    elif close_matches:
        print(f"Close match for '{food}': {close_matches}")
    else:
        print(f"'{food}': No match (safe to add)")

print(f"\nTotal exact matches found: {found_count}")
