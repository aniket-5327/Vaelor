import re

candidates = [
    "Amul High Protein Milk", "Epigamia Greek Yogurt (Protein)", "Yakult", "Protein Ladoo", "Soya Chaap",
    "Chicken Seekh Kebab", "Chicken Breast Ham", "Egg Omelette", "Scrambled Eggs", "Boiled Egg (single piece)",
    "Sattu Drink", "Sattu (dry)", "Makhana (plain)", "Makhana (roasted)", "Jowar Roti",
    "Bajra Roti", "Ragi Roti", "Ragi Dosa", "Ragi Malt", "Besan Chilla",
    "Peanut Butter Sandwich", "Brown Bread Toast", "Avocado Toast", "Vegetable Omelette", "Cheese Omelette",
    "Overnight Oats", "Oats Smoothie", "Banana Shake", "Protein Oats", "Peanut Butter Banana Shake",
    "Fox Nuts Masala", "Dry Roasted Peanuts", "Dry Roasted Almonds", "Mixed Nuts", "Protein Cookie",
    "Quest Protein Bar", "RiteBite Max Protein Bar", "Yoga Bar Protein Bar", "Dates & Nuts Bar", "Peanut Protein Bar",
    "Chicken Momos", "Veg Momos", "Steamed Momos", "Fried Momos", "Paneer Momos",
    "Chicken Popcorn", "Subway Chicken Sandwich", "Subway Paneer Sandwich", "Burrito Bowl", "Chicken Rice Bowl"
]

file_path = r"src/components/ProgressScreen.tsx"
with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

db_match = re.search(r"const NI_DATABASE:\s*NIFood\[\]\s*=\s*\[(.*?)\];", content, re.DOTALL)
if not db_match:
    print("Error: Could not find NI_DATABASE")
    exit(1)

db_content = db_match.group(1)
db_names = re.findall(r'name:\s*"([^"]+)"', db_content)
db_names_lower = [name.lower() for name in db_names]

print("=== DUPLICATE & SIMILARITY CHECK ===")
for cand in candidates:
    cand_lower = cand.lower()
    
    # Exact Match Check
    if cand_lower in db_names_lower:
        idx = db_names_lower.index(cand_lower)
        print(f"Candidate: '{cand}' -> DUPLICATE (Exact match with '{db_names[idx]}')")
        continue
        
    # Similarity Check (substrings or containing key words)
    similar_matches = []
    for name in db_names:
        name_lower = name.lower()
        # If names share significant words
        cand_words = set(cand_lower.replace("(", "").replace(")", "").split())
        name_words = set(name_lower.replace("(", "").replace(")", "").split())
        shared = cand_words.intersection(name_words)
        # Skip generic stop words
        shared = {w for w in shared if w not in ["cooked", "raw", "plain", "dry", "mixed", "with", "per", "pack", "whole", "1", "single", "piece", "serving"]}
        if shared and (len(shared) >= 2 or (len(shared) == 1 and cand_lower in name_lower)):
            similar_matches.append(name)
            
    if similar_matches:
        print(f"Candidate: '{cand}' -> TOO SIMILAR (Similar entries: {similar_matches})")
    else:
        print(f"Candidate: '{cand}' -> NEW")
