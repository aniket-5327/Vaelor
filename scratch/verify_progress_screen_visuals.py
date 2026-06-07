import re
import os

file_path = r"C:\Users\anike\OneDrive\Documents\GitHub\Vaelor\src\components\ProgressScreen.tsx"

if not os.path.exists(file_path):
    print("Error: ProgressScreen.tsx not found.")
    exit(1)

with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Capsule headers check
cal_capsule_match = "7-DAY CALORIE ADHERENCE" in content
macro_capsule_match = "MACRO COMPLIANCE" in content
print("Capsule header check (Calorie):", "PASS" if cal_capsule_match else "FAIL")
print("Capsule header check (Macro):", "PASS" if macro_capsule_match else "FAIL")

# 2. Status color check
status_color_match = "projectedWeightChange.includes('Insufficient data') ? 'text-red-400 font-semibold' : 'text-white'" in content
print("Insufficient data status in red:", "PASS" if status_color_match else "FAIL")

# 3. Macro overconsumption color checks
pro_over_match = "consumedPro > targetPro + 10 ? 'bg-red-500' : consumedPro > targetPro ? 'bg-orange-400' : 'bg-white'" in content
carb_over_match = "consumedCarbs > targetCarbs + 10 ? 'bg-red-500' : consumedCarbs > targetCarbs ? 'bg-orange-400' : 'bg-sky-400'" in content
fat_over_match = "consumedFats > targetFats + 10 ? 'bg-red-500' : consumedFats > targetFats ? 'bg-orange-400' : 'bg-indigo-400'" in content
print("Macro overconsumption logic (Protein):", "PASS" if pro_over_match else "FAIL")
print("Macro overconsumption logic (Carbs):", "PASS" if carb_over_match else "FAIL")
print("Macro overconsumption logic (Fats):", "PASS" if fat_over_match else "FAIL")

# 4. Daily Insight removal check
insight_removed = "Daily Insight" not in content and "SECTION 5: Daily Performance Summary" not in content
print("Daily Insight section removed:", "PASS" if insight_removed else "FAIL")

# 5. Expandable cards gradients and premium bg check
food_gradient_match = "from-blue-500/[0.15] to-sky-400/[0.08]" in content
sleep_gradient_match = "from-purple-500/[0.15] to-purple-400/[0.08]" in content
weight_gradient_match = "from-emerald-500/[0.15] to-teal-400/[0.08]" in content
agg_gradient_match = "from-zinc-500/[0.18] to-zinc-400/[0.08]" in content
premium_bg_count = content.count("bg-[#0F0F12]")
print("Food Log card gradient:", "PASS" if food_gradient_match else "FAIL")
print("Sleep Log card gradient:", "PASS" if sleep_gradient_match else "FAIL")
print("Weight Trend card gradient:", "PASS" if weight_gradient_match else "FAIL")
print("Aggregation card gradient:", "PASS" if agg_gradient_match else "FAIL")
print("Premium background bg-[#0F0F12] (expected >=4):", "PASS" if premium_bg_count >= 4 else "FAIL")

# 6. Recorded Meals redesign check
meals_redesign_match = "parseFoodLogName" in content and "Trash2" in content and "P:" not in content
print("Recorded Meals redesign:", "PASS" if meals_redesign_match else "FAIL")

# Final verification result
all_pass = all([
    cal_capsule_match, macro_capsule_match, status_color_match,
    pro_over_match, carb_over_match, fat_over_match, insight_removed,
    food_gradient_match, sleep_gradient_match, weight_gradient_match, agg_gradient_match,
    premium_bg_count >= 4, meals_redesign_match
])

if all_pass:
    print("\nALL TASKS VERIFIED SUCCESSFULLY.")
else:
    print("\nSOME VERIFICATIONS FAILED.")
