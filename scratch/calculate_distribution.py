import json

tier1 = [
    "Lay's India's Magic Masala",
    "Lay's American Style Cream & Onion",
    "Lay's Classic Salted",
    "Kurkure Masala Munch",
    "Doritos Nacho Cheese",
    "Pringles Sour Cream & Onion",
    "Haldiram's Aloo Bhujia",
    "Haldiram's Bhujia Sev",
    "Parle-G Glucose Biscuit",
    "Britannia Good Day Cashew",
    "Britannia Bourbon Chocolate Cream",
    "Sunfeast Dark Fantasy Choco Fills",
    "Oreo Original Vanilla Cream",
    "Cadbury Dairy Milk Silk Chocolate",
    "Cadbury 5 Star Chocolate Bar",
    "Nestlé KitKat Chocolate Bar",
    "Snickers Peanut Chocolate Bar",
    "Sting Energy Drink (Strawberry)",
    "Monster Energy Drink (Original)",
    "Coca-Cola Original Taste",
    "Coca-Cola Zero Sugar",
    "Pepsi Black Cola (Zero Sugar)",
    "Thums Up Cola",
    "Real Fruit Power Mixed Fruit Juice",
    "Maaza Mango Drink",
    "Nescafé Cold Coffee Can",
    "Amul Chocolate Milk Carton",
    "Maggi 2-Minute Masala Noodles",
    "Buldak Samyang 2x Spicy Hot Chicken Ramen",
    "Epigamia Strawberry Greek Yogurt"
]

tier2 = [
    "Lay's Spanish Tomato Tango",
    "Kurkure Green Chutney Style",
    "Bingo! Mad Angles Achari Masti",
    "Haldiram's Khatta Meetha",
    "Haldiram's Moong Dal (salted)",
    "Balaji Wafers Masala Masti",
    "Britannia 50-50 Maska Chaska",
    "Parle Hide & Seek Chocolate Chip Cookies",
    "Cadbury Dairy Milk Fruit & Nut Chocolate",
    "Nestlé Munch Chocolate Wafer",
    "Amul Dark Chocolate (55%)",
    "Monster Ultra Energy Drink (Zero Sugar)",
    "Sprite Lemon-Lime Soda",
    "Limca Lemon-Lime Carbonated Drink",
    "Real Fruit Power Mango Juice",
    "Sleepy Owl French Vanilla Cold Coffee Carton",
    "Amul Kool Kesar Flavour Milk Can",
    "Cavin's Chocolate Milkshake Carton",
    "ITC Sunfeast Yippee Magic Masala Noodles",
    "Kwality Wall's Cornetto Double Chocolate Ice Cream Cone"
]

# Let's count categories in the clean candidates json
with open(r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\scratch\clean_candidates.json", "r", encoding="utf-8") as f:
    clean = json.load(f)

# Build a lookup for category by name
cat_map = {c["name"]: c["category"] for c in clean}

# Wait, let's make sure the spelling matches the JSON keys:
# E.g. Nestlé KitKat Chocolate Bar vs Nestl KitKat Chocolate Bar in the script output
# Ah! In the print of python, Nestlé was displayed as Nestl because of encoding.
# Let's clean the keys to match exactly.
# Let's print out the exact matches and their categories.

unmatched_t1 = []
t1_cats = []
for t in tier1:
    # clean both names
    t_clean = t.replace('é', 'e').replace('', 'e')
    matched = False
    for name, cat in cat_map.items():
        name_clean = name.replace('é', 'e').replace('', 'e')
        if name_clean == t_clean:
            t1_cats.append(cat)
            matched = True
            break
    if not matched:
        unmatched_t1.append(t)

unmatched_t2 = []
t2_cats = []
for t in tier2:
    t_clean = t.replace('é', 'e').replace('', 'e')
    matched = False
    for name, cat in cat_map.items():
        name_clean = name.replace('é', 'e').replace('', 'e')
        if name_clean == t_clean:
            t2_cats.append(cat)
            matched = True
            break
    if not matched:
        unmatched_t2.append(t)

print(f"Unmatched Tier 1: {unmatched_t1}")
print(f"Unmatched Tier 2: {unmatched_t2}")

# Print distributions
from collections import Counter
print("\nTier 1 Category Distribution:")
for k, v in sorted(Counter(t1_cats).items()):
    print(f"  - {k}: {v}")

print("\nTier 2 Category Distribution:")
for k, v in sorted(Counter(t2_cats).items()):
    print(f"  - {k}: {v}")

print("\nCombined (Tier 1 + Tier 2) Category Distribution:")
for k, v in sorted(Counter(t1_cats + t2_cats).items()):
    print(f"  - {k}: {v}")

# Total candidates (205) distribution
# Load raw list categories
# Let's count them
raw_cats = [
    "Chips", "Chips", "Chips", "Chips", "Chips", "Chips", "Chips", "Chips", "Chips", "Chips",
    "Chips", "Chips", "Chips", "Chips", "Chips", "Chips", "Chips", "Chips", "Chips", "Chips",
    "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen",
    "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen", "Namkeen",
    "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies",
    "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies", "Biscuits & Cookies",
    "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates",
    "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates", "Chocolates",
    "Energy Drinks", "Energy Drinks", "Energy Drinks", "Energy Drinks", "Energy Drinks", "Energy Drinks", "Energy Drinks", "Energy Drinks", "Energy Drinks", "Energy Drinks",
    "Energy Drinks", "Energy Drinks", "Energy Drinks", "Energy Drinks", "Energy Drinks",
    "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks",
    "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks", "Soft Drinks",
    "Packaged Juices", "Packaged Juices", "Packaged Juices", "Packaged Juices", "Packaged Juices", "Packaged Juices", "Packaged Juices", "Packaged Juices", "Packaged Juices", "Packaged Juices",
    "Packaged Juices", "Packaged Juices", "Packaged Juices", "Packaged Juices", "Packaged Juices", "Packaged Juices",
    "Ready-to-drink Coffees", "Ready-to-drink Coffees", "Ready-to-drink Coffees", "Ready-to-drink Coffees", "Ready-to-drink Coffees", "Ready-to-drink Coffees", "Ready-to-drink Coffees", "Ready-to-drink Coffees", "Ready-to-drink Coffees", "Ready-to-drink Coffees",
    "Milk Drinks", "Milk Drinks", "Milk Drinks", "Milk Drinks", "Milk Drinks", "Milk Drinks", "Milk Drinks", "Milk Drinks", "Milk Drinks", "Milk Drinks",
    "Milk Drinks", "Milk Drinks", "Milk Drinks", "Milk Drinks", "Milk Drinks",
    "Protein Bars", "Protein Bars", "Protein Bars", "Protein Bars", "Protein Bars", "Protein Bars", "Protein Bars", "Protein Bars", "Protein Bars", "Protein Bars",
    "Instant Noodles", "Instant Noodles", "Instant Noodles", "Instant Noodles", "Instant Noodles", "Instant Noodles", "Instant Noodles", "Instant Noodles", "Instant Noodles", "Instant Noodles",
    "Instant Noodles", "Instant Noodles", "Instant Noodles", "Instant Noodles", "Instant Noodles",
    "Frozen Desserts", "Frozen Desserts", "Frozen Desserts", "Frozen Desserts", "Frozen Desserts", "Frozen Desserts", "Frozen Desserts", "Frozen Desserts", "Frozen Desserts", "Frozen Desserts",
    "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products",
    "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products", "Modern Gen-Z Products"
]

print("\nRaw Candidate List (205) Category Count:")
for k, v in sorted(Counter(raw_cats).items()):
    print(f"  - {k}: {v}")
