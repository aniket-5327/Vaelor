import json

new_foods = [
    # ── Category: Drinks (8 foods) ──
    {"name": "Amul High Protein Milk", "cal": 63, "pro": 7.5, "carb": 4.9, "fat": 1.5, "category": "Drinks", "gramsPerServing": 200},
    {"name": "Yakult", "cal": 77, "pro": 1.2, "carb": 18.0, "fat": 0.1, "category": "Drinks", "gramsPerPiece": 65, "gramsPerServing": 65},
    {"name": "Sattu Drink", "cal": 36, "pro": 2.2, "carb": 5.8, "fat": 0.5, "category": "Drinks", "gramsPerServing": 250},
    {"name": "Ragi Malt", "cal": 86, "pro": 3.0, "carb": 15.0, "fat": 1.5, "category": "Drinks", "gramsPerServing": 250},
    {"name": "Oats Smoothie", "cal": 98, "pro": 3.5, "carb": 17.0, "fat": 1.8, "category": "Drinks", "gramsPerServing": 300},
    {"name": "Banana Shake", "cal": 90, "pro": 3.0, "carb": 14.5, "fat": 2.2, "category": "Drinks", "gramsPerServing": 300},
    {"name": "Peanut Butter Banana Shake", "cal": 119, "pro": 4.5, "carb": 15.0, "fat": 4.5, "category": "Drinks", "gramsPerServing": 300},
    
    # ── Category: Dairy (1 food) ──
    {"name": "Epigamia Greek Yogurt (Protein)", "cal": 78, "pro": 10.0, "carb": 5.0, "fat": 2.0, "category": "Dairy", "gramsPerPiece": 90, "gramsPerServing": 90},
    
    # ── Category: Protein (5 foods) ──
    {"name": "Chicken Breast Ham", "cal": 97, "pro": 17.0, "carb": 1.5, "fat": 2.5, "category": "Protein", "gramsPerPiece": 15, "gramsPerServing": 60},
    {"name": "Egg Omelette", "cal": 165, "pro": 11.0, "carb": 1.0, "fat": 13.0, "category": "Protein", "gramsPerPiece": 100, "gramsPerServing": 100},
    {"name": "Scrambled Eggs", "cal": 158, "pro": 11.0, "carb": 1.5, "fat": 12.0, "category": "Protein", "gramsPerServing": 100},
    {"name": "Boiled Egg (single piece)", "cal": 155, "pro": 13.0, "carb": 1.1, "fat": 11.0, "category": "Protein", "gramsPerPiece": 50, "gramsPerServing": 50},
    {"name": "Vegetable Omelette", "cal": 147, "pro": 9.5, "carb": 3.5, "fat": 10.5, "category": "Protein", "gramsPerPiece": 130, "gramsPerServing": 130},
    {"name": "Cheese Omelette", "cal": 218, "pro": 13.5, "carb": 1.5, "fat": 17.5, "category": "Protein", "gramsPerPiece": 120, "gramsPerServing": 120},
    
    # ── Category: Indian (11 foods) ──
    {"name": "Protein Ladoo", "cal": 430, "pro": 20.0, "carb": 38.0, "fat": 22.0, "category": "Indian", "gramsPerPiece": 40, "gramsPerServing": 40},
    {"name": "Soya Chaap", "cal": 157, "pro": 16.0, "carb": 12.0, "fat": 5.0, "category": "Indian", "gramsPerPiece": 70, "gramsPerServing": 140},
    {"name": "Chicken Seekh Kebab", "cal": 178, "pro": 18.0, "carb": 4.0, "fat": 10.0, "category": "Indian", "gramsPerPiece": 50, "gramsPerServing": 100},
    {"name": "Sattu (dry)", "cal": 367, "pro": 22.4, "carb": 58.0, "fat": 5.0, "category": "Indian", "gramsPerServing": 30},
    {"name": "Jowar Roti", "cal": 239, "pro": 6.5, "carb": 50.0, "fat": 1.5, "category": "Indian", "gramsPerPiece": 50, "gramsPerServing": 50},
    {"name": "Bajra Roti", "cal": 251, "pro": 7.0, "carb": 50.0, "fat": 2.5, "category": "Indian", "gramsPerPiece": 50, "gramsPerServing": 50},
    {"name": "Ragi Roti", "cal": 230, "pro": 5.5, "carb": 48.0, "fat": 1.8, "category": "Indian", "gramsPerPiece": 50, "gramsPerServing": 50},
    {"name": "Ragi Dosa", "cal": 185, "pro": 4.5, "carb": 35.0, "fat": 3.0, "category": "Indian", "gramsPerPiece": 80, "gramsPerServing": 80},
    {"name": "Besan Chilla", "cal": 207, "pro": 10.0, "carb": 26.0, "fat": 7.0, "category": "Indian", "gramsPerPiece": 75, "gramsPerServing": 150},
    
    # ── Category: Carbs (4 foods) ──
    {"name": "Brown Bread Toast", "cal": 270, "pro": 9.5, "carb": 50.0, "fat": 3.5, "category": "Carbs", "gramsPerPiece": 22, "gramsPerServing": 44},
    {"name": "Overnight Oats", "cal": 127, "pro": 5.0, "carb": 20.0, "fat": 3.0, "category": "Carbs", "gramsPerServing": 200},
    {"name": "Protein Oats", "cal": 143, "pro": 13.0, "carb": 17.0, "fat": 2.5, "category": "Carbs", "gramsPerServing": 200},
    
    # ── Category: Snacks (12 foods) ──
    {"name": "Peanut Butter Sandwich", "cal": 333, "pro": 13.5, "carb": 36.0, "fat": 15.0, "category": "Snacks", "gramsPerPiece": 66, "gramsPerServing": 66},
    {"name": "Avocado Toast", "cal": 188, "pro": 4.0, "carb": 16.0, "fat": 12.0, "category": "Snacks", "gramsPerPiece": 75, "gramsPerServing": 75},
    {"name": "Makhana (plain)", "cal": 348, "pro": 9.7, "carb": 77.0, "fat": 0.1, "category": "Snacks", "gramsPerServing": 25},
    {"name": "Makhana (roasted)", "cal": 348, "pro": 9.7, "carb": 77.0, "fat": 0.1, "category": "Snacks", "gramsPerServing": 25},
    {"name": "Fox Nuts Masala", "cal": 419, "pro": 8.5, "carb": 68.0, "fat": 12.5, "category": "Snacks", "gramsPerServing": 25},
    {"name": "Dry Roasted Peanuts", "cal": 585, "pro": 24.0, "carb": 12.0, "fat": 49.0, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Dry Roasted Almonds", "cal": 601, "pro": 21.0, "carb": 10.0, "fat": 53.0, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Mixed Nuts", "cal": 610, "pro": 20.0, "carb": 11.0, "fat": 54.0, "category": "Snacks", "gramsPerServing": 30},
    {"name": "Protein Cookie", "cal": 424, "pro": 25.0, "carb": 45.0, "fat": 16.0, "category": "Snacks", "gramsPerPiece": 60, "gramsPerServing": 60},
    {"name": "Quest Protein Bar", "cal": 332, "pro": 35.0, "carb": 18.0, "fat": 13.3, "category": "Snacks", "gramsPerPiece": 60, "gramsPerServing": 60},
    {"name": "RiteBite Max Protein Bar", "cal": 375, "pro": 26.7, "carb": 40.0, "fat": 12.0, "category": "Snacks", "gramsPerPiece": 75, "gramsPerServing": 75},
    {"name": "Yoga Bar Protein Bar", "cal": 382, "pro": 40.0, "carb": 24.0, "fat": 14.0, "category": "Snacks", "gramsPerPiece": 50, "gramsPerServing": 50},
    {"name": "Dates & Nuts Bar", "cal": 400, "pro": 7.5, "carb": 56.5, "fat": 16.0, "category": "Snacks", "gramsPerPiece": 40, "gramsPerServing": 40},
    {"name": "Peanut Protein Bar", "cal": 420, "pro": 30.0, "carb": 30.0, "fat": 20.0, "category": "Snacks", "gramsPerPiece": 50, "gramsPerServing": 50},
    
    # ── Category: FastFood (10 foods) ──
    {"name": "Chicken Momos", "cal": 172, "pro": 12.0, "carb": 22.0, "fat": 4.0, "category": "FastFood", "gramsPerPiece": 20, "gramsPerServing": 100},
    {"name": "Veg Momos", "cal": 146, "pro": 4.0, "carb": 28.0, "fat": 2.0, "category": "FastFood", "gramsPerPiece": 20, "gramsPerServing": 100},
    {"name": "Steamed Momos", "cal": 159, "pro": 8.0, "carb": 25.0, "fat": 3.0, "category": "FastFood", "gramsPerPiece": 20, "gramsPerServing": 100},
    {"name": "Fried Momos", "cal": 248, "pro": 7.0, "carb": 28.0, "fat": 12.0, "category": "FastFood", "gramsPerPiece": 22, "gramsPerServing": 110},
    {"name": "Paneer Momos", "cal": 193, "pro": 8.5, "carb": 24.0, "fat": 7.0, "category": "FastFood", "gramsPerPiece": 20, "gramsPerServing": 100},
    {"name": "Chicken Popcorn", "cal": 283, "pro": 18.0, "carb": 19.0, "fat": 15.0, "category": "FastFood", "gramsPerPiece": 10, "gramsPerServing": 100},
    {"name": "Subway Chicken Sandwich", "cal": 157, "pro": 11.5, "carb": 21.0, "fat": 3.0, "category": "FastFood", "gramsPerPiece": 230, "gramsPerServing": 230},
    {"name": "Subway Paneer Sandwich", "cal": 185, "pro": 8.5, "carb": 21.0, "fat": 7.5, "category": "FastFood", "gramsPerPiece": 230, "gramsPerServing": 230},
    {"name": "Burrito Bowl", "cal": 130, "pro": 7.5, "carb": 15.0, "fat": 4.5, "category": "FastFood", "gramsPerPiece": 400, "gramsPerServing": 400},
    {"name": "Chicken Rice Bowl", "cal": 134, "pro": 8.5, "carb": 16.0, "fat": 4.0, "category": "FastFood", "gramsPerPiece": 350, "gramsPerServing": 350}
]

print(f"Total candidate foods defined: {len(new_foods)}")

audit_passed = True
for f in new_foods:
    # 4-4-9 check
    calculated_cal = f["pro"] * 4 + f["carb"] * 4 + f["fat"] * 9
    diff = abs(calculated_cal - f["cal"])
    if diff > 10.0:
        print(f"FAIL: {f['name']} calorie discrepancy! Calc={calculated_cal}, Label={f['cal']}, Diff={diff}")
        audit_passed = False

if audit_passed:
    print("SUCCESS: All 50 foods pass the 4-4-9 calorie check within 10 kcal.")
else:
    print("FAIL: Calorie discrepancy detected!")
