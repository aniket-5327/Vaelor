import math

# Emulate calculatePhysiqueCore from bioCalculators.ts
def calculate_physique_core(
  weight, # in kg
  height, # in cm
  age,
  gender, # 'male' | 'female' | 'other'
  activity_level,
  body_fat,
  goal,
  training_experience = "1–2 Years",
  desired_physique_style = "Lean aesthetic",
  target_weight = None,
  target_timeline = "12 Weeks"
):
  effective_weight = target_weight if target_weight is not None else weight
  height_m = height / 100
  bmi = weight / (height_m * height_m)
  
  current_lbm = weight * (1 - body_fat / 100)
  lbm = effective_weight * (1 - body_fat / 100)
  ffmi = current_lbm / (height_m * height_m)
  adjusted_ffmi = ffmi + 6.1 * (1.8 - height_m)

  # BMR
  if body_fat and body_fat > 0:
    bmr = 370 + (21.6 * lbm)
  else:
    if gender == 'male' or gender == 'other':
      base_bmr = (10 * effective_weight) + (6.25 * height) - (5 * age) + 5
    else:
      base_bmr = (10 * effective_weight) + (6.25 * height) - (5 * age) - 161
    bmr = base_bmr

  # TDEE
  activity_multipliers = {
    "Sedentary": 1.2,
    "Lightly Active": 1.35,
    "Moderately Active": 1.45,
    "Very Active": 1.65,
    "Extra Active": 1.8
  }
  activity_multiplier = activity_multipliers.get(activity_level, 1.35)
  tdee = round(bmr * activity_multiplier)

  # Strategy adjustments
  recommended_strategy = 'Recomp'
  target_calories = tdee

  max_surplus_factor = 0.08
  max_surplus_cals = 300

  if training_experience == "0–1 Years":
    max_surplus_factor = 0.12
    max_surplus_cals = 450
  elif training_experience == "1–2 Years":
    max_surplus_factor = 0.08
    max_surplus_cals = 300
  elif training_experience == "2–4 Years":
    max_surplus_factor = 0.05
    max_surplus_cals = 200
  elif training_experience == "4+ Years":
    max_surplus_factor = 0.03
    max_surplus_cals = 100

  deficit_factor = 0.85
  if training_experience == "0–1 Years": deficit_factor = 0.80
  elif training_experience == "1–2 Years": deficit_factor = 0.85
  elif training_experience == "2–4 Years": deficit_factor = 0.88
  elif training_experience == "4+ Years": deficit_factor = 0.90

  avg_bf = 22 if gender == 'female' else 15
  body_fat_deficit_bonus = max(0, (body_fat - avg_bf) * 0.002)
  deficit_factor = max(0.75, deficit_factor - body_fat_deficit_bonus)

  # Timeline modifier
  timeline_normalized = target_timeline.lower().strip()
  timeline_multiplier = 1.0
  
  if "8 week" in timeline_normalized or "2 month" in timeline_normalized:
    timeline_multiplier = 1.25
  elif "12 week" in timeline_normalized or "3 month" in timeline_normalized:
    timeline_multiplier = 1.0
  elif "16 week" in timeline_normalized or "4 month" in timeline_normalized:
    timeline_multiplier = 0.85
  elif "24 week" in timeline_normalized or "6 month" in timeline_normalized:
    timeline_multiplier = 0.70
  elif "1 year" in timeline_normalized or "12 month" in timeline_normalized:
    timeline_multiplier = 0.50

  if goal == "Fat Loss":
    recommended_strategy = "Cut"
    base_deficit = 1 - deficit_factor
    final_deficit = max(0.10, base_deficit * timeline_multiplier)
    target_calories = tdee * (1 - final_deficit)
  elif goal == "Muscle Gain":
    recommended_strategy = "Lean Bulk"
    is_advanced = training_experience in ["2–4 Years", "4+ Years"]
    min_surplus = 100 if is_advanced else 150
    surplus = max(min_surplus, min(tdee * max_surplus_factor, max_surplus_cals) * timeline_multiplier)
    target_calories = tdee + surplus
  elif goal == "Recomp":
    recommended_strategy = "Recomp"
    target_calories = tdee - round(150 * (timeline_multiplier - 1.0))
  elif goal == "Athletic Performance":
    recommended_strategy = "Maintain"
    target_calories = tdee + round(100 * (timeline_multiplier - 1.0))
  else:
    # Aesthetic Physique
    current_bf_limit = 22 if gender == "female" else 15
    if desired_physique_style == "Shredded":
      current_bf_limit = 18 if gender == "female" else 10
    elif desired_physique_style == "Lean aesthetic":
      current_bf_limit = 21 if gender == "female" else 13
    elif desired_physique_style == "Athletic":
      current_bf_limit = 23 if gender == "female" else 15
    elif desired_physique_style == "Muscular":
      current_bf_limit = 24 if gender == "female" else 16
    elif desired_physique_style == "Balanced":
      current_bf_limit = 26 if gender == "female" else 18

    if body_fat > current_bf_limit:
      recommended_strategy = "Cut"
      base_deficit = 1 - deficit_factor
      final_deficit = max(0.10, base_deficit * timeline_multiplier)
      target_calories = tdee * (1 - final_deficit)
    else:
      recommended_strategy = "Lean Bulk"
      is_advanced = training_experience in ["2–4 Years", "4+ Years"]
      min_surplus = 100 if is_advanced else 150
      surplus = max(min_surplus, min(tdee * max_surplus_factor, max_surplus_cals) * timeline_multiplier)
      target_calories = tdee + surplus

  if target_calories < 1200: target_calories = 1200
  if target_calories > 4500: target_calories = 4500
  
  target_calories = round(target_calories)

  # Macros
  protein_per_kg_lbm = 2.0 
  if training_experience == "0–1 Years": protein_per_kg_lbm = 1.8
  elif training_experience == "1–2 Years": protein_per_kg_lbm = 2.0
  elif training_experience == "2–4 Years": protein_per_kg_lbm = 2.1
  elif training_experience == "4+ Years": protein_per_kg_lbm = 2.2

  if recommended_strategy == "Cut": protein_per_kg_lbm += 0.2
  elif recommended_strategy == "Lean Bulk": protein_per_kg_lbm -= 0.1

  if gender == "female":
    protein_per_kg_lbm -= 0.1

  protein_timeline_bonus = 0.4 * (timeline_multiplier - 1.0)
  protein_per_kg_lbm += protein_timeline_bonus

  protein_grams = round(lbm * protein_per_kg_lbm)
  min_protein = 90 if gender == "female" else 110
  max_protein = round(effective_weight * 3.0)
  if protein_grams < min_protein: proteinGrams = min_protein
  if protein_grams > max_protein: proteinGrams = max_protein
  
  p_calories = protein_grams * 4

  # Fat
  fat_per_kg = 0.8
  if recommended_strategy == "Cut": fat_per_kg = 0.7
  elif recommended_strategy in ["Lean Bulk", "Recomp"]: fat_per_kg = 0.9

  fat_timeline_bonus = 0.15 * (timeline_multiplier - 1.0)
  if recommended_strategy == "Cut":
    fat_per_kg -= fat_timeline_bonus
  else:
    fat_per_kg += fat_timeline_bonus

  lipid_grams = round(effective_weight * fat_per_kg)
  min_fat = max(35, round(effective_weight * 0.5))
  max_fat = round(effective_weight * 1.2)
  if lipid_grams < min_fat: lipid_grams = min_fat
  if lipid_grams > max_fat: lipid_grams = max_fat
  
  lipid_calories = lipid_grams * 9

  # Carbohydrates
  carbohydrate_calories = target_calories - p_calories - lipid_calories
  if carbohydrate_calories < 0: carbohydrate_calories = 0
  
  carbohydrate_grams = round(carbohydrate_calories / 4)

  # Carb rules
  carb_min_rate = 2.0
  carb_max_rate = 4.0
  activity_carb_bounds = {
    "Sedentary": (2.0, 3.0),
    "Lightly Active": (2.5, 4.0),
    "Moderately Active": (3.0, 5.0),
    "Very Active": (4.5, 6.5),
    "Extra Active": (6.0, 8.5)
  }
  c_bounds = activity_carb_bounds.get(activity_level, (3.0, 5.0))
  carb_min_rate, carb_max_rate = c_bounds

  min_carbs = round(effective_weight * carb_min_rate)
  max_carbs = round(effective_weight * carb_max_rate)

  # Balance reallocations
  if carbohydrate_grams > max_carbs:
    carbohydrate_grams = max_carbs
    excess_calories = target_calories - (protein_grams * 4) - (lipid_grams * 9) - (carbohydrate_grams * 4)
    if excess_calories > 0:
      max_fat_grams = round(effective_weight * 1.2)
      max_protein_grams = round(lbm * 2.6)
      
      fat_capacity = max(0, max_fat_grams - lipid_grams)
      protein_capacity = max(0, max_protein_grams - protein_grams)
      
      fat_to_add = min(fat_capacity, round((excess_calories * 0.70) / 9))
      lipid_grams += fat_to_add
      lipid_calories = lipid_grams * 9
      excess_calories -= (fat_to_add * 9)
      
      protein_to_add = min(protein_capacity, round(excess_calories / 4))
      protein_grams += protein_to_add
      p_calories = protein_grams * 4
      excess_calories -= (protein_to_add * 4)
      
      if excess_calories > 0:
        carbohydrate_grams += round(excess_calories / 4)
  elif carbohydrate_grams < min_carbs:
    carbohydrate_grams = min_carbs
    deficit_calories = (carbohydrate_grams * 4) + (protein_grams * 4) + (lipid_grams * 9) - target_calories
    if deficit_calories > 0:
      min_fat_grams = max(35, round(effective_weight * 0.4))
      min_protein_grams = max(100, round(lbm * 1.4))
      
      fat_deficit_cap = max(0, lipid_grams - min_fat_grams)
      protein_deficit_cap = max(0, protein_grams - min_protein_grams)
      
      fat_to_subtract = min(fat_deficit_cap, round((deficit_calories * 0.50) / 9))
      lipid_grams -= fat_to_subtract
      lipid_calories = lipid_grams * 9
      deficit_calories -= (fat_to_subtract * 9)
      
      protein_to_subtract = min(protein_deficit_cap, round(deficit_calories / 4))
      protein_grams -= protein_to_subtract
      p_calories = protein_grams * 4
      deficit_calories -= (protein_to_subtract * 4)
      
      if deficit_calories > 0:
        carbohydrate_grams = max(0, carbohydrate_grams - round(deficit_calories / 4))

  final_target_calories = (protein_grams * 4) + (lipid_grams * 9) + (carbohydrate_grams * 4)
  
  # Check for NaNs
  for val in [bmi, ffmi, adjusted_ffmi, tdee, final_target_calories, protein_grams, lipid_grams, carbohydrate_grams]:
    if math.isnan(val) or val <= 0:
      raise ValueError(f"Invalid physiological metric calculated: {val}")

  return True

# Test permutations
goals = ["Fat Loss", "Muscle Gain", "Recomp", "Athletic Performance"]
genders = ["male", "female", "other"]
activities = ["Sedentary", "Lightly Active", "Moderately Active", "Very Active", "Extra Active"]
experiences = ["0–1 Years", "1–2 Years", "2–4 Years", "4+ Years"]
timelines = ["8 Weeks", "12 Weeks", "16 Weeks", "24 Weeks", "1 Year"]

print("=== RUNNING MONTE CARLO PHYSIOLOGICAL CALCULATION CHECKS ===")
checked = 0
try:
  for g in goals:
    for gen in genders:
      for act in activities:
        for exp in experiences:
          for tl in timelines:
            # Test a normal profile
            calculate_physique_core(
              weight=80,
              height=180,
              age=30,
              gender=gen,
              activity_level=act,
              body_fat=18,
              goal=g,
              training_experience=exp,
              target_timeline=tl
            )
            # Test a light female profile
            calculate_physique_core(
              weight=50,
              height=160,
              age=25,
              gender=gen,
              activity_level=act,
              body_fat=28,
              goal=g,
              training_experience=exp,
              target_timeline=tl
            )
            # Test a heavy male profile
            calculate_physique_core(
              weight=120,
              height=190,
              age=40,
              gender=gen,
              activity_level=act,
              body_fat=12,
              goal=g,
              training_experience=exp,
              target_timeline=tl
            )
            checked += 3
except Exception as e:
  print("FAILED:", e)
  sys.exit(1)

print(f"SUCCESS: Successfully validated {checked} physiological profile permutations. Zero NaNs or invalid calculations.")
