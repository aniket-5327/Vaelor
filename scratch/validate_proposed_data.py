import json

# Proposed food list with macro configurations
proposed_data = [
    # --- Restaurant & Delivery (12 foods) ---
    {
        "name": "Chicken Fried Rice",
        "cal": 169,
        "pro": 7,
        "carb": 24,
        "fat": 5,
        "category": "Indian",  # or Restaurant/Delivery? Let's check how existing files classify it.
        "gramsPerServing": 350
    },
    {
        "name": "Veg Fried Rice",
        "cal": 152,
        "pro": 3,
        "carb": 26,
        "fat": 4,
        "category": "Indian",
        "gramsPerServing": 350
    },
    {
        "name": "Veg Hakka Noodles",
        "cal": 162,
        "pro": 3.5,
        "carb": 28,
        "fat": 4,
        "category": "Indian",
        "gramsPerServing": 300
    },
    {
        "name": "Chicken Hakka Noodles",
        "cal": 181,
        "pro": 8,
        "carb": 26,
        "fat": 5,
        "category": "Indian",
        "gramsPerServing": 300
    },
    {
        "name": "Chili Chicken",
        "cal": 190,
        "pro": 15,
        "carb": 10,
        "fat": 10,
        "category": "Indian",
        "gramsPerPiece": 30,
        "gramsPerServing": 250
    },
    {
        "name": "Chili Paneer",
        "cal": 232,
        "pro": 10,
        "carb": 12,
        "fat": 16,
        "category": "Indian",
        "gramsPerPiece": 25,
        "gramsPerServing": 250
    },
    {
        "name": "Veg Manchurian",
        "cal": 152,
        "pro": 2,
        "carb": 18,
        "fat": 8,
        "category": "Indian",
        "gramsPerPiece": 30,
        "gramsPerServing": 250
    },
    {
        "name": "Chicken Manchurian",
        "cal": 176,
        "pro": 12,
        "carb": 14,
        "fat": 8,
        "category": "Indian",
        "gramsPerPiece": 30,
        "gramsPerServing": 250
    },
    {
        "name": "Chicken Tikka Kebab",
        "cal": 172,
        "pro": 22,
        "carb": 3,
        "fat": 8,
        "category": "Indian",
        "gramsPerPiece": 30,
        "gramsPerServing": 150
    },
    {
        "name": "Paneer Tikka Kebab",
        "cal": 202,
        "pro": 13,
        "carb": 6,
        "fat": 14,
        "category": "Indian",
        "gramsPerPiece": 40,
        "gramsPerServing": 150
    },
    {
        "name": "Hara Bhara Kebab",
        "cal": 190,
        "pro": 5,
        "carb": 20,
        "fat": 10,
        "category": "Indian",
        "gramsPerPiece": 30,
        "gramsPerServing": 120
    },
    {
        "name": "Chicken Fried Momos",
        "cal": 257,
        "pro": 11,
        "carb": 24,
        "fat": 13,
        "category": "FastFood",
        "gramsPerPiece": 20,
        "gramsPerServing": 120
    },
    # --- South Indian (9 foods) ---
    {
        "name": "Lemon Rice",
        "cal": 165,
        "pro": 3,
        "carb": 27,
        "fat": 5,
        "category": "Indian",
        "gramsPerServing": 200
    },
    {
        "name": "Rava Dosa",
        "cal": 218,
        "pro": 5,
        "carb": 36,
        "fat": 6,
        "category": "Indian",
        "gramsPerPiece": 100,
        "gramsPerServing": 100
    },
    {
        "name": "Rava Idli",
        "cal": 160,
        "pro": 4,
        "carb": 27,
        "fat": 4,
        "category": "Indian",
        "gramsPerPiece": 50,
        "gramsPerServing": 100
    },
    {
        "name": "Pesarattu",
        "cal": 180,
        "pro": 9,
        "carb": 27,
        "fat": 4,
        "category": "Indian",
        "gramsPerPiece": 100,
        "gramsPerServing": 100
    },
    {
        "name": "Appam",
        "cal": 129,
        "pro": 2,
        "carb": 28,
        "fat": 1,
        "category": "Indian",
        "gramsPerPiece": 50,
        "gramsPerServing": 100
    },
    {
        "name": "Avial",
        "cal": 107,
        "pro": 2,
        "carb": 9,
        "fat": 7,
        "category": "Indian",
        "gramsPerServing": 150
    },
    {
        "name": "Tomato Rice",
        "cal": 138,
        "pro": 2,
        "carb": 28,
        "fat": 2,
        "category": "Indian",
        "gramsPerServing": 200
    },
    {
        "name": "Coconut Rice",
        "cal": 188,
        "pro": 3,
        "carb": 26,
        "fat": 8,
        "category": "Indian",
        "gramsPerServing": 200
    },
    {
        "name": "Vegetable Kurma",
        "cal": 98,
        "pro": 2,
        "carb": 9,
        "fat": 6,
        "category": "Indian",
        "gramsPerServing": 200
    },
    # --- Bengali (8 foods) ---
    {
        "name": "Machher Jhol",
        "cal": 88,
        "pro": 10,
        "carb": 3,
        "fat": 4,
        "category": "Indian",
        "gramsPerServing": 250
    },
    {
        "name": "Shorshe Ilish",
        "cal": 208,
        "pro": 14,
        "carb": 2,
        "fat": 16,
        "category": "Indian",
        "gramsPerPiece": 100,
        "gramsPerServing": 200
    },
    {
        "name": "Chingri Malai Curry",
        "cal": 163,
        "pro": 12,
        "carb": 4,
        "fat": 11,
        "category": "Indian",
        "gramsPerServing": 200
    },
    {
        "name": "Chholar Dal",
        "cal": 144,
        "pro": 7,
        "carb": 20,
        "fat": 4,
        "category": "Indian",
        "gramsPerServing": 200
    },
    {
        "name": "Mishti Doi",
        "cal": 140,
        "pro": 4,
        "carb": 22,
        "fat": 4,
        "category": "Dairy",
        "gramsPerServing": 100
    },
    {
        "name": "Sandesh",
        "cal": 276,
        "pro": 9,
        "carb": 42,
        "fat": 8,
        "category": "Indian",
        "gramsPerPiece": 40,
        "gramsPerServing": 40
    },
    {
        "name": "Muri Ghonto",
        "cal": 137,
        "pro": 11,
        "carb": 12,
        "fat": 5,
        "category": "Indian",
        "gramsPerServing": 150
    },
    {
        "name": "Doi Maach",
        "cal": 118,
        "pro": 13,
        "carb": 3,
        "fat": 6,
        "category": "Indian",
        "gramsPerServing": 200
    }
]

print("Starting validation...")
all_valid = True

for food in proposed_data:
    name = food["name"]
    cal = food["cal"]
    pro = food["pro"]
    carb = food["carb"]
    fat = food["fat"]
    
    # Atwater verification
    calc_cal = pro * 4 + carb * 4 + fat * 9
    diff = abs(cal - calc_cal)
    
    if diff > 1e-5:
        print(f"FAILED: '{name}' has Atwater discrepancy. Declared: {cal}, Calculated: {calc_cal}")
        all_valid = False
    else:
        print(f"OK: '{name}' matches perfectly ({pro}*4 + {carb}*4 + {fat}*9 = {calc_cal})")

if all_valid:
    print("\nAll foods validated successfully!")
else:
    print("\nSome errors were found.")
