import json

# List of 50 new foods to add (Tier 1 & Tier 2 combined)
new_foods_data = [
    # ── Tier 1: Chips (6 foods) ──
    {"name": "Lay's India's Magic Masala", "cal": 537, "pro": 7, "carb": 53, "fat": 33, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Lay's American Style Cream & Onion", "cal": 542, "pro": 7, "carb": 52, "fat": 34, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Lay's Classic Salted", "cal": 537, "pro": 7, "carb": 53, "fat": 33, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Kurkure Masala Munch", "cal": 563, "pro": 6, "carb": 56, "fat": 35, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Doritos Nacho Cheese", "cal": 502, "pro": 8, "carb": 59, "fat": 26, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Pringles Sour Cream & Onion", "cal": 506, "pro": 6, "carb": 53, "fat": 30, "category": "Snacks", "gramsPerServing": 25},

    # ── Tier 1: Namkeen (2 foods) ──
    {"name": "Haldiram's Aloo Bhujia", "cal": 586, "pro": 9, "carb": 43, "fat": 42, "category": "Snacks", "gramsPerServing": 35},
    {"name": "Haldiram's Bhujia Sev", "cal": 587, "pro": 10, "carb": 40, "fat": 43, "category": "Snacks", "gramsPerServing": 35},

    # ── Tier 1: Biscuits & Cookies (5 foods) ──
    {"name": "Parle-G Glucose Biscuit", "cal": 457, "pro": 7, "carb": 78, "fat": 13, "category": "Snacks", "gramsPerPiece": 5, "gramsPerServing": 25},
    {"name": "Britannia Good Day Cashew", "cal": 499, "pro": 7, "carb": 66, "fat": 23, "category": "Snacks", "gramsPerPiece": 10, "gramsPerServing": 30},
    {"name": "Britannia Bourbon Chocolate Cream", "cal": 483, "pro": 6, "carb": 72, "fat": 19, "category": "Snacks", "gramsPerPiece": 12, "gramsPerServing": 36},
    {"name": "Sunfeast Dark Fantasy Choco Fills", "cal": 510, "pro": 5, "carb": 64, "fat": 26, "category": "Snacks", "gramsPerPiece": 15, "gramsPerServing": 30},
    {"name": "Oreo Original Vanilla Cream", "cal": 480, "pro": 5, "carb": 70, "fat": 20, "category": "Snacks", "gramsPerPiece": 9.5, "gramsPerServing": 28.5},

    # ── Tier 1: Chocolates (4 foods) ──
    {"name": "Cadbury Dairy Milk Silk Chocolate", "cal": 535, "pro": 6, "carb": 58, "fat": 31, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Cadbury 5 Star Chocolate Bar", "cal": 457, "pro": 4, "carb": 72, "fat": 17, "category": "Snacks", "gramsPerPiece": 20, "gramsPerServing": 20},
    {"name": "Nestlé KitKat Chocolate Bar", "cal": 492, "pro": 5, "carb": 64, "fat": 24, "category": "Snacks", "gramsPerPiece": 18.5, "gramsPerServing": 18.5},
    {"name": "Snickers Peanut Chocolate Bar", "cal": 512, "pro": 9, "carb": 56, "fat": 28, "category": "Snacks", "gramsPerPiece": 45, "gramsPerServing": 45},

    # ── Tier 1: Energy Drinks (2 foods) ──
    {"name": "Sting Energy Drink (Strawberry)", "cal": 28, "pro": 0, "carb": 7, "fat": 0, "category": "Drinks", "gramsPerServing": 250},
    {"name": "Monster Energy Drink (Original)", "cal": 48, "pro": 0, "carb": 12, "fat": 0, "category": "Drinks", "gramsPerPiece": 350, "gramsPerServing": 350},

    # ── Tier 1: Soft Drinks (4 foods) ──
    {"name": "Coca-Cola Original Taste", "cal": 44, "pro": 0, "carb": 11, "fat": 0, "category": "Drinks", "gramsPerServing": 300},
    {"name": "Coca-Cola Zero Sugar", "cal": 0, "pro": 0, "carb": 0, "fat": 0, "category": "Drinks", "gramsPerServing": 300},
    {"name": "Pepsi Black Cola (Zero Sugar)", "cal": 0, "pro": 0, "carb": 0, "fat": 0, "category": "Drinks", "gramsPerServing": 250},
    {"name": "Thums Up Cola", "cal": 40, "pro": 0, "carb": 10, "fat": 0, "category": "Drinks", "gramsPerServing": 300},

    # ── Tier 1: Packaged Juices (2 foods) ──
    {"name": "Real Fruit Power Mixed Fruit Juice", "cal": 56, "pro": 0, "carb": 14, "fat": 0, "category": "Drinks", "gramsPerServing": 200},
    {"name": "Maaza Mango Drink", "cal": 60, "pro": 0, "carb": 15, "fat": 0, "category": "Drinks", "gramsPerServing": 250},

    # ── Tier 1: Ready-to-Drink Coffees (1 food) ──
    {"name": "Nescafé Cold Coffee Can", "cal": 79, "pro": 2, "carb": 11, "fat": 3, "category": "Drinks", "gramsPerServing": 180},

    # ── Tier 1: Milk Drinks (1 food) ──
    {"name": "Amul Chocolate Milk Carton", "cal": 87, "pro": 3, "carb": 12, "fat": 3, "category": "Drinks", "gramsPerServing": 200},

    # ── Tier 1: Instant Noodles (2 foods) ──
    {"name": "Maggi 2-Minute Masala Noodles", "cal": 385, "pro": 8, "carb": 59, "fat": 13, "category": "Instant", "gramsPerServing": 70},
    {"name": "Buldak Samyang 2x Spicy Hot Chicken Ramen", "cal": 379, "pro": 9, "carb": 61, "fat": 11, "category": "Instant", "gramsPerServing": 140},

    # ── Tier 1: Modern Gen-Z Products (1 food) ──
    {"name": "Epigamia Strawberry Greek Yogurt", "cal": 106, "pro": 6, "carb": 16, "fat": 2, "category": "Dairy", "gramsPerServing": 90},

    # ── Tier 2: Chips (3 foods) ──
    {"name": "Lay's Spanish Tomato Tango", "cal": 537, "pro": 7, "carb": 53, "fat": 33, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Kurkure Green Chutney Style", "cal": 554, "pro": 6, "carb": 56, "fat": 34, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Bingo! Mad Angles Achari Masti", "cal": 536, "pro": 7, "carb": 55, "fat": 32, "category": "Snacks", "gramsPerServing": 40},

    # ── Tier 2: Namkeen (3 foods) ──
    {"name": "Haldiram's Khatta Meetha", "cal": 516, "pro": 8, "carb": 58, "fat": 28, "category": "Snacks", "gramsPerServing": 35},
    {"name": "Haldiram's Moong Dal (salted)", "cal": 488, "pro": 20, "carb": 48, "fat": 24, "category": "Snacks", "gramsPerServing": 35},
    {"name": "Balaji Wafers Masala Masti", "cal": 551, "pro": 7, "carb": 52, "fat": 35, "category": "Snacks", "gramsPerServing": 30},

    # ── Tier 2: Biscuits & Cookies (2 foods) ──
    {"name": "Britannia 50-50 Maska Chaska", "cal": 486, "pro": 7, "carb": 65, "fat": 22, "category": "Snacks", "gramsPerPiece": 3.5, "gramsPerServing": 21},
    {"name": "Parle Hide & Seek Chocolate Chip Cookies", "cal": 474, "pro": 6, "carb": 72, "fat": 18, "category": "Snacks", "gramsPerPiece": 4, "gramsPerServing": 20},

    # ── Tier 2: Chocolates (3 foods) ──
    {"name": "Cadbury Dairy Milk Fruit & Nut Chocolate", "cal": 526, "pro": 7, "carb": 57, "fat": 30, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Nestlé Munch Chocolate Wafer", "cal": 462, "pro": 5, "carb": 70, "fat": 18, "category": "Snacks", "gramsPerPiece": 10, "gramsPerServing": 10},
    {"name": "Amul Dark Chocolate (55%)", "cal": 540, "pro": 5, "carb": 58, "fat": 32, "category": "Snacks", "gramsPerServing": 30},

    # ── Tier 2: Energy Drinks (1 food) ──
    {"name": "Monster Ultra Energy Drink (Zero Sugar)", "cal": 4, "pro": 0, "carb": 1, "fat": 0, "category": "Drinks", "gramsPerPiece": 350, "gramsPerServing": 350},

    # ── Tier 2: Soft Drinks (2 foods) ──
    {"name": "Sprite Lemon-Lime Soda", "cal": 38, "pro": 0, "carb": 9.5, "fat": 0, "category": "Drinks", "gramsPerServing": 300},
    {"name": "Limca Lemon-Lime Carbonated Drink", "cal": 36, "pro": 0, "carb": 9, "fat": 0, "category": "Drinks", "gramsPerServing": 300},

    # ── Tier 2: Packaged Juices (1 food) ──
    {"name": "Real Fruit Power Mango Juice", "cal": 60, "pro": 0, "carb": 15, "fat": 0, "category": "Drinks", "gramsPerServing": 200},

    # ── Tier 2: Ready-to-Drink Coffees (1 food) ──
    {"name": "Sleepy Owl French Vanilla Cold Coffee Carton", "cal": 66, "pro": 2, "carb": 10, "fat": 2, "category": "Drinks", "gramsPerServing": 200},

    # ── Tier 2: Milk Drinks (2 foods) ──
    {"name": "Amul Kool Kesar Flavour Milk Can", "cal": 78, "pro": 3, "carb": 12, "fat": 2, "category": "Drinks", "gramsPerServing": 200},
    {"name": "Cavin's Chocolate Milkshake Carton", "cal": 91, "pro": 3, "carb": 13, "fat": 3, "category": "Drinks", "gramsPerServing": 200},

    # ── Tier 2: Instant Noodles (1 food) ──
    {"name": "ITC Sunfeast Yippee Magic Masala Noodles", "cal": 372, "pro": 8, "carb": 58, "fat": 12, "category": "Instant", "gramsPerServing": 70},

    # ── Tier 2: Frozen Desserts (1 food) ──
    {"name": "Kwality Wall's Cornetto Double Chocolate Ice Cream Cone", "cal": 280, "pro": 4, "carb": 39, "fat": 12, "category": "Snacks", "gramsPerPiece": 70, "gramsPerServing": 70}
]

print(f"Total new foods loaded: {len(new_foods_data)}")

# Verify Atwater calculation for each
errors = 0
for f in new_foods_data:
    calc = f["pro"] * 4 + f["carb"] * 4 + f["fat"] * 9
    diff = abs(calc - f["cal"])
    if diff > 5.0:
        print(f"ERROR: {f['name']} has macro mismatch: Calc={calc}, Declared={f['cal']}, Diff={diff}")
        errors += 1
    else:
        print(f"OK: {f['name']} - Calc={calc}, Declared={f['cal']}, Diff={diff}")

if errors == 0:
    print("SUCCESS: All 50 new foods pass the Atwater verification check!")
else:
    print(f"FAILURE: {errors} items have mismatches!")

# Generate TS code string
ts_lines = []
for f in new_foods_data:
    # Build the fields
    parts = []
    parts.append(f'name: "{f["name"]}"')
    parts.append(f'cal: {f["cal"]}')
    parts.append(f'pro: {f["pro"]}')
    parts.append(f'carb: {f["carb"]}')
    parts.append(f'fat: {f["fat"]}')
    parts.append(f'category: "{f["category"]}"')
    if "gramsPerPiece" in f:
        parts.append(f'gramsPerPiece: {f["gramsPerPiece"]}')
    if "gramsPerServing" in f:
        parts.append(f'gramsPerServing: {f["gramsPerServing"]}')
        
    line = "  { " + ", ".join(parts) + " },"
    ts_lines.append(line)

with open(r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\scratch\ts_code_snippet.txt", "w", encoding="utf-8") as f:
    f.write("\n".join(ts_lines) + "\n")

print("TS code snippet written to scratch/ts_code_snippet.txt")
