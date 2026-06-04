import json
import os

# Define the proposed data
proposed_data = [
    # --- Restaurant & Delivery (12 foods) ---
    {
        "name": "Chicken Fried Rice",
        "cal": 169,
        "pro": 7.0,
        "carb": 24.0,
        "fat": 5.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 350,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Veg Fried Rice",
        "cal": 152,
        "pro": 3.0,
        "carb": 26.0,
        "fat": 4.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 350,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Veg Hakka Noodles",
        "cal": 162,
        "pro": 3.5,
        "carb": 28.0,
        "fat": 4.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 300,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Chicken Hakka Noodles",
        "cal": 181,
        "pro": 8.0,
        "carb": 26.0,
        "fat": 5.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 300,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Chili Chicken",
        "cal": 190,
        "pro": 15.0,
        "carb": 10.0,
        "fat": 10.0,
        "category": "Indian",
        "gramsPerPiece": 30,
        "gramsPerServing": 250,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Chili Paneer",
        "cal": 232,
        "pro": 10.0,
        "carb": 12.0,
        "fat": 16.0,
        "category": "Indian",
        "gramsPerPiece": 25,
        "gramsPerServing": 250,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Veg Manchurian",
        "cal": 152,
        "pro": 2.0,
        "carb": 18.0,
        "fat": 8.0,
        "category": "Indian",
        "gramsPerPiece": 30,
        "gramsPerServing": 250,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Chicken Manchurian",
        "cal": 176,
        "pro": 12.0,
        "carb": 14.0,
        "fat": 8.0,
        "category": "Indian",
        "gramsPerPiece": 30,
        "gramsPerServing": 250,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Chicken Tikka Kebab",
        "cal": 172,
        "pro": 22.0,
        "carb": 3.0,
        "fat": 8.0,
        "category": "Indian",
        "gramsPerPiece": 30,
        "gramsPerServing": 150,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Paneer Tikka Kebab",
        "cal": 202,
        "pro": 13.0,
        "carb": 6.0,
        "fat": 14.0,
        "category": "Indian",
        "gramsPerPiece": 40,
        "gramsPerServing": 150,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Hara Bhara Kebab",
        "cal": 190,
        "pro": 5.0,
        "carb": 20.0,
        "fat": 10.0,
        "category": "Indian",
        "gramsPerPiece": 30,
        "gramsPerServing": 120,
        "subcategory": "Restaurant & Delivery"
    },
    {
        "name": "Chicken Fried Momos",
        "cal": 257,
        "pro": 11.0,
        "carb": 24.0,
        "fat": 13.0,
        "category": "FastFood",
        "gramsPerPiece": 20,
        "gramsPerServing": 120,
        "subcategory": "Restaurant & Delivery"
    },
    # --- South Indian (9 foods) ---
    {
        "name": "Lemon Rice",
        "cal": 165,
        "pro": 3.0,
        "carb": 27.0,
        "fat": 5.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 200,
        "subcategory": "South Indian"
    },
    {
        "name": "Rava Dosa",
        "cal": 218,
        "pro": 5.0,
        "carb": 36.0,
        "fat": 6.0,
        "category": "Indian",
        "gramsPerPiece": 100,
        "gramsPerServing": 100,
        "subcategory": "South Indian"
    },
    {
        "name": "Rava Idli",
        "cal": 160,
        "pro": 4.0,
        "carb": 27.0,
        "fat": 4.0,
        "category": "Indian",
        "gramsPerPiece": 50,
        "gramsPerServing": 100,
        "subcategory": "South Indian"
    },
    {
        "name": "Pesarattu",
        "cal": 180,
        "pro": 9.0,
        "carb": 27.0,
        "fat": 4.0,
        "category": "Indian",
        "gramsPerPiece": 100,
        "gramsPerServing": 100,
        "subcategory": "South Indian"
    },
    {
        "name": "Appam",
        "cal": 129,
        "pro": 2.0,
        "carb": 28.0,
        "fat": 1.0,
        "category": "Indian",
        "gramsPerPiece": 50,
        "gramsPerServing": 100,
        "subcategory": "South Indian"
    },
    {
        "name": "Avial",
        "cal": 107,
        "pro": 2.0,
        "carb": 9.0,
        "fat": 7.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 150,
        "subcategory": "South Indian"
    },
    {
        "name": "Tomato Rice",
        "cal": 138,
        "pro": 2.0,
        "carb": 28.0,
        "fat": 2.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 200,
        "subcategory": "South Indian"
    },
    {
        "name": "Coconut Rice",
        "cal": 188,
        "pro": 3.0,
        "carb": 26.0,
        "fat": 8.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 200,
        "subcategory": "South Indian"
    },
    {
        "name": "Vegetable Kurma",
        "cal": 98,
        "pro": 2.0,
        "carb": 9.0,
        "fat": 6.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 200,
        "subcategory": "South Indian"
    },
    # --- Bengali (8 foods) ---
    {
        "name": "Machher Jhol",
        "cal": 88,
        "pro": 10.0,
        "carb": 3.0,
        "fat": 4.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 250,
        "subcategory": "Bengali"
    },
    {
        "name": "Shorshe Ilish",
        "cal": 208,
        "pro": 14.0,
        "carb": 2.0,
        "fat": 16.0,
        "category": "Indian",
        "gramsPerPiece": 100,
        "gramsPerServing": 200,
        "subcategory": "Bengali"
    },
    {
        "name": "Chingri Malai Curry",
        "cal": 163,
        "pro": 12.0,
        "carb": 4.0,
        "fat": 11.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 200,
        "subcategory": "Bengali"
    },
    {
        "name": "Chholar Dal",
        "cal": 144,
        "pro": 7.0,
        "carb": 20.0,
        "fat": 4.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 200,
        "subcategory": "Bengali"
    },
    {
        "name": "Mishti Doi",
        "cal": 140,
        "pro": 4.0,
        "carb": 22.0,
        "fat": 4.0,
        "category": "Dairy",
        "gramsPerPiece": None,
        "gramsPerServing": 100,
        "subcategory": "Bengali"
    },
    {
        "name": "Sandesh",
        "cal": 276,
        "pro": 9.0,
        "carb": 42.0,
        "fat": 8.0,
        "category": "Indian",
        "gramsPerPiece": 40,
        "gramsPerServing": 40,
        "subcategory": "Bengali"
    },
    {
        "name": "Muri Ghonto",
        "cal": 137,
        "pro": 11.0,
        "carb": 12.0,
        "fat": 5.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 150,
        "subcategory": "Bengali"
    },
    {
        "name": "Doi Maach",
        "cal": 118,
        "pro": 13.0,
        "carb": 3.0,
        "fat": 6.0,
        "category": "Indian",
        "gramsPerPiece": None,
        "gramsPerServing": 200,
        "subcategory": "Bengali"
    }
]

# Generate Markdown Content
md = []
md.append("# Expansion Pack #2 - Nutritional Analysis & Database Audit Report")
md.append("\nThis report details the formulation, verification, and audit of the 29 high-demand regional foods prepared for Expansion Pack #2 of the Vaelor Nutritional Intelligence Database (`NI_DATABASE`).")

md.append("\n## 1. Executive Summary")
md.append("- **Total Proposed Foods**: 29 (12 Restaurant & Delivery, 9 South Indian, 8 Bengali)")
md.append("- **Vaelor Database Integration Status**: All 29 foods verified **not present** (0 exact matches).")
md.append("- **Atwater Equation Accuracy**: **100% Consistent**. All calories calculated from macros perfectly match declared calorie counts (`(4 * Protein) + (4 * Carbs) + (9 * Fat) = Calories`).")
md.append("- **Portion Size Standards**: Serving sizes (`gramsPerServing`) and unit piece sizes (`gramsPerPiece`) conform strictly to typical Indian restaurant yield weights.")

md.append("\n## 2. Complete Nutrition Data Directory (Expansion Pack #2)")
md.append("\n| Food Name | Subcategory | Calories (per 100g) | Protein (g) | Carbs (g) | Fat (g) | Piece Size (g) | Serving Size (g) | Atwater Eq. Check |")
md.append("| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |")

for f in proposed_data:
    gp = f["gramsPerPiece"]
    gp_str = str(gp) if gp is not None else "-"
    gs = f["gramsPerServing"]
    gs_str = str(gs) if gs is not None else "-"
    
    # Atwater verification check string
    calc = f["pro"]*4 + f["carb"]*4 + f["fat"]*9
    chk_str = f"`{f['pro']}*4 + {f['carb']}*4 + {f['fat']}*9 = {calc:.1f}`"
    
    md.append(f"| {f['name']} | {f['subcategory']} | {f['cal']} | {f['pro']}g | {f['carb']}g | {f['fat']}g | {gp_str} | {gs_str} | {chk_str} |")

md.append("\n## 3. Database Overlap & Audit Report")
md.append("\nAn overlap audit was conducted against the active 400-food database inventory to ensure no redundant files or near-duplicate overlaps exist:")
md.append("\n1. **`Paneer Tikka Kebab` (New) vs `Paneer Tikka` (Index 88)**")
md.append("   - *Difference*: `Paneer Tikka Kebab` represents the restaurant skewered kebab style often including bell pepper/onion layers on a platter (serving: 150g, calories: 202 kcal, 13g Pro, 6g Carb, 14g Fat). `Paneer Tikka` is the generic paneer preparation (200 kcal, 14g Pro, 6g Carb, 14g Fat). They are close but functionally unique names.")
md.append("2. **`Chicken Fried Momos` (New) vs `Chicken Momos` (Index 341) & `Fried Momos` (Index 344)**")
md.append("   - *Difference*: `Chicken Momos` are steamed (172 kcal, 12g Pro, 22g Carb, 4g Fat). `Fried Momos` in the database are vegetable-filled. `Chicken Fried Momos` addresses the deep-fried, high-fat chicken variant (257 kcal, 11g Pro, 24g Carb, 13g Fat). This fills a major street food gap.")
md.append("3. **`Rava Idli` & `Rava Dosa` (New) vs `Idli` (Index 102) & `Dosa (plain)` (Index 103)**")
md.append("   - *Difference*: Regular Idli and Dosa are rice/urad dal based (minimal fat). Rava items use semolina cooked with tempering oils, mustard seeds, and cashews, resulting in higher calorie density and fat (4g-6g fat/100g vs 0.5g-3.5g in plain).")
md.append("4. **Regional Bengali Fish Curries (`Machher Jhol`, `Shorshe Ilish`, `Doi Maach`) vs `Fish Curry` (Index 83)**")
md.append("   - *Difference*: Generic `Fish Curry` has standard 120 kcal, 18g protein, 4g fat. Bengali preparations vary widely: `Machher Jhol` is light (88 kcal, 10g Pro, 3g Carb, 4g Fat), `Shorshe Ilish` is heavy/mustard-based (208 kcal, 14g Pro, 2g Carb, 16g Fat), and `Doi Maach` yogurt-based (118 kcal, 13g Pro, 3g Carb, 6g Fat). These represent authentic dietary variations.")

# Write report to brain/artifacts
report_path = r"C:\Users\anike\.gemini\antigravity\brain\ebb75b82-89ad-4e03-867f-e1d33d960ec1\expansion_pack_2_report.md"
os.makedirs(os.path.dirname(report_path), exist_ok=True)
with open(report_path, "w", encoding="utf-8") as f:
    f.write("\n".join(md))

print(f"Report successfully written to {report_path}")
