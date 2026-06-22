import json
import re

# Load existing normalized names
with open(r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\scratch\normalized_names.json", "r", encoding="utf-8") as f:
    existing_normalized = json.load(f)

# Candidates list (approx 200 items, organized by category)
candidates = [
    # ── Chips ──
    {"name": "Lay's India's Magic Masala", "category": "Chips"},
    {"name": "Lay's American Style Cream & Onion", "category": "Chips"},
    {"name": "Lay's Classic Salted", "category": "Chips"},
    {"name": "Lay's Spanish Tomato Tango", "category": "Chips"},
    {"name": "Lay's West Indies Hot 'n' Sweet Chili", "category": "Chips"},
    {"name": "Kurkure Masala Munch", "category": "Chips"},
    {"name": "Kurkure Green Chutney Style", "category": "Chips"},
    {"name": "Kurkure Chilli Chatka", "category": "Chips"},
    {"name": "Kurkure Naughty Tomato", "category": "Chips"},
    {"name": "Bingo! Mad Angles Achari Masti", "category": "Chips"},
    {"name": "Bingo! Mad Angles Tomato Madness", "category": "Chips"},
    {"name": "Bingo! Tedhe Medhe Masala Tadka", "category": "Chips"},
    {"name": "Doritos Nacho Cheese", "category": "Chips"},
    {"name": "Doritos Sweet Chilli", "category": "Chips"},
    {"name": "Doritos Cheese Supreme", "category": "Chips"},
    {"name": "Pringles Sour Cream & Onion", "category": "Chips"},
    {"name": "Pringles Original", "category": "Chips"},
    {"name": "Pringles Desi Masala Tadka", "category": "Chips"},
    {"name": "Too Yumm! Karare Munchy Masala", "category": "Chips"},
    {"name": "Too Yumm! Baked Potato Chips Classic Salted", "category": "Chips"},

    # ── Namkeen ──
    {"name": "Haldiram's Aloo Bhujia", "category": "Namkeen"},
    {"name": "Haldiram's Bhujia Sev", "category": "Namkeen"},
    {"name": "Haldiram's Moong Dal (salted)", "category": "Namkeen"},
    {"name": "Haldiram's Khatta Meetha", "category": "Namkeen"},
    {"name": "Haldiram's Nut Cracker", "category": "Namkeen"},
    {"name": "Haldiram's Panchrattan Mix", "category": "Namkeen"},
    {"name": "Haldiram's Cornflakes Mixture", "category": "Namkeen"},
    {"name": "Haldiram's Sev Murmura", "category": "Namkeen"},
    {"name": "Haldiram's Navrattan Mix", "category": "Namkeen"},
    {"name": "Bikaji Bikaneri Bhujia", "category": "Namkeen"},
    {"name": "Bikaji Kuch Kuch", "category": "Namkeen"},
    {"name": "Balaji Wafers Masala Masti", "category": "Namkeen"},
    {"name": "Balaji Wafers Chaat Chaska", "category": "Namkeen"},
    {"name": "Balaji Wafers Gathiya", "category": "Namkeen"},
    {"name": "Balaji Wafers Aloo Sev", "category": "Namkeen"},
    {"name": "Prataap Yellow Diamond Potato Chips Masala", "category": "Namkeen"},
    {"name": "Prataap Yellow Diamond Chulbule Masala", "category": "Namkeen"},
    {"name": "Gopal Gathiya", "category": "Namkeen"},
    {"name": "Gopal Bhel Mix", "category": "Namkeen"},

    # ── Biscuits & Cookies ──
    {"name": "Parle-G Glucose Biscuit", "category": "Biscuits"},
    {"name": "Britannia Good Day Cashew", "category": "Biscuits"},
    {"name": "Britannia Good Day Butter", "category": "Biscuits"},
    {"name": "Britannia Good Day Chocochip", "category": "Biscuits"},
    {"name": "Britannia Bourbon Chocolate Cream", "category": "Biscuits"},
    {"name": "Britannia Marie Gold", "category": "Biscuits"},
    {"name": "Britannia NutriChoice Digestive Biscuit", "category": "Biscuits"},
    {"name": "Britannia NutriChoice 5 Grain Biscuit", "category": "Biscuits"},
    {"name": "Britannia 50-50 Maska Chaska", "category": "Biscuits"},
    {"name": "Britannia 50-50 Sweet & Salty", "category": "Biscuits"},
    {"name": "Sunfeast Dark Fantasy Choco Fills", "category": "Biscuits"},
    {"name": "Sunfeast Dark Fantasy Bourbon", "category": "Biscuits"},
    {"name": "Sunfeast Mom's Magic Cashew & Almond", "category": "Biscuits"},
    {"name": "Sunfeast Mom's Magic Butter", "category": "Biscuits"},
    {"name": "Parle Monaco Salted Crackers", "category": "Biscuits"},
    {"name": "Parle Krackjack Sweet & Salty Biscuits", "category": "Biscuits"},
    {"name": "Parle Hide & Seek Chocolate Chip Cookies", "category": "Biscuits"},
    {"name": "Parle Milano Chocolate Chip Cookies", "category": "Biscuits"},
    {"name": "Oreo Original Vanilla Cream", "category": "Biscuits"},
    {"name": "Oreo Chocolate Cream", "category": "Biscuits"},

    # ── Chocolates ──
    {"name": "Cadbury Dairy Milk Silk Chocolate", "category": "Chocolates"},
    {"name": "Cadbury Dairy Milk Fruit & Nut Chocolate", "category": "Chocolates"},
    {"name": "Cadbury Dairy Milk Roasted Almond Chocolate", "category": "Chocolates"},
    {"name": "Cadbury Dairy Milk Crackle Chocolate", "category": "Chocolates"},
    {"name": "Cadbury 5 Star Chocolate Bar", "category": "Chocolates"},
    {"name": "Cadbury Fuse Chocolate Bar", "category": "Chocolates"},
    {"name": "Cadbury Perk Chocolate Wafer", "category": "Chocolates"},
    {"name": "Nestlé KitKat Chocolate Bar", "category": "Chocolates"},
    {"name": "Nestlé Munch Chocolate Wafer", "category": "Chocolates"},
    {"name": "Nestlé BarOne Chocolate Bar", "category": "Chocolates"},
    {"name": "Nestlé Milkybar White Chocolate", "category": "Chocolates"},
    {"name": "Snickers Peanut Chocolate Bar", "category": "Chocolates"},
    {"name": "Snickers Butterscotch Chocolate Bar", "category": "Chocolates"},
    {"name": "Snickers Almond Chocolate Bar", "category": "Chocolates"},
    {"name": "Ferrero Rocher Premium Chocolates", "category": "Chocolates"},
    {"name": "Amul Dark Chocolate (55%)", "category": "Chocolates"},
    {"name": "Amul Dark Chocolate (75%)", "category": "Chocolates"},
    {"name": "Hershey's Milk Chocolate Bar", "category": "Chocolates"},
    {"name": "Cadbury Gems", "category": "Chocolates"},
    {"name": "Lotte Choco Pie", "category": "Chocolates"},

    # ── Energy Drinks ──
    {"name": "Sting Energy Drink (Strawberry)", "category": "Energy drinks"},
    {"name": "Monster Energy Drink (Original)", "category": "Energy drinks"},
    {"name": "Monster Ultra Energy Drink (Zero Sugar)", "category": "Energy drinks"},
    {"name": "Monster Mango Loco Energy Drink", "category": "Energy drinks"},
    {"name": "Red Bull Energy Drink (Original)", "category": "Energy drinks"},
    {"name": "Red Bull Sugar Free Energy Drink", "category": "Energy drinks"},
    {"name": "Predator Energy Drink", "category": "Energy drinks"},
    {"name": "Hell Energy Drink (Classic)", "category": "Energy drinks"},
    {"name": "Coca-Cola Charged Energy Drink (Berry)", "category": "Energy drinks"},
    {"name": "Ocean Fruit Water (Peach)", "category": "Energy drinks"},
    {"name": "Ocean Fruit Water (Apple)", "category": "Energy drinks"},
    {"name": "Ocean Fruit Water (Mango)", "category": "Energy drinks"},
    {"name": "Gatorade Blue Bolt Sports Drink", "category": "Energy drinks"},
    {"name": "Gatorade Orange Sports Drink", "category": "Energy drinks"},
    {"name": "Gatorade Lemon Sports Drink", "category": "Energy drinks"},

    # ── Soft Drinks ──
    {"name": "Coca-Cola Original Taste", "category": "Soft drinks"},
    {"name": "Diet Coke", "category": "Soft drinks"},
    {"name": "Coca-Cola Zero Sugar", "category": "Soft drinks"},
    {"name": "Pepsi Original Cola", "category": "Soft drinks"},
    {"name": "Pepsi Black Cola (Zero Sugar)", "category": "Soft drinks"},
    {"name": "Thums Up Cola", "category": "Soft drinks"},
    {"name": "Sprite Lemon-Lime Soda", "category": "Soft drinks"},
    {"name": "Limca Lemon-Lime Carbonated Drink", "category": "Soft drinks"},
    {"name": "Fanta Orange Soda", "category": "Soft drinks"},
    {"name": "Mirinda Orange Soda", "category": "Soft drinks"},
    {"name": "Mountain Dew Carbonated Drink", "category": "Soft drinks"},
    {"name": "7UP Lemon-Lime Carbonated Drink", "category": "Soft drinks"},
    {"name": "Appy Fizz Apple Drink", "category": "Soft drinks"},
    {"name": "Lahori Zeera Soda", "category": "Soft drinks"},
    {"name": "Lahori Kacha Aam Soda", "category": "Soft drinks"},
    {"name": "Campa Cola Original", "category": "Soft drinks"},
    {"name": "Campa Orange Soda", "category": "Soft drinks"},
    {"name": "Campa Lemon-Lime Soda", "category": "Soft drinks"},
    {"name": "Paper Boat Ginger Lemon Tea", "category": "Soft drinks"},
    {"name": "Rooh Afza Syrup Drink", "category": "Soft drinks"},

    # ── Packaged Juices ──
    {"name": "Real Fruit Power Mixed Fruit Juice", "category": "Packaged juices"},
    {"name": "Real Fruit Power Mango Juice", "category": "Packaged juices"},
    {"name": "Real Fruit Power Guava Juice", "category": "Packaged juices"},
    {"name": "Real Fruit Power Pomegranate Juice", "category": "Packaged juices"},
    {"name": "Real Fruit Power Litchi Juice", "category": "Packaged juices"},
    {"name": "Tropicana 100% Orange Juice", "category": "Packaged juices"},
    {"name": "Tropicana Apple Juice", "category": "Packaged juices"},
    {"name": "Tropicana Mixed Fruit Juice", "category": "Packaged juices"},
    {"name": "Paper Boat Aamras Mango Fruit Drink", "category": "Packaged juices"},
    {"name": "Paper Boat Chilli Guava Fruit Drink", "category": "Packaged juices"},
    {"name": "Paper Boat Jaljeera Drink", "category": "Packaged juices"},
    {"name": "Paper Boat Aam Panna Juice", "category": "Packaged juices"},
    {"name": "B Natural Mixed Fruit Juice", "category": "Packaged juices"},
    {"name": "B Natural Mango Juice", "category": "Packaged juices"},
    {"name": "Frooti Mango Drink", "category": "Packaged juices"},
    {"name": "Maaza Mango Drink", "category": "Packaged juices"},

    # ── Ready-to-drink Coffees ──
    {"name": "Nescafé Cold Coffee Can", "category": "Ready-to-drink coffees"},
    {"name": "Nescafé Latte Coffee Can", "category": "Ready-to-drink coffees"},
    {"name": "Nescafé Intense Coffee Can", "category": "Ready-to-drink coffees"},
    {"name": "Sleepy Owl French Vanilla Cold Coffee Carton", "category": "Ready-to-drink coffees"},
    {"name": "Sleepy Owl Salted Caramel Cold Coffee Carton", "category": "Ready-to-drink coffees"},
    {"name": "Sleepy Owl Hazelnut Cold Coffee Carton", "category": "Ready-to-drink coffees"},
    {"name": "Rage Coffee Hazelnut Cold Coffee Can", "category": "Ready-to-drink coffees"},
    {"name": "Rage Coffee Dark Chocolate Cold Coffee Can", "category": "Ready-to-drink coffees"},
    {"name": "Blue Tokai Cold Brew Coffee Can", "category": "Ready-to-drink coffees"},
    {"name": "Starbucks Frappuccino Mocha Glass Bottle", "category": "Ready-to-drink coffees"},

    # ── Milk Drinks ──
    {"name": "Amul Kool Kesar Flavour Milk Can", "category": "Milk drinks"},
    {"name": "Amul Kool Elaichi Flavour Milk Can", "category": "Milk drinks"},
    {"name": "Amul Kool Badam Flavour Milk Can", "category": "Milk drinks"},
    {"name": "Amul Kool Rose Flavour Milk Can", "category": "Milk drinks"},
    {"name": "Amul Chocolate Milk Carton", "category": "Milk drinks"},
    {"name": "Cavin's Chocolate Milkshake Carton", "category": "Milk drinks"},
    {"name": "Cavin's Strawberry Milkshake Carton", "category": "Milk drinks"},
    {"name": "Cavin's Vanilla Milkshake Carton", "category": "Milk drinks"},
    {"name": "Hershey's Chocolate Milkshake Carton", "category": "Milk drinks"},
    {"name": "Hershey's Strawberry Milkshake Carton", "category": "Milk drinks"},
    {"name": "Epigamia Chocolate Milkshake Carton", "category": "Milk drinks"},
    {"name": "Epigamia Vanilla Milkshake Carton", "category": "Milk drinks"},
    {"name": "Britannia Winkin' Cow Chocolate Milkshake", "category": "Milk drinks"},
    {"name": "Britannia Winkin' Cow Strawberry Milkshake", "category": "Milk drinks"},
    {"name": "Keventers Chocolate Milkshake bottle", "category": "Milk drinks"},

    # ── Protein Bars ──
    {"name": "The Whole Truth Peanut Butter Protein Bar", "category": "Protein bars"},
    {"name": "The Whole Truth Double Chocolate Protein Bar", "category": "Protein bars"},
    {"name": "The Whole Truth Cranberry Protein Bar", "category": "Protein bars"},
    {"name": "Yoga Bar Chocolate Cranberry Protein Bar", "category": "Protein bars"},
    {"name": "Yoga Bar Hazelnut Chocolate Protein Bar", "category": "Protein bars"},
    {"name": "Yoga Bar Almond Fudge Protein Bar", "category": "Protein bars"},
    {"name": "RiteBite Max Protein Choco Slim Bar", "category": "Protein bars"},
    {"name": "RiteBite Max Protein Daily Choco Berry Bar", "category": "Protein bars"},
    {"name": "MuscleBlaze 20g Protein Bar Choco Delight", "category": "Protein bars"},
    {"name": "MuscleBlaze 10g Daily Protein Bar Choco Almond", "category": "Protein bars"},

    # ── Instant Noodles ──
    {"name": "Maggi 2-Minute Masala Noodles", "category": "Instant noodles"},
    {"name": "Maggi Oats Masala Noodles", "category": "Instant noodles"},
    {"name": "Maggi Chicken Instant Noodles", "category": "Instant noodles"},
    {"name": "ITC Sunfeast Yippee Magic Masala Noodles", "category": "Instant noodles"},
    {"name": "ITC Sunfeast Yippee Power Up Oats Noodles", "category": "Instant noodles"},
    {"name": "Ching's Secret Schezwan Instant Noodles", "category": "Instant noodles"},
    {"name": "Ching's Secret Hot Garlic Instant Noodles", "category": "Instant noodles"},
    {"name": "Nissin Top Ramen Curry Instant Noodles", "category": "Instant noodles"},
    {"name": "Nissin Top Ramen Masala Instant Noodles", "category": "Instant noodles"},
    {"name": "Wai Wai 1-Minute Ready-to-eat Noodles", "category": "Instant noodles"},
    {"name": "Wai Wai Quick Chicken Pizza Noodles", "category": "Instant noodles"},
    {"name": "Knorr Soupy Noodles Mast Masala", "category": "Instant noodles"},
    {"name": "Nissin Gekikara Hot & Spicy Korean Ramen", "category": "Instant noodles"},
    {"name": "Buldak Samyang 2x Spicy Hot Chicken Ramen", "category": "Instant noodles"},
    {"name": "Maggi Fusian Spicy Garlic Noodles", "category": "Instant noodles"},

    # ── Frozen Desserts ──
    {"name": "Kwality Wall's Cornetto Double Chocolate Ice Cream Cone", "category": "Frozen desserts"},
    {"name": "Kwality Wall's Cornetto Chocochip Ice Cream Cone", "category": "Frozen desserts"},
    {"name": "Kwality Wall's Feast Chocolate Bar", "category": "Frozen desserts"},
    {"name": "Amul Choco Bar Ice Cream", "category": "Frozen desserts"},
    {"name": "Amul Tricone Butterscotch Ice Cream Cone", "category": "Frozen desserts"},
    {"name": "Havmor Rajbhog Ice Cream Cup", "category": "Frozen desserts"},
    {"name": "Havmor Chocolate Cone Ice Cream", "category": "Frozen desserts"},
    {"name": "Mother Dairy Kulfi Ice Cream Cup", "category": "Frozen desserts"},
    {"name": "Baskin Robbins Mississippi Mud Ice Cream Cup", "category": "Frozen desserts"},
    {"name": "Baskin Robbins Gold Medal Ribbon Ice Cream Cup", "category": "Frozen desserts"},

    # ── Modern Gen-Z Products ──
    {"name": "Epigamia Natural Greek Yogurt", "category": "Modern Gen-Z products"},
    {"name": "Epigamia Blueberry Greek Yogurt", "category": "Modern Gen-Z products"},
    {"name": "Epigamia Strawberry Greek Yogurt", "category": "Modern Gen-Z products"},
    {"name": "The Whole Truth Creamy Peanut Butter", "category": "Modern Gen-Z products"},
    {"name": "Yoga Bar Muesli", "category": "Modern Gen-Z products"},
    {"name": "Yoga Bar Multigrain Energy Bar Chocolate", "category": "Modern Gen-Z products"},
    {"name": "Phab Protein Bomb Chocolate", "category": "Modern Gen-Z products"},
    {"name": "Raw Pressery Mango cold pressed Juice", "category": "Modern Gen-Z products"},
    {"name": "Raw Pressery Sugarcane cold pressed Juice", "category": "Modern Gen-Z products"},
    {"name": "Raw Pressery Coconut Water cold pressed", "category": "Modern Gen-Z products"},
    {"name": "Beyond Water Electrolyte Drink Mix", "category": "Modern Gen-Z products"},
    {"name": "Lipton Green Tea Honey Lemon", "category": "Modern Gen-Z products"},
    {"name": "Tetley Green Tea Ginger Mint Lemon", "category": "Modern Gen-Z products"},
    {"name": "Act II Instant Popcorn Butter Lover's", "category": "Modern Gen-Z products"},
    {"name": "Kellogg's K-Fit Cornflakes", "category": "Modern Gen-Z products"}
]

def normalize(name):
    n = name.lower()
    # Remove brackets/parentheses AND content inside them first? 
    # Or just remove brackets/parentheses characters?
    # Let's do both to see. If we remove just characters:
    n_char = re.sub(r'[\[\]()]', '', n)
    n_char = re.sub(r'[.,\/#!$%\^&\*;:{}=\-_`~?]', ' ', n_char)
    n_char = re.sub(r'\s+', ' ', n_char)
    n_char = n_char.strip()
    return n_char

# Helper to find matches
exact_matches = []
near_matches = []
clean_candidates = []

# Generic equivalents checking rules:
# "Exclude any item that already exists in Vaelor.
# Exclude products that already have a generic equivalent.
# Examples:
# If Peanut Butter already exists: DO NOT add: The Whole Truth Peanut Butter
# If Muesli already exists: DO NOT add: Yoga Bar Muesli
# If Red Bull already exists: DO NOT add: Red Bull
# If Aam Panna already exists: DO NOT add: Paper Boat Aam Panna"
#
# Let's map generic terms to check:
# If name contains "peanut butter", and "peanut butter" exists in Vaelor -> mark as generic duplicate
# If name contains "muesli", and "muesli" exists in Vaelor -> mark as generic duplicate
# If name contains "red bull", and "red bull" exists in Vaelor -> mark as generic duplicate
# If name contains "aam panna", and "aam panna" exists in Vaelor -> mark as generic duplicate
# If name contains "popcorn", and "popcorn" exists in Vaelor -> mark as generic duplicate
# If name contains "cornflakes", and "cornflakes" exists in Vaelor -> mark as generic duplicate
# If name contains "green tea", and "green tea" exists in Vaelor -> mark as generic duplicate
# If name contains "coconut water", and "coconut water" exists in Vaelor -> mark as generic duplicate
# If name contains "sugarcane juice", and "sugarcane juice" exists in Vaelor -> mark as generic duplicate
# If name contains "yakult", and "yakult" exists in Vaelor -> mark as generic duplicate
# If name contains "kombucha", and "kombucha" exists in Vaelor -> mark as generic duplicate

generic_map = {
    "peanut butter": "Peanut Butter",
    "muesli": "Muesli",
    "red bull": "Red Bull",
    "aam panna": "Aam Panna",
    "popcorn": "Popcorn (air-popped)",
    "cornflakes": "Cornflakes",
    "green tea": "Green Tea (plain)",
    "coconut water": "Coconut Water",
    "sugarcane juice": "Sugarcane Juice",
    "yakult": "Yakult / Yakult Probiotic Drink",
    "kombucha": "Kombucha"
}

for item in candidates:
    raw_name = item["name"]
    normalized = normalize(raw_name)
    
    # Check exact match in database
    is_exact = False
    matched_db_name = None
    for db_name in existing_normalized:
        if normalized == db_name:
            is_exact = True
            matched_db_name = db_name
            break
            
    if is_exact:
        exact_matches.append((raw_name, matched_db_name, item["category"]))
        continue
        
    # Check if a generic equivalent exists
    is_generic = False
    matched_generic = None
    for gen_key, gen_val in generic_map.items():
        if gen_key in normalized:
            is_generic = True
            matched_generic = gen_val
            break
            
    if is_generic:
        near_matches.append((raw_name, matched_generic, item["category"]))
        continue
        
    # Also check if it's already in DB under a very similar name (e.g. "soan papdi" vs "soan papdi")
    # Let's check if there are sub-strings:
    is_similar = False
    for db_name in existing_normalized:
        if db_name in normalized or normalized in db_name:
            # Let's be careful: if we have "lays classic salted" and "potato chips", they are not the same.
            # But if we have "mother dairy kulfi ice cream cup" and "kulfi plain", they are very similar.
            # If we have "rooh afza syrup drink" and "rooh afza sharbat", they are similar.
            # Let's flag them if they share key signature words.
            words_db = set(db_name.split())
            words_cand = set(normalized.split())
            common_words = words_db.intersection(words_cand)
            # if they share something very specific
            if "kulfi" in common_words or "soan" in common_words or "sattu" in common_words:
                is_similar = True
                matched_db_name = db_name
                break
                
    if is_similar:
        near_matches.append((raw_name, f"Similar to DB: {matched_db_name}", item["category"]))
        continue

    clean_candidates.append(item)

print(f"Total candidates: {len(candidates)}")
print(f"Exact duplicates: {len(exact_matches)}")
for dup in exact_matches:
    print(f"  - Exact Duplicate: '{dup[0]}' matched DB normalized: '{dup[1]}' (Category: {dup[2]})")
    
print(f"Generic/Near duplicates: {len(near_matches)}")
for dup in near_matches:
    print(f"  - Excluded (generic equivalent): '{dup[0]}' matched '{dup[1]}' (Category: {dup[2]})")

print(f"Genuinely clean new additions: {len(clean_candidates)}")
# Let's save clean candidates to a file
with open(r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\scratch\clean_candidates.json", "w", encoding="utf-8") as f:
    json.dump(clean_candidates, f, indent=2)
