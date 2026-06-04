import re

file_path = r"c:\Users\anike\OneDrive\Documents\GitHub\Vaelor\src\components\ProgressScreen.tsx"

new_foods = [
    # --- Restaurant & Delivery (12) ---
    { "name": "Chicken Fried Rice", "cal": 169, "pro": 7.0, "carb": 24.0, "fat": 5.0, "category": "Indian", "gramsPerServing": 350 },
    { "name": "Veg Fried Rice", "cal": 152, "pro": 3.0, "carb": 26.0, "fat": 4.0, "category": "Indian", "gramsPerServing": 350 },
    { "name": "Veg Hakka Noodles", "cal": 162, "pro": 3.5, "carb": 28.0, "fat": 4.0, "category": "Indian", "gramsPerServing": 300 },
    { "name": "Chicken Hakka Noodles", "cal": 181, "pro": 8.0, "carb": 26.0, "fat": 5.0, "category": "Indian", "gramsPerServing": 300 },
    { "name": "Chili Chicken", "cal": 190, "pro": 15.0, "carb": 10.0, "fat": 10.0, "category": "Indian", "gramsPerPiece": 30, "gramsPerServing": 250 },
    { "name": "Chili Paneer", "cal": 232, "pro": 10.0, "carb": 12.0, "fat": 16.0, "category": "Indian", "gramsPerPiece": 25, "gramsPerServing": 250 },
    { "name": "Veg Manchurian", "cal": 152, "pro": 2.0, "carb": 18.0, "fat": 8.0, "category": "Indian", "gramsPerPiece": 30, "gramsPerServing": 250 },
    { "name": "Chicken Manchurian", "cal": 176, "pro": 12.0, "carb": 14.0, "fat": 8.0, "category": "Indian", "gramsPerPiece": 30, "gramsPerServing": 250 },
    { "name": "Chicken Tikka Kebab", "cal": 172, "pro": 22.0, "carb": 3.0, "fat": 8.0, "category": "Indian", "gramsPerPiece": 30, "gramsPerServing": 150 },
    { "name": "Paneer Tikka Kebab", "cal": 202, "pro": 13.0, "carb": 6.0, "fat": 14.0, "category": "Indian", "gramsPerPiece": 40, "gramsPerServing": 150 },
    { "name": "Hara Bhara Kebab", "cal": 190, "pro": 5.0, "carb": 20.0, "fat": 10.0, "category": "Indian", "gramsPerPiece": 30, "gramsPerServing": 120 },
    { "name": "Chicken Fried Momos", "cal": 257, "pro": 11.0, "carb": 24.0, "fat": 13.0, "category": "FastFood", "gramsPerPiece": 20, "gramsPerServing": 120 },
    
    # --- South Indian (9) ---
    { "name": "Lemon Rice", "cal": 165, "pro": 3.0, "carb": 27.0, "fat": 5.0, "category": "Indian", "gramsPerServing": 200 },
    { "name": "Rava Dosa", "cal": 218, "pro": 5.0, "carb": 36.0, "fat": 6.0, "category": "Indian", "gramsPerPiece": 100, "gramsPerServing": 100 },
    { "name": "Rava Idli", "cal": 160, "pro": 4.0, "carb": 27.0, "fat": 4.0, "category": "Indian", "gramsPerPiece": 50, "gramsPerServing": 100 },
    { "name": "Pesarattu", "cal": 180, "pro": 9.0, "carb": 27.0, "fat": 4.0, "category": "Indian", "gramsPerPiece": 100, "gramsPerServing": 100 },
    { "name": "Appam", "cal": 129, "pro": 2.0, "carb": 28.0, "fat": 1.0, "category": "Indian", "gramsPerPiece": 50, "gramsPerServing": 100 },
    { "name": "Avial", "cal": 107, "pro": 2.0, "carb": 9.0, "fat": 7.0, "category": "Indian", "gramsPerServing": 150 },
    { "name": "Tomato Rice", "cal": 138, "pro": 2.0, "carb": 28.0, "fat": 2.0, "category": "Indian", "gramsPerServing": 200 },
    { "name": "Coconut Rice", "cal": 188, "pro": 3.0, "carb": 26.0, "fat": 8.0, "category": "Indian", "gramsPerServing": 200 },
    { "name": "Vegetable Kurma", "cal": 98, "pro": 2.0, "carb": 9.0, "fat": 6.0, "category": "Indian", "gramsPerServing": 200 },
    
    # --- Bengali (8) ---
    { "name": "Machher Jhol", "cal": 88, "pro": 10.0, "carb": 3.0, "fat": 4.0, "category": "Indian", "gramsPerServing": 250 },
    { "name": "Shorshe Ilish", "cal": 208, "pro": 14.0, "carb": 2.0, "fat": 16.0, "category": "Indian", "gramsPerPiece": 100, "gramsPerServing": 200 },
    { "name": "Chingri Malai Curry", "cal": 163, "pro": 12.0, "carb": 4.0, "fat": 11.0, "category": "Indian", "gramsPerServing": 200 },
    { "name": "Chholar Dal", "cal": 144, "pro": 7.0, "carb": 20.0, "fat": 4.0, "category": "Indian", "gramsPerServing": 200 },
    { "name": "Mishti Doi", "cal": 140, "pro": 4.0, "carb": 22.0, "fat": 4.0, "category": "Dairy", "gramsPerServing": 100 },
    { "name": "Sandesh", "cal": 276, "pro": 9.0, "carb": 42.0, "fat": 8.0, "category": "Indian", "gramsPerPiece": 40, "gramsPerServing": 40 },
    { "name": "Muri Ghonto", "cal": 137, "pro": 11.0, "carb": 12.0, "fat": 5.0, "category": "Indian", "gramsPerServing": 150 },
    { "name": "Doi Maach", "cal": 118, "pro": 13.0, "carb": 3.0, "fat": 6.0, "category": "Indian", "gramsPerServing": 200 }
]

with open(file_path, "r", encoding="utf-8") as f:
    content = f.read()

# Let's find the NI_DATABASE array and replace the closing bracket with the new foods and then closing bracket
# Let's do a robust replacement of the end of the array.
# In ProgressScreen.tsx:
#   { name: "Double Egg White Omelette (cooked)", cal: 78, pro: 8.5, carb: 2.0, fat: 4.0, category: "Protein", gramsPerServing: 100 },
# ];
# We can search for this exact suffix.
suffix = '  { name: "Double Egg White Omelette (cooked)", cal: 78, pro: 8.5, carb: 2.0, fat: 4.0, category: "Protein", gramsPerServing: 100 },\n];'

if suffix not in content:
    # Let's try search without trailing newline differences
    suffix = '  { name: "Double Egg White Omelette (cooked)", cal: 78, pro: 8.5, carb: 2.0, fat: 4.0, category: "Protein", gramsPerServing: 100 },\r\n];'

if suffix not in content:
    print("Could not find database tail precisely in file.")
    exit(1)

# Format new entries
formatted_entries = []
for f in new_foods:
    gpp = f.get("gramsPerPiece")
    gps = f.get("gramsPerServing")
    gpp_part = f", gramsPerPiece: {gpp}" if gpp is not None else ""
    gps_part = f", gramsPerServing: {gps}" if gps is not None else ""
    
    line = f'  {{ name: "{f["name"]}", cal: {f["cal"]}, pro: {f["pro"]}, carb: {f["carb"]}, fat: {f["fat"]}, category: "{f["category"]}"{gpp_part}{gps_part} }},'
    formatted_entries.append(line)

replacement = '  { name: "Double Egg White Omelette (cooked)", cal: 78, pro: 8.5, carb: 2.0, fat: 4.0, category: "Protein", gramsPerServing: 100 },\n'
replacement += "\n".join(formatted_entries) + "\n];"

new_content = content.replace(suffix, replacement)

# Verify the number of matches replaced is 1
if content.count(suffix) != 1:
    print(f"Error: expected exactly 1 occurrence of suffix, but found {content.count(suffix)}")
    exit(1)

with open(file_path, "w", encoding="utf-8") as f:
    f.write(new_content)

print("Successfully appended 29 foods to ProgressScreen.tsx.")
