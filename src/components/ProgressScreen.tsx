import React, { useState, useEffect, useRef as useReactRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Plus, Check, Activity, Flame, Apple, X, ChevronDown, Moon, Scale, Trash2, Search, Zap, Scan } from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { OnboardingAnswers, FoodLog, SleepLog, WeightLog, NIFood } from "../types";
import { loadTemplates, saveTemplate, deleteTemplate, MealTemplate, createTemplateId, SCHEMA_VERSION } from "../utils/templates";
import { TemplateBuilderOverlay } from "./TemplateBuilder";

import { getAdherenceDate, getAdherenceDateStr, isSameAdherenceDay } from "../utils/timeTracker";
import { formatScore, formatWeight } from "../utils/formatters";
import { NumericInput } from "./NumericInput";

interface OFFProduct {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  servingSizeGrams: number;
  servingSizeDisplay: string;
  nutritionUnavailable?: boolean;
}

const getCachedProduct = (barcode: string): OFFProduct | null => {
  try {
    const cached = localStorage.getItem(`vaelor_barcode_${barcode}`);
    if (cached) return JSON.parse(cached);
  } catch (e) {
    console.error("Error reading barcode cache", e);
  }
  return null;
};

const setCachedProduct = (barcode: string, product: OFFProduct) => {
  try {
    localStorage.setItem(`vaelor_barcode_${barcode}`, JSON.stringify(product));
  } catch (e) {
    console.error("Error writing barcode cache", e);
  }
};

const parseOFFProduct = (data: any): OFFProduct | null => {
  if (!data || data.status !== 1 || !data.product) return null;
  const p = data.product;
  
  let name = p.product_name_en || p.product_name || p.generic_name || "Unknown Product";
  const brand = p.brands;
  if (brand && !name.toLowerCase().includes(brand.toLowerCase())) {
    name = `${brand} - ${name}`;
  }

  const nut = p.nutriments || {};
  
  // Log and inspect raw nutriments payload
  console.log("Raw nutriments payload for " + name + ":", JSON.stringify(nut));

  let calories = 0;
  if (nut["energy-kcal_100g"] !== undefined && !isNaN(Number(nut["energy-kcal_100g"]))) {
    calories = Number(nut["energy-kcal_100g"]);
  } else if (nut["energy-kcal"] !== undefined && !isNaN(Number(nut["energy-kcal"]))) {
    calories = Number(nut["energy-kcal"]);
  } else if (nut["energy_100g"] !== undefined && !isNaN(Number(nut["energy_100g"]))) {
    calories = Math.round(Number(nut["energy_100g"]) / 4.184); // Convert kJ to kcal
  } else if (nut["energy"] !== undefined && !isNaN(Number(nut["energy"]))) {
    calories = Math.round(Number(nut["energy"]) / 4.184); // Convert kJ to kcal
  } else if (nut["energy-kj_100g"] !== undefined && !isNaN(Number(nut["energy-kj_100g"]))) {
    calories = Math.round(Number(nut["energy-kj_100g"]) / 4.184);
  } else if (nut["energy-kj"] !== undefined && !isNaN(Number(nut["energy-kj"]))) {
    calories = Math.round(Number(nut["energy-kj"]) / 4.184);
  }

  const protein = Number(nut["proteins_100g"] ?? nut["proteins"] ?? 0) || 0;
  const carbs = Number(nut["carbohydrates_100g"] ?? nut["carbohydrates"] ?? 0) || 0;
  const fat = Number(nut["fat_100g"] ?? nut["fat"] ?? 0) || 0;

  // Detect products with missing nutrition data
  const hasEnergy = nut["energy-kcal_100g"] !== undefined || 
                    nut["energy-kcal"] !== undefined || 
                    nut["energy_100g"] !== undefined || 
                    nut["energy"] !== undefined ||
                    nut["energy-kj_100g"] !== undefined ||
                    nut["energy-kj"] !== undefined;
  const hasMacros = nut["proteins_100g"] !== undefined || 
                    nut["proteins"] !== undefined || 
                    nut["carbohydrates_100g"] !== undefined || 
                    nut["carbohydrates"] !== undefined || 
                    nut["fat_100g"] !== undefined || 
                    nut["fat"] !== undefined;
                    
  const nutritionUnavailable = !hasEnergy && !hasMacros;

  let servingSizeGrams = 100;
  let servingSizeDisplay = "100g";

  if (p.serving_size) {
    servingSizeDisplay = p.serving_size;
    const unitMatch = String(p.serving_size).match(/(\d+(?:\.\d+)?)\s*(g|ml|oz|fl\.?\s?oz)/i);
    if (unitMatch) {
      const val = parseFloat(unitMatch[1]);
      const unit = unitMatch[2].toLowerCase();
      if (unit.includes("oz")) {
        servingSizeGrams = Math.round(val * 28.3495);
      } else {
        servingSizeGrams = val;
      }
    } else if (p.serving_quantity && !isNaN(Number(p.serving_quantity))) {
      servingSizeGrams = Number(p.serving_quantity);
    } else {
      const countMatch = String(p.serving_size).match(/^(\d+(?:\.\d+)?)$/);
      if (countMatch) {
        servingSizeGrams = parseFloat(countMatch[1]);
      }
    }
  } else if (p.serving_quantity && !isNaN(Number(p.serving_quantity))) {
    servingSizeGrams = Number(p.serving_quantity);
    servingSizeDisplay = `${p.serving_quantity}g`;
  }

  return {
    name,
    calories,
    protein,
    carbs,
    fat,
    servingSizeGrams,
    servingSizeDisplay,
    nutritionUnavailable
  };
};

// ─── Nutritional Intelligence Database (per 100g unless noted) ───────────────
// Values: { cal, pro, carb, fat } all per 100g of the raw/cooked food
// NIFood is defined in src/types.ts and imported above.

const NI_DATABASE: NIFood[] = [
  // ─── Proteins (audited) ──────────────────────────────────────────────────────────
  // AUDIT NOTE — Chicken Breast: 165 kcal, 31g pro confirmed (USDA)
  { name: "Chicken Breast (cooked)",     cal: 165, pro: 31,   carb: 0,    fat: 3.6, category: "Protein", gramsPerServing: 170 },
  // AUDIT NOTE — Chicken Thigh: 209 kcal, 26g pro confirmed
  { name: "Chicken Thigh (cooked)",      cal: 209, pro: 26,   carb: 0,    fat: 11,  category: "Protein", gramsPerPiece: 110, gramsPerServing: 140 },
  { name: "Chicken Drumstick (cooked)",  cal: 172, pro: 28,   carb: 0,    fat: 6,   category: "Protein", gramsPerPiece: 90,  gramsPerServing: 90 },
  { name: "Chicken Wings (cooked)",      cal: 290, pro: 27,   carb: 0,    fat: 19,  category: "Protein", gramsPerPiece: 30,  gramsPerServing: 90 },
  { name: "Turkey Breast (cooked)",      cal: 135, pro: 30,   carb: 0,    fat: 1,   category: "Protein", gramsPerServing: 170 },
  { name: "Beef (lean mince, cooked)",   cal: 218, pro: 26,   carb: 0,    fat: 13,  category: "Protein", gramsPerServing: 150 },
  { name: "Beef Steak (sirloin)",        cal: 207, pro: 26,   carb: 0,    fat: 11,  category: "Protein", gramsPerPiece: 200, gramsPerServing: 200 },
  { name: "Salmon (cooked)",             cal: 208, pro: 20,   carb: 0,    fat: 13,  category: "Protein", gramsPerServing: 150 },
  { name: "Tuna (canned in water)",      cal: 116, pro: 26,   carb: 0,    fat: 1,   category: "Protein", gramsPerServing: 85 },
  { name: "Sardines (canned in oil)",    cal: 208, pro: 25,   carb: 0,    fat: 11,  category: "Protein", gramsPerServing: 100 },
  { name: "Cod (cooked)",                cal: 105, pro: 23,   carb: 0,    fat: 1,   category: "Protein", gramsPerServing: 150 },
  { name: "Tilapia (cooked)",            cal: 128, pro: 26,   carb: 0,    fat: 3,   category: "Protein", gramsPerServing: 150 },
  { name: "Shrimp (cooked)",             cal: 99,  pro: 24,   carb: 0,    fat: 0.3, category: "Protein", gramsPerServing: 85 },
  // AUDIT NOTE — Eggs (whole): 155 kcal/100g = ~78 kcal per 50g egg ✓ correct
  { name: "Eggs (whole)",                cal: 155, pro: 13,   carb: 1.1,  fat: 11,  category: "Protein", gramsPerPiece: 50,  gramsPerServing: 50 },
  // AUDIT NOTE — Egg Whites: 52 kcal/100g, 11g pro ✓ correct
  { name: "Egg Whites",                  cal: 52,  pro: 11,   carb: 0.7,  fat: 0.2, category: "Protein", gramsPerPiece: 33,  gramsPerServing: 66 },
  // AUDIT NOTE — Greek Yogurt: 59 kcal, 10g pro per 100g ✓
  { name: "Greek Yogurt (plain)",        cal: 59,  pro: 10,   carb: 3.6,  fat: 0.4, category: "Protein", gramsPerServing: 170 },
  { name: "Cottage Cheese",              cal: 98,  pro: 11,   carb: 3.4,  fat: 4.3, category: "Protein", gramsPerServing: 113 },
  // AUDIT NOTE — Whey: ~370 kcal, ~80g pro per 100g (30g scoop → ~111 kcal, 24g pro) ✓
  { name: "Whey Protein Powder",         cal: 370, pro: 80,   carb: 6,    fat: 3,   category: "Protein", gramsPerServing: 30 },
  { name: "Casein Protein Powder",       cal: 360, pro: 78,   carb: 5,    fat: 2,   category: "Protein", gramsPerServing: 30 },
  { name: "Soy Protein Powder",          cal: 338, pro: 80,   carb: 5,    fat: 1,   category: "Protein", gramsPerServing: 30 },
  { name: "Pea Protein Powder",          cal: 350, pro: 76,   carb: 7,    fat: 2,   category: "Protein", gramsPerServing: 30 },
  { name: "Pork Loin (cooked)",          cal: 185, pro: 29,   carb: 0,    fat: 7,   category: "Protein", gramsPerServing: 150 },
  { name: "Lamb (cooked)",               cal: 258, pro: 25,   carb: 0,    fat: 17,  category: "Protein", gramsPerServing: 150 },
  { name: "Tofu (firm)",                 cal: 76,  pro: 8,    carb: 2,    fat: 4.3, category: "Protein", gramsPerServing: 120 },
  { name: "Tempeh",                      cal: 193, pro: 19,   carb: 8,    fat: 11,  category: "Protein", gramsPerServing: 85 },
  { name: "Edamame (cooked)",            cal: 122, pro: 11,   carb: 9,    fat: 5,   category: "Protein", gramsPerServing: 155 },
  // ─── Dairy (audited) ──────────────────────────────────────────────────────────────
  // AUDIT NOTE — Milk (whole): 61 kcal, 3.2g pro per 100ml ✓
  { name: "Milk (whole)",                cal: 61,  pro: 3.2,  carb: 4.8,  fat: 3.3, category: "Dairy",   gramsPerServing: 240 },
  { name: "Milk (skim/toned)",           cal: 35,  pro: 3.4,  carb: 4.9,  fat: 0.1, category: "Dairy",   gramsPerServing: 240 },
  { name: "Milk (2%)",                   cal: 50,  pro: 3.3,  carb: 4.8,  fat: 2,   category: "Dairy",   gramsPerServing: 240 },
  { name: "Cheddar Cheese",              cal: 403, pro: 25,   carb: 1.3,  fat: 33,  category: "Dairy",   gramsPerPiece: 28,  gramsPerServing: 28 },
  { name: "Mozzarella",                  cal: 280, pro: 28,   carb: 2.2,  fat: 17,  category: "Dairy",   gramsPerServing: 85 },
  { name: "Butter",                      cal: 717, pro: 0.9,  carb: 0.1,  fat: 81,  category: "Dairy",   gramsPerPiece: 14,  gramsPerServing: 14 },
  // AUDIT NOTE — Ghee: 900 kcal/100g (pure fat) ✓
  { name: "Ghee",                        cal: 900, pro: 0,    carb: 0,    fat: 100, category: "Dairy",   gramsPerPiece: 14,  gramsPerServing: 14 },
  // AUDIT NOTE — Paneer: 265 kcal, 18g pro, 20g fat per 100g ✓
  { name: "Paneer (raw)",                cal: 265, pro: 18,   carb: 3.4,  fat: 20,  category: "Dairy",   gramsPerServing: 100 },
  { name: "Paneer (low-fat)",            cal: 195, pro: 20,   carb: 4,    fat: 11,  category: "Dairy",   gramsPerServing: 100 },
  // AUDIT NOTE — Curd/Dahi: 61 kcal, 3.5g pro per 100g ✓
  { name: "Curd / Dahi (plain)",         cal: 61,  pro: 3.5,  carb: 4.7,  fat: 3.3, category: "Dairy",   gramsPerServing: 200 },
  { name: "Lassi (plain, unsweetened)",  cal: 50,  pro: 3.4,  carb: 4,    fat: 2,   category: "Dairy",   gramsPerServing: 300 },
  { name: "Lassi (sweet)",               cal: 75,  pro: 3,    carb: 11,   fat: 2,   category: "Dairy",   gramsPerServing: 300 },
  { name: "Buttermilk (Chaas)",          cal: 40,  pro: 3.3,  carb: 4.8,  fat: 0.9, category: "Dairy",   gramsPerServing: 240 },
  { name: "Amul Protein Lassi",          cal: 71,  pro: 5,    carb: 11,   fat: 1,   category: "Dairy",   gramsPerServing: 200 },
  { name: "Amul Gold Milk",              cal: 67,  pro: 3.5,  carb: 4.9,  fat: 4,   category: "Dairy",   gramsPerServing: 250 },
  { name: "Skimmed Milk Powder",         cal: 362, pro: 36,   carb: 52,   fat: 1,   category: "Dairy",   gramsPerServing: 25 },
  // ─── Indian Staples (audited) ─────────────────────────────────────────────────
  // AUDIT NOTE — Roti (40g piece): ~104 kcal actual → 260 kcal/100g
  { name: "Roti (whole wheat)",          cal: 260, pro: 8,    carb: 52,   fat: 1.5, category: "Indian",  gramsPerPiece: 40,  gramsPerServing: 40 },
  { name: "Chapati (plain)",             cal: 275, pro: 7.5,  carb: 48,   fat: 5,   category: "Indian",  gramsPerPiece: 40,  gramsPerServing: 40 },
  { name: "Phulka",                      cal: 260, pro: 8,    carb: 52,   fat: 1.5, category: "Indian",  gramsPerPiece: 30,  gramsPerServing: 30 },
  { name: "Methi Paratha",               cal: 270, pro: 6,    carb: 33,   fat: 13,  category: "Indian",  gramsPerPiece: 80,  gramsPerServing: 80 },
  { name: "Thepla",                      cal: 230, pro: 5.5,  carb: 31,   fat: 9,   category: "Indian",  gramsPerPiece: 50,  gramsPerServing: 50 },
  // AUDIT NOTE — Paratha (plain): ~248 kcal actual → 310 kcal/100g
  { name: "Paratha (plain)",             cal: 310, pro: 6.5,  carb: 45,   fat: 11.5, category: "Indian",  gramsPerPiece: 80,  gramsPerServing: 80 },
  { name: "Paratha (aloo stuffed)",      cal: 301, pro: 6,    carb: 36,   fat: 14,  category: "Indian",  gramsPerPiece: 100, gramsPerServing: 100 },
  { name: "Naan",                        cal: 290, pro: 8.5,  carb: 50,   fat: 6,   category: "Indian",  gramsPerPiece: 90,  gramsPerServing: 90 },
  { name: "Garlic Naan",                 cal: 330, pro: 8,    carb: 56,   fat: 9,   category: "Indian",  gramsPerPiece: 90,  gramsPerServing: 90 },
  { name: "Puri",                        cal: 335, pro: 7,    carb: 44,   fat: 15,  category: "Indian",  gramsPerPiece: 30,  gramsPerServing: 30 },
  { name: "Bhatura",                     cal: 315, pro: 8,    carb: 48,   fat: 11,  category: "Indian",  gramsPerPiece: 80,  gramsPerServing: 80 },
  // AUDIT NOTE — White Rice cooked: 130 kcal, 2.7g pro ✓
  { name: "White Rice (cooked)",         cal: 130, pro: 2.7,  carb: 28,   fat: 0.3, category: "Carbs",   gramsPerServing: 200 },
  { name: "Brown Rice (cooked)",         cal: 112, pro: 2.3,  carb: 24,   fat: 0.8, category: "Carbs",   gramsPerServing: 200 },
  { name: "Basmati Rice (cooked)",       cal: 121, pro: 3.5,  carb: 25,   fat: 0.4, category: "Indian",  gramsPerServing: 200 },
  { name: "Jeera Rice (cooked)",         cal: 145, pro: 3,    carb: 27,   fat: 3.5, category: "Indian",  gramsPerServing: 200 },
  { name: "Pulao (veg, cooked)",         cal: 155, pro: 3.5,  carb: 27,   fat: 4,   category: "Indian",  gramsPerServing: 200 },
  { name: "Biryani (chicken, cooked)",   cal: 200, pro: 14,   carb: 24,   fat: 5,   category: "Indian",  gramsPerServing: 300 },
  { name: "Biryani (mutton, cooked)",    cal: 215, pro: 13,   carb: 24,   fat: 7,   category: "Indian",  gramsPerServing: 300 },
  { name: "Biryani (veg, cooked)",       cal: 170, pro: 5,    carb: 28,   fat: 5,   category: "Indian",  gramsPerServing: 300 },
  { name: "Khichdi (cooked)",            cal: 130, pro: 5,    carb: 23,   fat: 2.5, category: "Indian",  gramsPerServing: 200 },
  { name: "Pav (bread roll)",            cal: 250, pro: 8,    carb: 47,   fat: 3,   category: "Indian",  gramsPerPiece: 50,  gramsPerServing: 50 },
  // ─── Indian Dal & Lentils (audited) ─────────────────────────────────────────
  // AUDIT NOTE — Dal Tadka: 102 kcal, 6g pro ✓ (IFCT data)
  { name: "Dal Tadka (cooked)",          cal: 102, pro: 6,    carb: 14,   fat: 3,   category: "Indian",  gramsPerServing: 200 },
  { name: "Dal Makhani (cooked)",        cal: 145, pro: 7.5,  carb: 16,   fat: 6,   category: "Indian",  gramsPerServing: 200 },
  { name: "Dal Fry (cooked)",            cal: 110, pro: 6.5,  carb: 15,   fat: 3.5, category: "Indian",  gramsPerServing: 200 },
  { name: "Moong Dal (cooked)",          cal: 105, pro: 7,    carb: 18,   fat: 0.5, category: "Indian",  gramsPerServing: 200 },
  { name: "Toor Dal (cooked)",           cal: 112, pro: 7,    carb: 19,   fat: 0.4, category: "Indian",  gramsPerServing: 200 },
  { name: "Masoor Dal (cooked)",         cal: 116, pro: 9,    carb: 20,   fat: 0.4, category: "Indian",  gramsPerServing: 200 },
  { name: "Chana Dal (cooked)",          cal: 128, pro: 8.5,  carb: 22,   fat: 1.5, category: "Indian",  gramsPerServing: 200 },
  { name: "Urad Dal (cooked)",           cal: 127, pro: 9,    carb: 22,   fat: 0.6, category: "Indian",  gramsPerServing: 200 },
  // AUDIT NOTE — Rajma (cooked): 127 kcal, 8.7g pro ✓ (USDA kidney beans)
  { name: "Rajma (cooked)",              cal: 127, pro: 8.7,  carb: 22,   fat: 0.5, category: "Indian",  gramsPerServing: 200 },
  { name: "Rajma Chawal (serving)",      cal: 190, pro: 9,    carb: 30,   fat: 4,   category: "Indian",  gramsPerServing: 350 },
  // AUDIT NOTE — Chole: 164 kcal, 9g pro per 100g ✓
  { name: "Chole / Chana Masala (cooked)", cal: 164, pro: 9,    carb: 27,   fat: 2.6, category: "Indian",  gramsPerServing: 200 },
  { name: "Chole Bhature (plate)",       cal: 220, pro: 6.5, carb: 26.0, fat: 9.0, category: "Indian",  gramsPerServing: 400 },
  // ─── Indian Curries & Dishes (audited) ──────────────────────────────────────
  // AUDIT NOTE — Chicken Curry: 150 kcal, 16g pro ✓ (boneless ~195 kcal)
  { name: "Chicken Curry (with bone, cooked)", cal: 150, pro: 16,   carb: 4,    fat: 8,   category: "Indian",  gramsPerServing: 250 },
  { name: "Chicken Curry (boneless, cooked)", cal: 195, pro: 21,   carb: 5,    fat: 10,  category: "Indian",  gramsPerServing: 250 },
  { name: "Chicken Tikka Masala (cooked)", cal: 180, pro: 18,   carb: 7,    fat: 9,   category: "Indian",  gramsPerServing: 250 },
  // AUDIT NOTE — Butter Chicken: 200 kcal, 17g pro, 11g fat per 100g ✓
  { name: "Butter Chicken (Murgh Makhani, cooked)", cal: 200, pro: 17, carb: 8,  fat: 11,  category: "Indian",  gramsPerServing: 250 },
  { name: "Chicken Tandoori",            cal: 140, pro: 25,   carb: 3,    fat: 3.5, category: "Indian",  gramsPerServing: 200 },
  { name: "Chicken Lollipop (fried)",    cal: 290, pro: 22,   carb: 8,    fat: 18,  category: "Indian",  gramsPerPiece: 40,  gramsPerServing: 200 },
  { name: "Keema (minced lamb, cooked)", cal: 230, pro: 19,   carb: 5,    fat: 15,  category: "Indian",  gramsPerServing: 200 },
  { name: "Fish Curry (cooked)",         cal: 120, pro: 18,   carb: 4,    fat: 4,   category: "Indian",  gramsPerServing: 250 },
  { name: "Prawn Masala (cooked)",       cal: 130, pro: 20,   carb: 5,    fat: 4,   category: "Indian",  gramsPerServing: 200 },
  { name: "Mutton Curry (cooked)",       cal: 195, pro: 17,   carb: 5,    fat: 12,  category: "Indian",  gramsPerServing: 250 },
  { name: "Egg Curry (cooked)",          cal: 175, pro: 11,   carb: 5,    fat: 12,  category: "Indian",  gramsPerServing: 200 },
  // AUDIT NOTE — Paneer Butter Masala: 230 kcal, 12g pro, 16g fat per 100g ✓
  { name: "Paneer Butter Masala (cooked)", cal: 230, pro: 12,   carb: 10,   fat: 16,  category: "Indian",  gramsPerServing: 200 },
  { name: "Paneer Tikka",                cal: 200, pro: 14,   carb: 6,    fat: 14,  category: "Indian",  gramsPerServing: 150 },
  // AUDIT NOTE — Shahi Paneer: 245 kcal, 12g pro, 18g fat ✓
  { name: "Shahi Paneer (cooked)",       cal: 245, pro: 12,   carb: 9,    fat: 18,  category: "Indian",  gramsPerServing: 200 },
  // AUDIT NOTE — Palak Paneer: 175 kcal, 10g pro, 11g fat ✓
  { name: "Palak Paneer (cooked)",       cal: 175, pro: 10,   carb: 9,    fat: 11,  category: "Indian",  gramsPerServing: 200 },
  { name: "Matar Paneer (cooked)",       cal: 155, pro: 9,    carb: 12,   fat: 8,   category: "Indian",  gramsPerServing: 200 },
  // AUDIT NOTE — Kadai Paneer: 220 kcal, 12g pro, 16g fat ✓
  { name: "Kadai Paneer (cooked)",       cal: 220, pro: 12,   carb: 8,    fat: 16,  category: "Indian",  gramsPerServing: 200 },
  { name: "Aloo Gobi (cooked)",          cal: 85,  pro: 2.5,  carb: 13,   fat: 3,   category: "Indian",  gramsPerServing: 200 },
  { name: "Aloo Matar (cooked)",         cal: 95,  pro: 3,    carb: 15,   fat: 3,   category: "Indian",  gramsPerServing: 200 },
  { name: "Baingan Bharta (cooked)",     cal: 80,  pro: 2.5,  carb: 9,    fat: 4,   category: "Indian",  gramsPerServing: 200 },
  { name: "Bhindi Masala (Okra, cooked)", cal: 75,  pro: 2,    carb: 8,    fat: 4,   category: "Indian",  gramsPerServing: 200 },
  { name: "Sarson da Saag (cooked)",     cal: 90,  pro: 4,    carb: 8,    fat: 4.5, category: "Indian",  gramsPerServing: 200 },
  { name: "Makki di Roti",               cal: 200, pro: 4,    carb: 35,   fat: 6,   category: "Indian",  gramsPerPiece: 60,  gramsPerServing: 60 },
  { name: "Rasam (cooked)",              cal: 30,  pro: 1.5,  carb: 5,    fat: 0.8, category: "Indian",  gramsPerServing: 200 },
  { name: "Sambhar (classic, cooked)",   cal: 40,  pro: 2.5,  carb: 6,    fat: 1,   category: "Indian",  gramsPerServing: 200 },
  { name: "Kootu (cooked)",              cal: 110, pro: 4,    carb: 12,   fat: 5,   category: "Indian",  gramsPerServing: 150 },
  // ─── Indian Breakfast & Street Food (audited) ───────────────────────────
  // AUDIT NOTE — Idli (40g piece): ~54 kcal actual → 135 kcal/100g
  { name: "Idli",                        cal: 135, pro: 3.5,  carb: 28,   fat: 0.5, category: "Indian",  gramsPerPiece: 40,  gramsPerServing: 40 },
  // AUDIT NOTE — Dosa (80g piece): ~168 kcal actual → 210 kcal/100g
  { name: "Dosa (plain)",                cal: 210, pro: 5,    carb: 40,   fat: 3.5, category: "Indian",  gramsPerPiece: 80,  gramsPerServing: 80 },
  { name: "Masala Dosa",                 cal: 180, pro: 4,    carb: 33,   fat: 4,   category: "Indian",  gramsPerPiece: 180, gramsPerServing: 180 },
  { name: "Uttapam",                     cal: 170, pro: 4.5,  carb: 32,   fat: 3,   category: "Indian",  gramsPerPiece: 130, gramsPerServing: 130 },
  // AUDIT NOTE — Upma: ~210 kcal per 150g serving → 140 kcal/100g
  { name: "Upma (cooked)",               cal: 140, pro: 3.5,  carb: 22,   fat: 4.5, category: "Indian",  gramsPerServing: 150 },
  // AUDIT NOTE — Poha: ~255 kcal per 150g serving → 170 kcal/100g
  { name: "Poha (cooked)",               cal: 170, pro: 3.5,  carb: 30,   fat: 4.5, category: "Indian",  gramsPerServing: 150 },
  { name: "Aloo Paratha (with butter, cooked)", cal: 320, pro: 6,    carb: 38,   fat: 15,  category: "Indian",  gramsPerPiece: 120, gramsPerServing: 120 },
  { name: "Pongal (cooked)",             cal: 140, pro: 4,    carb: 24,   fat: 4,   category: "Indian",  gramsPerServing: 200 },
  { name: "Vada (Medu Vada)",            cal: 210, pro: 6,    carb: 22,   fat: 11,  category: "Indian",  gramsPerPiece: 45,  gramsPerServing: 45 },
  { name: "Sambar (per bowl, cooked)",   cal: 80,  pro: 4.5,  carb: 12,   fat: 2,   category: "Indian",  gramsPerServing: 250 },
  { name: "Coconut Chutney",             cal: 170, pro: 2,    carb: 8,    fat: 15,  category: "Indian",  gramsPerServing: 30 },
  { name: "Sambhar Vada (cooked)",       cal: 290, pro: 10,   carb: 34,   fat: 13,  category: "Indian",  gramsPerServing: 200 },
  { name: "Pav Bhaji (cooked)",          cal: 280, pro: 8,    carb: 45,   fat: 9,   category: "Indian",  gramsPerServing: 300 },
  { name: "Vada Pav",                    cal: 300, pro: 7,    carb: 45,   fat: 11,  category: "Indian",  gramsPerPiece: 110, gramsPerServing: 110 },
  { name: "Samosa",                      cal: 310, pro: 5.0, carb: 32.0, fat: 18.0, category: "Indian",  gramsPerPiece: 60,  gramsPerServing: 60 },
  { name: "Dhokla",                      cal: 160, pro: 5,    carb: 27,   fat: 4,   category: "Indian",  gramsPerPiece: 50,  gramsPerServing: 150 },
  { name: "Khandvi",                     cal: 150, pro: 7,    carb: 20,   fat: 4,   category: "Indian",  gramsPerServing: 100 },
  { name: "Bhel Puri",                   cal: 170, pro: 4,    carb: 30,   fat: 5,   category: "Indian",  gramsPerServing: 100 },
  { name: "Pani Puri (6 pieces)",        cal: 150, pro: 3,    carb: 25,   fat: 5,   category: "Indian",  gramsPerPiece: 15,  gramsPerServing: 90 },
  { name: "Sev Puri",                    cal: 210, pro: 5,    carb: 29,   fat: 9,   category: "Indian",  gramsPerServing: 100 },
  { name: "Dahi Puri",                   cal: 195, pro: 6,    carb: 28,   fat: 7,   category: "Indian",  gramsPerServing: 100 },
  { name: "Misal Pav (cooked)",          cal: 180, pro: 6.5, carb: 25.0, fat: 6.0, category: "Indian",  gramsPerServing: 300 },
  { name: "Dabeli",                      cal: 320, pro: 7,    carb: 50,   fat: 11,  category: "Indian",  gramsPerPiece: 100, gramsPerServing: 100 },
  { name: "Pav Bhaji Frankie",           cal: 260, pro: 7,    carb: 38,   fat: 9,   category: "Indian",  gramsPerPiece: 150, gramsPerServing: 150 },
  { name: "Aloo Tikki",                  cal: 180, pro: 3.5,  carb: 24,   fat: 8,   category: "Indian",  gramsPerPiece: 70,  gramsPerServing: 70 },
  { name: "Ragda Pattice (cooked)",      cal: 230, pro: 8,    carb: 32,   fat: 8,   category: "Indian",  gramsPerServing: 200 },
  { name: "Kachori",                     cal: 380, pro: 7,    carb: 38,   fat: 22,  category: "Indian",  gramsPerPiece: 60,  gramsPerServing: 60 },
  { name: "Pakora (mixed veg)",          cal: 315, pro: 6.5, carb: 28.0, fat: 20.0, category: "Indian",  gramsPerServing: 100 },
  // ─── Indian Sweets & Desserts ───────────────────────────────────────────────
  { name: "Gulab Jamun",                 cal: 320, pro: 5.0, carb: 52.0, fat: 10.0, category: "Indian",  gramsPerPiece: 50,  gramsPerServing: 100 },
  { name: "Rasgulla",                    cal: 212, pro: 6.0, carb: 42.0, fat: 3.0, category: "Indian",  gramsPerPiece: 50,  gramsPerServing: 100 },
  { name: "Kheer (rice pudding)",        cal: 150, pro: 4.5,  carb: 26,   fat: 4,   category: "Indian",  gramsPerServing: 200 },
  { name: "Gajar Halwa",                 cal: 200, pro: 4,    carb: 30,   fat: 8,   category: "Indian",  gramsPerServing: 150 },
  { name: "Ladoo (besan)",               cal: 420, pro: 7.0, carb: 52.0, fat: 20.0, category: "Indian",  gramsPerPiece: 50,  gramsPerServing: 50 },
  { name: "Halwa (suji)",                cal: 330, pro: 4.5, carb: 48.0, fat: 13.0, category: "Indian",  gramsPerServing: 100 },
  { name: "Barfi (milk)",                cal: 340, pro: 8,    carb: 48,   fat: 14,  category: "Indian",  gramsPerPiece: 30,  gramsPerServing: 30 },
  { name: "Jalebi",                      cal: 380, pro: 2,    carb: 70,   fat: 10,  category: "Indian",  gramsPerPiece: 30,  gramsPerServing: 60 },
  { name: "Shrikhand",                   cal: 170, pro: 5,    carb: 30,   fat: 4,   category: "Indian",  gramsPerServing: 100 },
  { name: "Kulfi (plain)",               cal: 175, pro: 5,    carb: 23,   fat: 7,   category: "Indian",  gramsPerPiece: 60,  gramsPerServing: 60 },
  // ─── Noodles & Instant (audited) ─────────────────────────────────────────────
  { name: "Maggi Noodles (cooked)",      cal: 102, pro: 1.95, carb: 14.5, fat: 3.73, category: "Instant", gramsPerServing: 295 },
  { name: "Pasta (cooked)",              cal: 131, pro: 5,    carb: 25,   fat: 1.1, category: "Carbs",   gramsPerServing: 180 },
  { name: "Instant Ramen (cooked)",      cal: 188, pro: 5,    carb: 27,   fat: 7,   category: "Instant", gramsPerServing: 250 },
  // ─── Carbohydrates (audited) ─────────────────────────────────────────────────────
  // AUDIT NOTE — Oats: 379 kcal, 13g pro dry ✓
  { name: "Oats (dry)",                  cal: 379, pro: 13,   carb: 68,   fat: 6.5, category: "Carbs",   gramsPerServing: 40 },
  { name: "Oatmeal (cooked)",            cal: 71,  pro: 2.5,  carb: 12,   fat: 1.5, category: "Carbs",   gramsPerServing: 240 },
  { name: "White Bread",                 cal: 265, pro: 9,    carb: 49,   fat: 3.2, category: "Carbs",   gramsPerPiece: 28,  gramsPerServing: 28 },
  { name: "Whole Wheat Bread",           cal: 247, pro: 13,   carb: 41,   fat: 4.2, category: "Carbs",   gramsPerPiece: 28,  gramsPerServing: 28 },
  { name: "Potato (boiled)",             cal: 87,  pro: 1.9,  carb: 20,   fat: 0.1, category: "Carbs",   gramsPerPiece: 150, gramsPerServing: 150 },
  { name: "Potato (baked)",              cal: 93,  pro: 2.5,  carb: 21,   fat: 0.1, category: "Carbs",   gramsPerPiece: 170, gramsPerServing: 170 },
  { name: "Sweet Potato (baked)",        cal: 90,  pro: 2,    carb: 21,   fat: 0.1, category: "Carbs",   gramsPerPiece: 130, gramsPerServing: 130 },
  { name: "Quinoa (cooked)",             cal: 120, pro: 4.4,  carb: 22,   fat: 1.9, category: "Carbs",   gramsPerServing: 185 },
  { name: "Lentils (cooked)",            cal: 116, pro: 9,    carb: 20,   fat: 0.4, category: "Carbs",   gramsPerServing: 200 },
  { name: "Chickpeas (cooked)",          cal: 164, pro: 9,    carb: 27,   fat: 2.6, category: "Carbs",   gramsPerServing: 164 },
  { name: "Black Beans (cooked)",        cal: 132, pro: 8.9,  carb: 24,   fat: 0.5, category: "Carbs",   gramsPerServing: 172 },
  { name: "Corn (cooked)",               cal: 86,  pro: 3.3,  carb: 19,   fat: 1.4, category: "Carbs",   gramsPerPiece: 90,  gramsPerServing: 90 },
  { name: "Bread (multigrain)",          cal: 255, pro: 11,   carb: 43,   fat: 4.5, category: "Carbs",   gramsPerPiece: 28,  gramsPerServing: 28 },
  { name: "Granola",                     cal: 450, pro: 10,   carb: 65,   fat: 17,  category: "Carbs",   gramsPerServing: 60 },
  { name: "Muesli",                      cal: 380, pro: 10,   carb: 68,   fat: 6,   category: "Carbs",   gramsPerServing: 50 },
  { name: "Cornflakes",                  cal: 380, pro: 7,    carb: 84,   fat: 0.4, category: "Carbs",   gramsPerServing: 30 },
  // ─── Fruits (audited) ───────────────────────────────────────────────────────────
  // AUDIT NOTE — Banana: 89 kcal, 23g carb, 1.1g pro ✓
  { name: "Banana",                      cal: 89,  pro: 1.1,  carb: 23,   fat: 0.3, category: "Fruits",  gramsPerPiece: 118, gramsPerServing: 118 },
  // AUDIT NOTE — Apple: 52 kcal, 14g carb ✓
  { name: "Apple",                       cal: 52,  pro: 0.3,  carb: 14,   fat: 0.2, category: "Fruits",  gramsPerPiece: 182, gramsPerServing: 182 },
  { name: "Orange",                      cal: 47,  pro: 0.9,  carb: 12,   fat: 0.1, category: "Fruits",  gramsPerPiece: 131, gramsPerServing: 131 },
  { name: "Mango",                       cal: 60,  pro: 0.8,  carb: 15,   fat: 0.4, category: "Fruits",  gramsPerPiece: 200, gramsPerServing: 200 },
  { name: "Papaya",                      cal: 43, pro: 0.5, carb: 11, fat: 0.3, category: "Fruits", gramsPerPiece: 150, gramsPerServing: 150 },
  { name: "Guava",                       cal: 68,  pro: 2.6,  carb: 14,   fat: 1,   category: "Fruits",  gramsPerPiece: 90,  gramsPerServing: 90 },
  { name: "Watermelon",                  cal: 30,  pro: 0.6,  carb: 7.6,  fat: 0.2, category: "Fruits",  gramsPerServing: 280 },
  { name: "Pomegranate",                 cal: 83,  pro: 1.7,  carb: 19,   fat: 1.2, category: "Fruits",  gramsPerPiece: 282, gramsPerServing: 87 },
  { name: "Blueberries",                 cal: 57,  pro: 0.7,  carb: 14,   fat: 0.3, category: "Fruits",  gramsPerServing: 148 },
  { name: "Strawberries",                cal: 32,  pro: 0.7,  carb: 8,    fat: 0.3, category: "Fruits",  gramsPerPiece: 12,  gramsPerServing: 152 },
  { name: "Grapes",                      cal: 69,  pro: 0.7,  carb: 18,   fat: 0.2, category: "Fruits",  gramsPerServing: 92 },
  { name: "Pineapple",                   cal: 50, pro: 0.5, carb: 13, fat: 0.1, category: "Fruits", gramsPerPiece: 80, gramsPerServing: 165 },
  { name: "Kiwi",                        cal: 61,  pro: 1.1,  carb: 15,   fat: 0.5, category: "Fruits",  gramsPerPiece: 69,  gramsPerServing: 69 },
  { name: "Pear",                        cal: 57,  pro: 0.4,  carb: 15,   fat: 0.1, category: "Fruits",  gramsPerPiece: 178, gramsPerServing: 178 },
  { name: "Litchi / Lychee",             cal: 66,  pro: 0.8,  carb: 17,   fat: 0.4, category: "Fruits",  gramsPerPiece: 15,  gramsPerServing: 100 },
  { name: "Coconut (fresh flesh)",       cal: 354, pro: 3.3,  carb: 15,   fat: 33,  category: "Fruits",  gramsPerServing: 80 },
  { name: "Chikoo / Sapodilla",          cal: 83,  pro: 0.4,  carb: 20,   fat: 1.1, category: "Fruits",  gramsPerPiece: 100, gramsPerServing: 100 },
  { name: "Jackfruit (raw)",             cal: 95,  pro: 1.7,  carb: 23,   fat: 0.6, category: "Fruits",  gramsPerServing: 150 },
  { name: "Dragon Fruit",                cal: 60,  pro: 1.2,  carb: 13,   fat: 0,   category: "Fruits",  gramsPerPiece: 200, gramsPerServing: 150 },
  { name: "Dates (dried)",               cal: 277, pro: 1.8,  carb: 75,   fat: 0.2, category: "Fruits",  gramsPerPiece: 8,   gramsPerServing: 40 },
  { name: "Amla (Indian Gooseberry)",    cal: 44,  pro: 0.9,  carb: 10,   fat: 0.6, category: "Fruits",  gramsPerPiece: 18,  gramsPerServing: 50 },
  { name: "Peach",                       cal: 39,  pro: 0.9,  carb: 10,   fat: 0.3, category: "Fruits",  gramsPerPiece: 150, gramsPerServing: 150 },
  { name: "Plum",                        cal: 46,  pro: 0.7,  carb: 11,   fat: 0.3, category: "Fruits",  gramsPerPiece: 70,  gramsPerServing: 70 },
  { name: "Cherries",                    cal: 63,  pro: 1.1,  carb: 16,   fat: 0.2, category: "Fruits",  gramsPerServing: 140 },
  { name: "Raspberries",                 cal: 52,  pro: 1.2,  carb: 12,   fat: 0.7, category: "Fruits",  gramsPerServing: 123 },
  // ─── Fats & Oils ───────────────────────────────────────────────────────────
  { name: "Avocado",                     cal: 160, pro: 2,    carb: 9,    fat: 15,  category: "Fats",    gramsPerPiece: 200, gramsPerServing: 100 },
  { name: "Almonds",                     cal: 579, pro: 21,   carb: 22,   fat: 50,  category: "Fats",    gramsPerPiece: 1,   gramsPerServing: 28 },
  { name: "Peanuts",                     cal: 567, pro: 26,   carb: 16,   fat: 49,  category: "Fats",    gramsPerServing: 28 },
  { name: "Cashews",                     cal: 553, pro: 18,   carb: 30,   fat: 44,  category: "Fats",    gramsPerPiece: 2,   gramsPerServing: 28 },
  { name: "Walnuts",                     cal: 654, pro: 15,   carb: 14,   fat: 65,  category: "Fats",    gramsPerPiece: 4,   gramsPerServing: 28 },
  { name: "Pistachios",                  cal: 562, pro: 20,   carb: 28,   fat: 45,  category: "Fats",    gramsPerPiece: 1,   gramsPerServing: 28 },
  { name: "Peanut Butter",               cal: 588, pro: 25,   carb: 20,   fat: 50,  category: "Fats",    gramsPerServing: 32 },
  { name: "Almond Butter",               cal: 614, pro: 21,   carb: 19,   fat: 56,  category: "Fats",    gramsPerServing: 32 },
  { name: "Olive Oil",                   cal: 884, pro: 0,    carb: 0,    fat: 100, category: "Fats",    gramsPerServing: 14 },
  { name: "Coconut Oil",                 cal: 862, pro: 0,    carb: 0,    fat: 100, category: "Fats",    gramsPerServing: 14 },
  { name: "Mustard Oil",                 cal: 884, pro: 0,    carb: 0,    fat: 100, category: "Fats",    gramsPerServing: 14 },
  { name: "Sunflower Oil",               cal: 884, pro: 0,    carb: 0,    fat: 100, category: "Fats",    gramsPerServing: 14 },
  { name: "Sesame Oil",                  cal: 884, pro: 0,    carb: 0,    fat: 100, category: "Fats",    gramsPerServing: 7 },
  { name: "Chia Seeds",                  cal: 486, pro: 17,   carb: 42,   fat: 31,  category: "Fats",    gramsPerServing: 28 },
  { name: "Flaxseeds",                   cal: 534, pro: 18,   carb: 29,   fat: 42,  category: "Fats",    gramsPerServing: 10 },
  { name: "Sunflower Seeds",             cal: 584, pro: 21,   carb: 20,   fat: 51,  category: "Fats",    gramsPerServing: 28 },
  { name: "Pumpkin Seeds",               cal: 559, pro: 30,   carb: 11,   fat: 49,  category: "Fats",    gramsPerServing: 28 },
  { name: "Hemp Seeds",                  cal: 553, pro: 32,   carb: 8.7,  fat: 49,  category: "Fats",    gramsPerServing: 30 },
  // ─── Vegetables (audited) ────────────────────────────────────────────────────────
  { name: "Broccoli (cooked)",           cal: 35,  pro: 2.4,  carb: 7,    fat: 0.4, category: "Vegetables", gramsPerServing: 156 },
  { name: "Spinach (raw)",               cal: 23,  pro: 2.9,  carb: 3.6,  fat: 0.4, category: "Vegetables", gramsPerServing: 85 },
  { name: "Spinach (cooked)",            cal: 23,  pro: 3,    carb: 3.8,  fat: 0.4, category: "Vegetables", gramsPerServing: 180 },
  { name: "Kale (cooked)",               cal: 28,  pro: 1.9,  carb: 5.6,  fat: 0.4, category: "Vegetables", gramsPerServing: 130 },
  { name: "Green Beans (cooked)",        cal: 31,  pro: 1.8,  carb: 7,    fat: 0.2, category: "Vegetables", gramsPerServing: 125 },
  { name: "Asparagus (cooked)",          cal: 22,  pro: 2.4,  carb: 4,    fat: 0.2, category: "Vegetables", gramsPerPiece: 20,  gramsPerServing: 120 },
  { name: "Bell Pepper",                 cal: 31,  pro: 1,    carb: 7,    fat: 0.3, category: "Vegetables", gramsPerPiece: 120, gramsPerServing: 120 },
  { name: "Cucumber",                    cal: 16,  pro: 0.7,  carb: 3.6,  fat: 0.1, category: "Vegetables", gramsPerPiece: 300, gramsPerServing: 100 },
  { name: "Tomato",                      cal: 18,  pro: 0.9,  carb: 3.9,  fat: 0.2, category: "Vegetables", gramsPerPiece: 123, gramsPerServing: 123 },
  { name: "Carrots",                     cal: 41,  pro: 0.9,  carb: 10,   fat: 0.2, category: "Vegetables", gramsPerPiece: 61,  gramsPerServing: 128 },
  { name: "Cauliflower (cooked)",        cal: 23,  pro: 1.8,  carb: 4.7,  fat: 0.3, category: "Vegetables", gramsPerServing: 124 },
  { name: "Mushrooms (cooked)",          cal: 28,  pro: 2.2,  carb: 5.3,  fat: 0.5, category: "Vegetables", gramsPerPiece: 35,  gramsPerServing: 156 },
  { name: "Zucchini (cooked)",           cal: 17,  pro: 1.1,  carb: 3.5,  fat: 0.3, category: "Vegetables", gramsPerServing: 180 },
  { name: "Onion (raw)",                 cal: 40,  pro: 1.1,  carb: 9.3,  fat: 0.1, category: "Vegetables", gramsPerPiece: 110, gramsPerServing: 110 },
  { name: "Garlic (raw)",                cal: 149, pro: 6.4,  carb: 33,   fat: 0.5, category: "Vegetables", gramsPerPiece: 3,   gramsPerServing: 9 },
  { name: "Beetroot (cooked)",           cal: 44,  pro: 1.7,  carb: 10,   fat: 0.2, category: "Vegetables", gramsPerPiece: 82,  gramsPerServing: 82 },
  { name: "Peas (cooked)",               cal: 84,  pro: 5.4,  carb: 15,   fat: 0.4, category: "Vegetables", gramsPerServing: 160 },
  { name: "Corn (raw)",                  cal: 86,  pro: 3.3,  carb: 19,   fat: 1.4, category: "Vegetables", gramsPerPiece: 90,  gramsPerServing: 90 },
  { name: "Eggplant / Brinjal (cooked)", cal: 25,  pro: 0.8,  carb: 6,    fat: 0.2, category: "Vegetables", gramsPerServing: 99 },
  { name: "Ladyfinger / Okra (cooked)",  cal: 30,  pro: 2,    carb: 7,    fat: 0.2, category: "Vegetables", gramsPerServing: 100 },
  { name: "Lauki / Bottle Gourd",        cal: 15,  pro: 0.6,  carb: 3.4,  fat: 0.1, category: "Vegetables", gramsPerServing: 200 },
  { name: "Tinda / Apple Gourd",         cal: 20,  pro: 1,    carb: 4,    fat: 0.2, category: "Vegetables", gramsPerServing: 150 },
  { name: "Karela / Bitter Gourd",       cal: 17,  pro: 1,    carb: 3.7,  fat: 0.2, category: "Vegetables", gramsPerServing: 100 },
  { name: "Drumstick (Moringa)",         cal: 37,  pro: 2,    carb: 8.5,  fat: 0.2, category: "Vegetables", gramsPerServing: 100 },
  { name: "Pumpkin (cooked)",            cal: 20,  pro: 0.7,  carb: 4.9,  fat: 0.1, category: "Vegetables", gramsPerServing: 245 },
  { name: "Cabbage (cooked)",            cal: 23,  pro: 1.3,  carb: 5.4,  fat: 0.1, category: "Vegetables", gramsPerServing: 150 },
  { name: "Lettuce",                     cal: 15,  pro: 1.4,  carb: 2.9,  fat: 0.2, category: "Vegetables", gramsPerServing: 85 },
  { name: "Sweet Corn (canned)",         cal: 86,  pro: 3.4,  carb: 18.5, fat: 1.2, category: "Vegetables", gramsPerServing: 125 },
  // ─── Fast Food ─────────────────────────────────────────────────────────────
  { name: "McAloo Tikki Burger",        cal: 224, pro: 4.7, carb: 28.7, fat: 10.0, category: "FastFood", gramsPerPiece: 150, gramsPerServing: 150 },
  { name: "McChicken Burger",            cal: 235, pro: 9.4, carb: 23.5, fat: 11.2, category: "FastFood", gramsPerPiece: 170, gramsPerServing: 170 },
  { name: "McVeggie Burger",             cal: 238, pro: 5.8, carb: 28.4, fat: 11.0, category: "FastFood", gramsPerPiece: 155, gramsPerServing: 155 },
  { name: "Veg Burger (generic)",        cal: 350, pro: 10,   carb: 45,   fat: 14,  category: "FastFood", gramsPerPiece: 150, gramsPerServing: 150 },
  { name: "Chicken Burger",              cal: 420, pro: 22,   carb: 38,   fat: 19,  category: "FastFood", gramsPerPiece: 180, gramsPerServing: 180 },
  { name: "French Fries (medium)",       cal: 340, pro: 4,    carb: 44,   fat: 16,  category: "FastFood", gramsPerPiece: 100, gramsPerServing: 115 },
  { name: "Pizza (cheese, 1 slice)",     cal: 266, pro: 11,   carb: 33,   fat: 10,  category: "FastFood", gramsPerPiece: 107, gramsPerServing: 107 },
  { name: "Pizza (pepperoni, 1 slice)",  cal: 298, pro: 13,   carb: 34,   fat: 12,  category: "FastFood", gramsPerPiece: 112, gramsPerServing: 112 },
  { name: "Pizza (veg, 1 slice)",        cal: 230, pro: 9,    carb: 30,   fat: 8,   category: "FastFood", gramsPerPiece: 100, gramsPerServing: 100 },
  { name: "Hot Dog",                     cal: 290, pro: 11,   carb: 23,   fat: 16,  category: "FastFood", gramsPerPiece: 100, gramsPerServing: 100 },
  { name: "Fried Chicken (KFC style)",   cal: 320, pro: 26,   carb: 11,   fat: 19,  category: "FastFood", gramsPerPiece: 100, gramsPerServing: 100 },
  { name: "Chicken Shawarma",           cal: 230, pro: 14.0, carb: 18.0, fat: 11.0, category: "FastFood", gramsPerPiece: 200, gramsPerServing: 200 },
  { name: "Paneer Roll / Frankie",      cal: 194, pro: 6.7, carb: 25.0, fat: 7.2, category: "FastFood", gramsPerPiece: 180, gramsPerServing: 180 },
  { name: "Chicken Roll / Frankie",     cal: 200, pro: 9.5, carb: 22.1, fat: 7.9, category: "FastFood", gramsPerPiece: 190, gramsPerServing: 190 },
  { name: "Doner Kebab",                 cal: 200, pro: 16,   carb: 16,   fat: 8,   category: "FastFood", gramsPerServing: 200 },
  // ─── Snacks & Packaged ─────────────────────────────────────────────────────
  { name: "Protein Bar (avg)",           cal: 231, pro: 20,   carb: 22,   fat: 7,   category: "Snacks",  gramsPerPiece: 60,  gramsPerServing: 60 },
  { name: "Clif Bar",                    cal: 367, pro: 13.2, carb: 64.7, fat: 7.4, category: "Snacks",  gramsPerPiece: 68,  gramsPerServing: 68 },
  { name: "Kind Bar",                    cal: 500, pro: 12.5, carb: 50.0, fat: 30.0, category: "Snacks",  gramsPerPiece: 40,  gramsPerServing: 40 },
  { name: "Dark Chocolate (70%)",        cal: 598, pro: 8,    carb: 46,   fat: 43,  category: "Snacks",  gramsPerPiece: 10,  gramsPerServing: 40 },
  { name: "Milk Chocolate",              cal: 535, pro: 8,    carb: 60,   fat: 29,  category: "Snacks",  gramsPerPiece: 10,  gramsPerServing: 40 },
  { name: "Rice Cakes (plain)",          cal: 387, pro: 8,    carb: 81,   fat: 2.8, category: "Snacks",  gramsPerPiece: 9,   gramsPerServing: 9 },
  { name: "Hummus",                      cal: 177, pro: 8,    carb: 14,   fat: 10,  category: "Snacks",  gramsPerServing: 30 },
  { name: "Popcorn (air-popped)",        cal: 387, pro: 13,   carb: 78,   fat: 4.5, category: "Snacks",  gramsPerServing: 28 },
  { name: "Potato Chips",                cal: 536, pro: 7,    carb: 53,   fat: 35,  category: "Snacks",  gramsPerServing: 28 },
  { name: "Roasted Chana (Bengal gram)", cal: 364, pro: 22,   carb: 57,   fat: 5,   category: "Snacks",  gramsPerServing: 30 },
  { name: "Chivda / Murmura",            cal: 402, pro: 7,    carb: 82,   fat: 5,   category: "Snacks",  gramsPerServing: 30 },
  { name: "Mixture (namkeen)",           cal: 496, pro: 10,   carb: 58,   fat: 27,  category: "Snacks",  gramsPerServing: 30 },
  { name: "Biscuits (plain)",            cal: 475, pro: 7,    carb: 70,   fat: 17,  category: "Snacks",  gramsPerPiece: 10,  gramsPerServing: 30 },
  { name: "Digestive Biscuits",          cal: 471, pro: 7,    carb: 67,   fat: 20,  category: "Snacks",  gramsPerPiece: 14,  gramsPerServing: 14 },
  { name: "Marie Biscuits",              cal: 440, pro: 8,    carb: 75,   fat: 11,  category: "Snacks",  gramsPerPiece: 7,   gramsPerServing: 21 },
  { name: "Peanut Chikki",               cal: 497, pro: 13,   carb: 56,   fat: 27,  category: "Snacks",  gramsPerPiece: 20,  gramsPerServing: 30 },
  { name: "Trail Mix",                   cal: 462, pro: 12,   carb: 46,   fat: 28,  category: "Snacks",  gramsPerServing: 30 },
  { name: "Granola Bar",                 cal: 390, pro: 7,    carb: 65,   fat: 12,  category: "Snacks",  gramsPerPiece: 47,  gramsPerServing: 47 },
  // ─── Beverages ─────────────────────────────────────────────────────────────
  { name: "Coconut Water",               cal: 19,  pro: 0.7,  carb: 3.7,  fat: 0.2, category: "Drinks",  gramsPerServing: 240 },
  { name: "Orange Juice (fresh)",        cal: 45,  pro: 0.7,  carb: 10,   fat: 0.2, category: "Drinks",  gramsPerServing: 240 },
  { name: "Apple Juice",                 cal: 46,  pro: 0.1,  carb: 11,   fat: 0.1, category: "Drinks",  gramsPerServing: 240 },
  { name: "Tea with Milk (no sugar)",    cal: 22,  pro: 0.9,  carb: 2.9,  fat: 0.8, category: "Drinks",  gramsPerServing: 240 },
  { name: "Masala Chai (with milk & sugar)", cal: 65, pro: 1.5, carb: 10, fat: 2.5, category: "Drinks", gramsPerServing: 240 },
  { name: "Cold Coffee (full cream)",    cal: 80,  pro: 3,    carb: 10,   fat: 3,   category: "Drinks",  gramsPerServing: 300 },
  { name: "Black Coffee",                cal: 2,   pro: 0.3,  carb: 0,    fat: 0,   category: "Drinks",  gramsPerServing: 240 },
  { name: "Protein Shake (whey)",        cal: 43.3, pro: 8.3, carb: 2.0, fat: 0.7, category: "Drinks",  gramsPerServing: 300 },
  { name: "Energy Drink (Red Bull)",     cal: 45,  pro: 0,    carb: 11,   fat: 0,   category: "Drinks",  gramsPerServing: 250 },
  { name: "Mango Juice (packaged)",      cal: 60,  pro: 0.3,  carb: 15,   fat: 0.1, category: "Drinks",  gramsPerServing: 200 },
  { name: "Sugarcane Juice",             cal: 50,  pro: 0.2,  carb: 12,   fat: 0.1, category: "Drinks",  gramsPerServing: 240 },
  { name: "Nimbu Paani (lemonade)",      cal: 30,  pro: 0.3,  carb: 7,    fat: 0,   category: "Drinks",  gramsPerServing: 240 },
  { name: "Kombucha",                    cal: 25,  pro: 0.2,  carb: 6,    fat: 0,   category: "Drinks",  gramsPerServing: 240 },
  { name: "Whey Protein Shake (mixed)",  cal: 41.4, pro: 7.1, carb: 2.0, fat: 0.6, category: "Drinks",  gramsPerServing: 350 },
  { name: "Mass Gainer Shake",           cal: 100, pro: 7.5,  carb: 15.5, fat: 1.2, category: "Drinks",  gramsPerServing: 400 },
  // ─── Restaurant / Gym Extras ──────────────────────────────────────────────────
  { name: "Tuna Salad (no mayo)",        cal: 130, pro: 24,   carb: 5,    fat: 2,   category: "Protein", gramsPerServing: 200 },
  { name: "Chicken Caesar Salad",        cal: 150, pro: 14,   carb: 8,    fat: 8,   category: "Protein", gramsPerServing: 200 },
  { name: "Paneer Salad",                cal: 180, pro: 12,   carb: 6,    fat: 12,  category: "Indian",  gramsPerServing: 150 },
  { name: "Sprouts (mixed, raw)",        cal: 65,  pro: 5,    carb: 11,   fat: 0.5, category: "Protein", gramsPerServing: 100 },
  { name: "Boiled Moong Sprouts",        cal: 30,  pro: 3,    carb: 5,    fat: 0.2, category: "Protein", gramsPerServing: 100 },
  { name: "Caesar Dressing",             cal: 500, pro: 2,    carb: 4,    fat: 50,  category: "Fats",    gramsPerServing: 30 },
  { name: "Ranch Dressing",              cal: 430, pro: 1,    carb: 7,    fat: 45,  category: "Fats",    gramsPerServing: 30 },
  { name: "Olive Oil Vinaigrette",       cal: 450, pro: 0,    carb: 10,   fat: 45,  category: "Fats",    gramsPerServing: 30 },
  { name: "BCAA Supplement",             cal: 360, pro: 80,   carb: 10,   fat: 0,   category: "Drinks",  gramsPerServing: 10 },
  { name: "Creatine Monohydrate",        cal: 0,   pro: 0,    carb: 0,    fat: 0,   category: "Drinks",  gramsPerServing: 5 },
  { name: "Pre-Workout Powder",          cal: 15,  pro: 0,    carb: 3,    fat: 0,   category: "Drinks",  gramsPerServing: 15 },
  { name: "Isotonic Sports Drink",       cal: 25,  pro: 0,    carb: 6,    fat: 0,   category: "Drinks",  gramsPerServing: 500 },
  { name: "Oat Milk (unsweetened)",      cal: 45,  pro: 1,    carb: 7,    fat: 1.5, category: "Dairy",   gramsPerServing: 240 },
  { name: "Almond Milk (unsweetened)",   cal: 15,  pro: 0.5,  carb: 1,    fat: 1.2, category: "Dairy",   gramsPerServing: 240 },
  { name: "Soy Milk (unsweetened)",      cal: 33,  pro: 3.3,  carb: 1.6,  fat: 1.8, category: "Dairy",   gramsPerServing: 240 },
  { name: "Chicken Sausage (cooked)",     cal: 170, pro: 14,   carb: 2,    fat: 12,  category: "Protein", gramsPerPiece: 85,  gramsPerServing: 85 },
  { name: "Turkey Bacon (cooked)",        cal: 368, pro: 30,   carb: 3,    fat: 26,  category: "Protein", gramsPerPiece: 14,  gramsPerServing: 28 },
  { name: "Pork Bacon (cooked)",          cal: 541, pro: 37,   carb: 1.4,  fat: 42,  category: "Protein", gramsPerPiece: 8,   gramsPerServing: 16 },
  { name: "Beef Burger Patty (cooked)",   cal: 274, pro: 25,   carb: 0,    fat: 19,  category: "Protein", gramsPerPiece: 113, gramsPerServing: 113 },
  { name: "Veggie Burger Patty (cooked)", cal: 124, pro: 16,   carb: 9,    fat: 4,   category: "Protein", gramsPerPiece: 71,  gramsPerServing: 71 },
  { name: "Beyond Burger Patty (cooked)", cal: 250, pro: 20,   carb: 5,    fat: 18,  category: "Protein", gramsPerPiece: 113, gramsPerServing: 113 },
  { name: "Impossible Burger Patty (cooked)", cal: 240, pro: 19,   carb: 9,    fat: 14,  category: "Protein", gramsPerPiece: 113, gramsPerServing: 113 },
  { name: "Seitan (cooked)",             cal: 120, pro: 23,   carb: 6,    fat: 1.5, category: "Protein", gramsPerServing: 100 },
  { name: "Lentil Soup",                 cal: 56,  pro: 3.8,  carb: 9.6,  fat: 0.6, category: "Carbs",   gramsPerServing: 245 },
  { name: "Tomato Soup",                 cal: 30,  pro: 0.8,  carb: 6.5,  fat: 0.2, category: "Vegetables", gramsPerServing: 245 },
  // ── Drinks ─────────────────────────────────────────────────────────────────
  { name: "Amul High Protein Milk",          cal: 63,  pro: 7.5,  carb: 4.9,  fat: 1.5,  category: "Drinks",     gramsPerServing: 200 },
  { name: "Yakult",                          cal: 77,  pro: 1.2,  carb: 18.0, fat: 0.1,  category: "Drinks",     gramsPerPiece: 65,  gramsPerServing: 65 },
  { name: "Sattu Drink",                     cal: 36,  pro: 2.2,  carb: 5.8,  fat: 0.5,  category: "Drinks",     gramsPerServing: 250 },
  { name: "Ragi Malt",                       cal: 86,  pro: 3.0,  carb: 15.0, fat: 1.5,  category: "Drinks",     gramsPerServing: 250 },
  { name: "Oats Smoothie",                   cal: 98,  pro: 3.5,  carb: 17.0, fat: 1.8,  category: "Drinks",     gramsPerServing: 300 },
  { name: "Banana Shake",                    cal: 90,  pro: 3.0,  carb: 14.5, fat: 2.2,  category: "Drinks",     gramsPerServing: 300 },
  { name: "Peanut Butter Banana Shake",      cal: 119, pro: 4.5,  carb: 15.0, fat: 4.5,  category: "Drinks",     gramsPerServing: 300 },

  // ── Dairy ──────────────────────────────────────────────────────────────────
  { name: "Epigamia Greek Yogurt (Protein)", cal: 78,  pro: 10.0, carb: 5.0,  fat: 2.0,  category: "Dairy",      gramsPerPiece: 90,  gramsPerServing: 90 },

  // ── Protein ────────────────────────────────────────────────────────────────
  { name: "Chicken Breast Ham",              cal: 97,  pro: 17.0, carb: 1.5,  fat: 2.5,  category: "Protein",    gramsPerPiece: 15,  gramsPerServing: 60 },
  { name: "Egg Omelette",                    cal: 165, pro: 11.0, carb: 1.0,  fat: 13.0, category: "Protein",    gramsPerPiece: 100, gramsPerServing: 100 },
  { name: "Scrambled Eggs",                  cal: 158, pro: 11.0, carb: 1.5,  fat: 12.0, category: "Protein",    gramsPerServing: 100 },
  { name: "Vegetable Omelette",              cal: 147, pro: 9.5,  carb: 3.5,  fat: 10.5, category: "Protein",    gramsPerPiece: 130, gramsPerServing: 130 },
  { name: "Cheese Omelette",                 cal: 218, pro: 13.5, carb: 1.5,  fat: 17.5, category: "Protein",    gramsPerPiece: 120, gramsPerServing: 120 },

  // ── Indian ─────────────────────────────────────────────────────────────────
  { name: "Protein Ladoo",                   cal: 430, pro: 20.0, carb: 38.0, fat: 22.0, category: "Indian",     gramsPerPiece: 40,  gramsPerServing: 40 },
  { name: "Soya Chaap",                      cal: 157, pro: 16.0, carb: 12.0, fat: 5.0,  category: "Indian",     gramsPerPiece: 70,  gramsPerServing: 140 },
  { name: "Chicken Seekh Kebab",             cal: 178, pro: 18.0, carb: 4.0,  fat: 10.0, category: "Indian",     gramsPerPiece: 50,  gramsPerServing: 100 },
  { name: "Sattu (dry)",                     cal: 367, pro: 22.4, carb: 58.0, fat: 5.0,  category: "Indian",     gramsPerServing: 30 },
  { name: "Jowar Roti",                      cal: 239, pro: 6.5,  carb: 50.0, fat: 1.5,  category: "Indian",     gramsPerPiece: 50,  gramsPerServing: 50 },
  { name: "Bajra Roti",                      cal: 251, pro: 7.0,  carb: 50.0, fat: 2.5,  category: "Indian",     gramsPerPiece: 50,  gramsPerServing: 50 },
  { name: "Ragi Roti",                       cal: 230, pro: 5.5,  carb: 48.0, fat: 1.8,  category: "Indian",     gramsPerPiece: 50,  gramsPerServing: 50 },
  { name: "Ragi Dosa",                       cal: 185, pro: 4.5,  carb: 35.0, fat: 3.0,  category: "Indian",     gramsPerPiece: 80,  gramsPerServing: 80 },
  { name: "Besan Chilla",                    cal: 207, pro: 10.0, carb: 26.0, fat: 7.0,  category: "Indian",     gramsPerPiece: 75,  gramsPerServing: 150 },

  // ── Carbs ──────────────────────────────────────────────────────────────────
  { name: "Brown Bread Toast",               cal: 270, pro: 9.5,  carb: 50.0, fat: 3.5,  category: "Carbs",      gramsPerPiece: 22,  gramsPerServing: 44 },
  { name: "Overnight Oats",                  cal: 127, pro: 5.0,  carb: 20.0, fat: 3.0,  category: "Carbs",      gramsPerServing: 200 },
  { name: "Protein Oats",                    cal: 143, pro: 13.0, carb: 17.0, fat: 2.5,  category: "Carbs",      gramsPerServing: 200 },

  // ── Snacks ─────────────────────────────────────────────────────────────────
  { name: "Peanut Butter Sandwich",          cal: 333, pro: 13.5, carb: 36.0, fat: 15.0, category: "Snacks",     gramsPerPiece: 66,  gramsPerServing: 66 },
  { name: "Avocado Toast",                   cal: 188, pro: 4.0,  carb: 16.0, fat: 12.0, category: "Snacks",     gramsPerPiece: 75,  gramsPerServing: 75 },
  { name: "Makhana (plain)",                 cal: 348, pro: 9.7,  carb: 77.0, fat: 0.1,  category: "Snacks",     gramsPerServing: 25 },
  { name: "Fox Nuts Masala",                 cal: 419, pro: 8.5,  carb: 68.0, fat: 12.5, category: "Snacks",     gramsPerServing: 25 },
  { name: "Dry Roasted Peanuts",             cal: 585, pro: 24.0, carb: 12.0, fat: 49.0, category: "Snacks",     gramsPerServing: 30 },
  { name: "Dry Roasted Almonds",             cal: 601, pro: 21.0, carb: 10.0, fat: 53.0, category: "Snacks",     gramsPerServing: 30 },
  { name: "Mixed Nuts",                      cal: 610, pro: 20.0, carb: 11.0, fat: 54.0, category: "Snacks",     gramsPerServing: 30 },
  { name: "Protein Cookie",                  cal: 424, pro: 25.0, carb: 45.0, fat: 16.0, category: "Snacks",     gramsPerPiece: 60,  gramsPerServing: 60 },
  { name: "Quest Protein Bar",               cal: 332, pro: 35.0, carb: 18.0, fat: 13.3, category: "Snacks",     gramsPerPiece: 60,  gramsPerServing: 60 },
  { name: "RiteBite Max Protein Bar",        cal: 375, pro: 26.7, carb: 40.0, fat: 12.0, category: "Snacks",     gramsPerPiece: 75,  gramsPerServing: 75 },
  { name: "Yoga Bar Protein Bar",            cal: 382, pro: 40.0, carb: 24.0, fat: 14.0, category: "Snacks",     gramsPerPiece: 50,  gramsPerServing: 50 },
  { name: "Dates & Nuts Bar",                cal: 400, pro: 7.5,  carb: 56.5, fat: 16.0, category: "Snacks",     gramsPerPiece: 40,  gramsPerServing: 40 },
  { name: "Peanut Protein Bar",              cal: 420, pro: 30.0, carb: 30.0, fat: 20.0, category: "Snacks",     gramsPerPiece: 50,  gramsPerServing: 50 },

  // ── FastFood ───────────────────────────────────────────────────────────────
  { name: "Chicken Momos",                   cal: 172, pro: 12.0, carb: 22.0, fat: 4.0,  category: "FastFood",   gramsPerPiece: 20,  gramsPerServing: 100 },
  { name: "Veg Momos",                       cal: 146, pro: 4.0,  carb: 28.0, fat: 2.0,  category: "FastFood",   gramsPerPiece: 20,  gramsPerServing: 100 },
  { name: "Steamed Momos",                   cal: 159, pro: 8.0,  carb: 25.0, fat: 3.0,  category: "FastFood",   gramsPerPiece: 20,  gramsPerServing: 100 },
  { name: "Fried Momos",                     cal: 248, pro: 7.0,  carb: 28.0, fat: 12.0, category: "FastFood",   gramsPerPiece: 22,  gramsPerServing: 110 },
  { name: "Paneer Momos",                    cal: 193, pro: 8.5,  carb: 24.0, fat: 7.0,  category: "FastFood",   gramsPerPiece: 20,  gramsPerServing: 100 },
  { name: "Chicken Popcorn",                 cal: 283, pro: 18.0, carb: 19.0, fat: 15.0, category: "FastFood",   gramsPerPiece: 10,  gramsPerServing: 100 },
  { name: "Subway Chicken Sandwich",         cal: 157, pro: 11.5, carb: 21.0, fat: 3.0,  category: "FastFood",   gramsPerPiece: 230, gramsPerServing: 230 },
  { name: "Subway Paneer Sandwich",          cal: 185, pro: 8.5,  carb: 21.0, fat: 7.5,  category: "FastFood",   gramsPerPiece: 230, gramsPerServing: 230 },
  { name: "Burrito Bowl",                    cal: 130, pro: 7.5,  carb: 15.0, fat: 4.5,  category: "FastFood",   gramsPerPiece: 400, gramsPerServing: 400 },
  { name: "Chicken Rice Bowl",               cal: 134, pro: 8.5,  carb: 16.0, fat: 4.0,  category: "FastFood",   gramsPerPiece: 350, gramsPerServing: 350 },

  // ─── Indian Fitness Expansion (50 new foods) ───────────────────────────────
  { name: "Paneer Bhurji (cooked)", cal: 210, pro: 13.0, carb: 4.5, fat: 15.5, category: "Protein", gramsPerServing: 150 },
  { name: "Egg Bhurji (cooked)", cal: 182, pro: 12.5, carb: 3.0, fat: 13.3, category: "Protein", gramsPerServing: 150 },
  { name: "Chicken Keema (cooked)", cal: 172, pro: 22.0, carb: 3.0, fat: 8.0, category: "Protein", gramsPerServing: 150 },
  { name: "Egg White Bhurji (cooked)", cal: 76, pro: 13.0, carb: 2.5, fat: 1.5, category: "Protein", gramsPerServing: 150 },
  { name: "Tofu Bhurji (cooked)", cal: 110, pro: 9.5, carb: 4.0, fat: 6.2, category: "Protein", gramsPerServing: 150 },
  { name: "Soya Granules (prepared)", cal: 118, pro: 16.5, carb: 9.0, fat: 1.8, category: "Protein", gramsPerServing: 150 },
  { name: "Fish Tikka (grilled)", cal: 140, pro: 20.0, carb: 3.0, fat: 5.3, category: "Protein", gramsPerServing: 150 },
  { name: "Mutton Seekh Kebab (cooked)", cal: 220, pro: 18.0, carb: 4.0, fat: 14.6, category: "Protein", gramsPerPiece: 50, gramsPerServing: 100 },
  { name: "Prawn Curry (cooked)", cal: 118, pro: 15.0, carb: 4.5, fat: 4.4, category: "Protein", gramsPerServing: 200 },
  { name: "Tempeh Tikka (cooked)", cal: 210, pro: 18.0, carb: 8.5, fat: 11.5, category: "Protein", gramsPerServing: 150 },
  { name: "Soy Bean Salad (prepared)", cal: 122, pro: 12.0, carb: 8.0, fat: 4.7, category: "Protein", gramsPerServing: 150 },
  { name: "Oats Chilla (cooked)", cal: 166, pro: 6.5, carb: 22.0, fat: 5.8, category: "Indian", gramsPerPiece: 80, gramsPerServing: 160 },
  { name: "Moong Dal Chilla (cooked)", cal: 158, pro: 9.0, carb: 21.0, fat: 4.2, category: "Indian", gramsPerPiece: 80, gramsPerServing: 160 },
  { name: "Paneer Chilla (cooked)", cal: 210, pro: 12.0, carb: 16.0, fat: 10.8, category: "Indian", gramsPerPiece: 100, gramsPerServing: 200 },
  { name: "Vegetable Dalia (cooked)", cal: 92, pro: 3.0, carb: 18.0, fat: 0.9, category: "Carbs", gramsPerServing: 250 },
  { name: "Oats Dosa (cooked)", cal: 182, pro: 5.0, carb: 32.5, fat: 3.6, category: "Indian", gramsPerPiece: 80, gramsPerServing: 160 },
  { name: "Paneer Dosa (cooked)", cal: 236, pro: 10.5, carb: 26.0, fat: 10.0, category: "Indian", gramsPerPiece: 150, gramsPerServing: 150 },
  { name: "Kala Chana Masala (cooked)", cal: 142, pro: 7.5, carb: 22.0, fat: 2.7, category: "Indian", gramsPerServing: 200 },
  { name: "Lobia Curry (cooked)", cal: 130, pro: 7.0, carb: 21.0, fat: 2.0, category: "Indian", gramsPerServing: 200 },
  { name: "Chicken Pulao (cooked)", cal: 165, pro: 12.0, carb: 22.0, fat: 3.2, category: "Indian", gramsPerServing: 250 },
  { name: "Egg Pulao (cooked)", cal: 154, pro: 7.8, carb: 21.0, fat: 4.3, category: "Indian", gramsPerServing: 250 },
  { name: "Soya Pulao (cooked)", cal: 148, pro: 9.5, carb: 22.0, fat: 2.4, category: "Indian", gramsPerServing: 250 },
  { name: "Sambhar (cooked)", cal: 55, pro: 2.2, carb: 9.0, fat: 1.1, category: "Indian", gramsPerServing: 200 },
  { name: "Kadhi Pakora (cooked)", cal: 118, pro: 4.0, carb: 12.5, fat: 5.8, category: "Indian", gramsPerServing: 200 },
  { name: "Palak Corn (cooked)", cal: 88, pro: 3.0, carb: 10.0, fat: 4.0, category: "Indian", gramsPerServing: 200 },
  { name: "Curd Rice (cooked)", cal: 121, pro: 3.8, carb: 21.0, fat: 2.4, category: "Indian", gramsPerServing: 200 },
  { name: "Paneer Do Pyaza (cooked)", cal: 215, pro: 11.5, carb: 8.0, fat: 15.2, category: "Indian", gramsPerServing: 200 },
  { name: "Chicken Do Pyaza (cooked)", cal: 178, pro: 18.5, carb: 6.5, fat: 8.6, category: "Indian", gramsPerServing: 200 },
  { name: "Methi Chicken (cooked)", cal: 162, pro: 19.0, carb: 4.5, fat: 7.6, category: "Indian", gramsPerServing: 200 },
  { name: "Quinoa Khichdi (cooked)", cal: 112, pro: 4.2, carb: 18.0, fat: 2.6, category: "Carbs", gramsPerServing: 250 },
  { name: "Meal Prep Chicken and Rice (cooked)", cal: 148, pro: 16.5, carb: 16.0, fat: 2.0, category: "Protein", gramsPerServing: 350 },
  { name: "Meal Prep Paneer and Quinoa (cooked)", cal: 179, pro: 10.0, carb: 18.0, fat: 7.5, category: "Protein", gramsPerServing: 350 },
  { name: "Brown Rice Chicken Pulao (cooked)", cal: 155, pro: 11.5, carb: 21.0, fat: 2.8, category: "Protein", gramsPerServing: 250 },
  { name: "Egg White Omelette Roll (cooked)", cal: 155, pro: 12.0, carb: 18.5, fat: 3.6, category: "Protein", gramsPerPiece: 150, gramsPerServing: 150 },
  { name: "Chicken Keema Roll (cooked)", cal: 195, pro: 16.5, carb: 21.0, fat: 5.0, category: "Protein", gramsPerPiece: 160, gramsPerServing: 160 },
  { name: "Amul High Protein Curd (ready to eat)", cal: 68, pro: 10.0, carb: 3.6, fat: 1.5, category: "Dairy", gramsPerServing: 150 },
  { name: "Protein Milkshake (ready to drink)", cal: 64, pro: 7.5, carb: 5.0, fat: 1.5, category: "Drinks", gramsPerServing: 200 },
  { name: "Fish Fry Indian Style (cooked)", cal: 185, pro: 18.5, carb: 5.0, fat: 10.1, category: "Protein", gramsPerServing: 150 },
  { name: "Sattu Chilla (cooked)", cal: 172, pro: 9.0, carb: 24.0, fat: 4.4, category: "Indian", gramsPerPiece: 80, gramsPerServing: 160 },
  { name: "Soya Chunk Curry (cooked)", cal: 104, pro: 11.5, carb: 8.5, fat: 2.7, category: "Indian", gramsPerServing: 200 },
  { name: "Egg White Sandwich (cooked)", cal: 135, pro: 12.0, carb: 18.0, fat: 1.7, category: "Protein", gramsPerServing: 150 },
  { name: "Millet Khichdi (cooked)", cal: 98, pro: 3.5, carb: 18.0, fat: 1.3, category: "Indian", gramsPerServing: 250 },
  { name: "Boiled Kala Chana (prepared)", cal: 150, pro: 8.5, carb: 24.5, fat: 2.0, category: "Snacks", gramsPerServing: 150 },
  { name: "Oats Khichdi (cooked)", cal: 85, pro: 3.2, carb: 15.0, fat: 1.3, category: "Carbs", gramsPerServing: 250 },
  { name: "Chicken Keema Paratha (cooked)", cal: 236, pro: 13.0, carb: 28.0, fat: 8.0, category: "Indian", gramsPerPiece: 120, gramsPerServing: 120 },
  { name: "Protein Oats Pancake (cooked)", cal: 168, pro: 15.0, carb: 19.5, fat: 3.3, category: "Snacks", gramsPerServing: 150 },
  { name: "Chicken Seekh Roll (cooked)", cal: 182, pro: 13.5, carb: 18.0, fat: 6.2, category: "Protein", gramsPerPiece: 150, gramsPerServing: 150 },
  { name: "Whey Shake in Skimmed Milk (prepared)", cal: 56, pro: 9.3, carb: 4.1, fat: 0.3, category: "Drinks", gramsPerServing: 280 },
  { name: "Masoor Dal Khichdi (cooked)", cal: 110, pro: 4.5, carb: 20.0, fat: 1.3, category: "Indian", gramsPerServing: 250 },
  { name: "Double Egg White Omelette (cooked)", cal: 78, pro: 8.5, carb: 2.0, fat: 4.0, category: "Protein", gramsPerServing: 100 },
  { name: "Chicken Fried Rice (cooked)", cal: 169, pro: 7, carb: 24, fat: 5, category: "Indian", gramsPerServing: 350 },
  { name: "Veg Fried Rice (cooked)", cal: 152, pro: 3, carb: 26, fat: 4, category: "Indian", gramsPerServing: 350 },
  { name: "Veg Hakka Noodles", cal: 162, pro: 3.5, carb: 28, fat: 4, category: "Indian", gramsPerServing: 300 },
  { name: "Chicken Hakka Noodles", cal: 181, pro: 8, carb: 26, fat: 5, category: "Indian", gramsPerServing: 300 },
  { name: "Chili Chicken", cal: 190, pro: 15, carb: 10, fat: 10, category: "Indian", gramsPerPiece: 30, gramsPerServing: 250 },
  { name: "Chili Paneer", cal: 232, pro: 10, carb: 12, fat: 16, category: "Indian", gramsPerPiece: 25, gramsPerServing: 250 },
  { name: "Veg Manchurian", cal: 152, pro: 2, carb: 18, fat: 8, category: "Indian", gramsPerPiece: 30, gramsPerServing: 250 },
  { name: "Chicken Manchurian", cal: 176, pro: 12, carb: 14, fat: 8, category: "Indian", gramsPerPiece: 30, gramsPerServing: 250 },
  { name: "Chicken Tikka Kebab", cal: 172, pro: 22, carb: 3, fat: 8, category: "Indian", gramsPerPiece: 30, gramsPerServing: 150 },
  { name: "Paneer Tikka Kebab", cal: 202, pro: 13, carb: 6, fat: 14, category: "Indian", gramsPerPiece: 40, gramsPerServing: 150 },
  { name: "Hara Bhara Kebab", cal: 190, pro: 5, carb: 20, fat: 10, category: "Indian", gramsPerPiece: 30, gramsPerServing: 120 },
  { name: "Chicken Fried Momos", cal: 257, pro: 11, carb: 24, fat: 13, category: "FastFood", gramsPerPiece: 20, gramsPerServing: 120 },
  { name: "Lemon Rice (cooked)", cal: 165, pro: 3, carb: 27, fat: 5, category: "Indian", gramsPerServing: 200 },
  { name: "Rava Dosa", cal: 218, pro: 5, carb: 36, fat: 6, category: "Indian", gramsPerPiece: 100, gramsPerServing: 100 },
  { name: "Rava Idli", cal: 160, pro: 4, carb: 27, fat: 4, category: "Indian", gramsPerPiece: 50, gramsPerServing: 100 },
  { name: "Pesarattu", cal: 180, pro: 9, carb: 27, fat: 4, category: "Indian", gramsPerPiece: 100, gramsPerServing: 100 },
  { name: "Appam", cal: 129, pro: 2, carb: 28, fat: 1, category: "Indian", gramsPerPiece: 50, gramsPerServing: 100 },
  { name: "Avial", cal: 107, pro: 2, carb: 9, fat: 7, category: "Indian", gramsPerServing: 150 },
  { name: "Tomato Rice (cooked)", cal: 138, pro: 2, carb: 28, fat: 2, category: "Indian", gramsPerServing: 200 },
  { name: "Coconut Rice (cooked)", cal: 188, pro: 3, carb: 26, fat: 8, category: "Indian", gramsPerServing: 200 },
  { name: "Vegetable Kurma (cooked)", cal: 98, pro: 2, carb: 9, fat: 6, category: "Indian", gramsPerServing: 200 },
  { name: "Machher Jhol (cooked)", cal: 88, pro: 10, carb: 3, fat: 4, category: "Indian", gramsPerServing: 250 },
  { name: "Shorshe Ilish (cooked)", cal: 208, pro: 14, carb: 2, fat: 16, category: "Indian", gramsPerPiece: 100, gramsPerServing: 200 },
  { name: "Chingri Malai Curry (cooked)", cal: 163, pro: 12, carb: 4, fat: 11, category: "Indian", gramsPerServing: 200 },
  { name: "Chholar Dal (cooked)", cal: 144, pro: 7, carb: 20, fat: 4, category: "Indian", gramsPerServing: 200 },
  { name: "Mishti Doi", cal: 140, pro: 4, carb: 22, fat: 4, category: "Dairy", gramsPerServing: 100 },
  { name: "Sandesh", cal: 276, pro: 9, carb: 42, fat: 8, category: "Indian", gramsPerPiece: 40, gramsPerServing: 40 },
  { name: "Muri Ghonto", cal: 137, pro: 11, carb: 12, fat: 5, category: "Indian", gramsPerServing: 150 },
  { name: "Doi Maach (cooked)", cal: 118, pro: 13, carb: 3, fat: 6, category: "Indian", gramsPerServing: 200 },
  { name: "KFC Chicken Strips (India)", cal: 275, pro: 20, carb: 15, fat: 15, category: "FastFood", gramsPerPiece: 47, gramsPerServing: 141 },
  
  // ─── Verification Additions (20 foods + 20 drinks) ───────────────────────
  { name: "Tandoori Roti (plain)", cal: 260, pro: 9, carb: 54, fat: 1.5, category: "Indian", gramsPerPiece: 50, gramsPerServing: 50 },
  { name: "Tandoori Roti (butter)", cal: 300, pro: 8.5, carb: 50, fat: 7, category: "Indian", gramsPerPiece: 55, gramsPerServing: 55 },
  { name: "Mix Veg Curry (cooked)", cal: 95, pro: 2.5, carb: 12, fat: 4.5, category: "Indian", gramsPerServing: 150 },
  { name: "Paneer Paratha (cooked)", cal: 275, pro: 9.5, carb: 38, fat: 9.5, category: "Indian", gramsPerPiece: 100, gramsPerServing: 100 },
  { name: "Jeera Aloo (cooked)", cal: 140, pro: 2, carb: 19, fat: 6.5, category: "Indian", gramsPerServing: 150 },
  { name: "Boiled Soy Chunks (plain)", cal: 105, pro: 15, carb: 9, fat: 0.5, category: "Protein", gramsPerServing: 100 },
  { name: "Egg Biryani (cooked)", cal: 160, pro: 6.5, carb: 23, fat: 5, category: "Indian", gramsPerServing: 300 },
  { name: "Lachha Paratha", cal: 325, pro: 6.5, carb: 48, fat: 12.5, category: "Indian", gramsPerPiece: 80, gramsPerServing: 80 },
  { name: "Kathi Roll (Chicken)", cal: 220, pro: 14, carb: 22, fat: 8.5, category: "FastFood", gramsPerPiece: 180, gramsPerServing: 180 },
  { name: "Kathi Roll (Paneer)", cal: 240, pro: 10, carb: 24, fat: 11.5, category: "FastFood", gramsPerPiece: 180, gramsPerServing: 180 },
  { name: "Soya Chunk Biryani (cooked)", cal: 145, pro: 6.5, carb: 25, fat: 2.5, category: "Indian", gramsPerServing: 300 },
  { name: "Soya Bhurji (cooked)", cal: 135, pro: 12.5, carb: 7.5, fat: 6, category: "Protein", gramsPerServing: 150 },
  { name: "Aloo Tikki Chaat", cal: 180, pro: 3.5, carb: 28, fat: 6, category: "Indian", gramsPerServing: 200 },
  { name: "Samosa Chaat", cal: 210, pro: 4.5, carb: 30, fat: 8.5, category: "Indian", gramsPerServing: 200 },
  { name: "Papdi Chaat", cal: 220, pro: 4, carb: 32, fat: 8.5, category: "Indian", gramsPerServing: 150 },
  { name: "Paneer Bhurji Gravy (cooked)", cal: 185, pro: 8.5, carb: 6.5, fat: 14, category: "Indian", gramsPerServing: 200 },
  { name: "Missi Roti", cal: 270, pro: 11.5, carb: 47, fat: 3.5, category: "Indian", gramsPerPiece: 50, gramsPerServing: 50 },
  { name: "Diet Soda (Coke Zero / Pepsi Black)", cal: 0, pro: 0, carb: 0, fat: 0, category: "Drinks", gramsPerServing: 330 },
  { name: "Ginger Tea (Adrak Wali Chai)", cal: 55, pro: 1.3, carb: 8.5, fat: 1.7, category: "Drinks", gramsPerServing: 150 },
  { name: "Green Tea (plain)", cal: 1, pro: 0.2, carb: 0, fat: 0, category: "Drinks", gramsPerServing: 200 },
  { name: "Filter Coffee (South Indian)", cal: 60, pro: 1.5, carb: 9, fat: 2, category: "Drinks", gramsPerServing: 150 },
  { name: "Cardamom Tea (Elaichi Chai)", cal: 55, pro: 1.3, carb: 8.5, fat: 1.7, category: "Drinks", gramsPerServing: 150 },
  { name: "Lemon Tea (with honey)", cal: 15, pro: 0.1, carb: 3.8, fat: 0, category: "Drinks", gramsPerServing: 150 },
  { name: "Cold Brew Coffee", cal: 2, pro: 0.1, carb: 0.3, fat: 0, category: "Drinks", gramsPerServing: 250 },
  { name: "Lime Soda (Sweet & Salt)", cal: 35, pro: 0.1, carb: 8.5, fat: 0, category: "Drinks", gramsPerServing: 300 },
  { name: "Mango Lassi", cal: 95, pro: 2.5, carb: 16, fat: 2.3, category: "Drinks", gramsPerServing: 250 },
  { name: "Salted Lassi", cal: 32, pro: 1.8, carb: 2.4, fat: 1.7, category: "Drinks", gramsPerServing: 250 },
  { name: "Turmeric Milk (Haldi Doodh)", cal: 62, pro: 3.2, carb: 5.8, fat: 3, category: "Drinks", gramsPerServing: 200 },
  { name: "Jal Jeera", cal: 10, pro: 0.2, carb: 2.2, fat: 0.1, category: "Drinks", gramsPerServing: 250 },
  { name: "Virgin Mojito", cal: 40, pro: 0.1, carb: 10, fat: 0, category: "Drinks", gramsPerServing: 300 },
  { name: "Badam Milk (Indian style)", cal: 90, pro: 3.5, carb: 11, fat: 3.8, category: "Drinks", gramsPerServing: 200 },
  { name: "ORS Electrolyte Drink", cal: 12, pro: 0, carb: 3, fat: 0, category: "Drinks", gramsPerServing: 200 },
  { name: "Aam Panna", cal: 65, pro: 0.4, carb: 16, fat: 0.1, category: "Drinks", gramsPerServing: 250 },
  { name: "Protein Water", cal: 16, pro: 3.8, carb: 0, fat: 0, category: "Drinks", gramsPerServing: 500 },
  { name: "Kahwa (Kashmiri Green Tea)", cal: 12, pro: 0.4, carb: 1, fat: 0.7, category: "Drinks", gramsPerServing: 150 },
  { name: "Kokum Sherbet", cal: 45, pro: 0.1, carb: 11, fat: 0, category: "Drinks", gramsPerServing: 200 },
  { name: "Thandai", cal: 135, pro: 4.5, carb: 18, fat: 5, category: "Drinks", gramsPerServing: 200 },

  // ─── Gym, Dairy, and Beverage Expansion (43 new high-value entries) ──────
  { name: "Chicken Reshmi Kebab", cal: 186, pro: 20, carb: 4, fat: 10, category: "Protein", gramsPerPiece: 25, gramsPerServing: 150 },
  { name: "Chicken Malai Tikka", cal: 209, pro: 18, carb: 5, fat: 13, category: "Protein", gramsPerPiece: 25, gramsPerServing: 150 },
  { name: "Paneer Tikka Masala (cooked)", cal: 220, pro: 10, carb: 9, fat: 16, category: "Indian", gramsPerServing: 200 },
  { name: "Whey Protein Isolate", cal: 369, pro: 90, carb: 1, fat: 0.5, category: "Protein", gramsPerServing: 30 },
  { name: "Tofu Stir Fry", cal: 98, pro: 6, carb: 5, fat: 6, category: "Protein", gramsPerServing: 200 },
  { name: "Chicken Hariyali Tikka", cal: 168, pro: 22, carb: 3, fat: 7.5, category: "Protein", gramsPerPiece: 25, gramsPerServing: 150 },
  { name: "Chicken Achari Tikka", cal: 174, pro: 22, carb: 3.5, fat: 8, category: "Protein", gramsPerPiece: 25, gramsPerServing: 150 },
  { name: "Sprouted Moong Salad", cal: 77, pro: 6, carb: 12, fat: 0.5, category: "Vegetables", gramsPerServing: 150 },
  { name: "Tempeh Stir Fry", cal: 156, pro: 14, carb: 7, fat: 8, category: "Protein", gramsPerServing: 150 },
  { name: "Grilled Shrimp / Prawns", cal: 110, pro: 23, carb: 1, fat: 1.5, category: "Protein", gramsPerServing: 120 },
  { name: "Plant Protein Powder", cal: 356, pro: 70, carb: 10, fat: 4, category: "Protein", gramsPerServing: 30 },
  { name: "Egg Salad", cal: 147, pro: 10, carb: 2, fat: 11, category: "Protein", gramsPerServing: 150 },
  { name: "Mutton Keema (cooked)", cal: 196, pro: 18, carb: 4, fat: 12, category: "Indian", gramsPerServing: 150 },
  { name: "Hung Curd (plain)", cal: 115, pro: 9, carb: 4, fat: 7, category: "Dairy", gramsPerServing: 100 },
  { name: "Double Toned Milk", cal: 46, pro: 3.3, carb: 4.8, fat: 1.5, category: "Dairy", gramsPerServing: 240 },
  { name: "Toned Milk (3% fat)", cal: 59, pro: 3.2, carb: 4.7, fat: 3, category: "Dairy", gramsPerServing: 240 },
  { name: "Flavoured Greek Yogurt", cal: 106, pro: 8, carb: 14, fat: 2, category: "Dairy", gramsPerPiece: 120, gramsPerServing: 120 },
  { name: "Buffalo Milk (fresh/pure)", cal: 98, pro: 3.8, carb: 5, fat: 7, category: "Dairy", gramsPerServing: 240 },
  { name: "Amul Cheese Slice", cal: 313, pro: 20, carb: 2, fat: 25, category: "Dairy", gramsPerPiece: 20, gramsPerServing: 20 },
  { name: "Yakult Probiotic Drink", cal: 72, pro: 1.2, carb: 16.6, fat: 0.1, category: "Dairy", gramsPerPiece: 65, gramsPerServing: 65 },
  { name: "Kefir (plain)", cal: 42, pro: 3.2, carb: 4, fat: 1.5, category: "Dairy", gramsPerServing: 240 },
  { name: "Low Fat Curd / Dahi", cal: 45, pro: 4, carb: 5, fat: 1, category: "Dairy", gramsPerServing: 200 },
  { name: "Red Bull Sugar Free", cal: 1, pro: 0.1, carb: 0.1, fat: 0, category: "Drinks", gramsPerPiece: 250, gramsPerServing: 250 },
  { name: "Iced Americano (unsweetened)", cal: 2, pro: 0.1, carb: 0.3, fat: 0, category: "Drinks", gramsPerPiece: 350, gramsPerServing: 350 },
  { name: "Detox Green Juice (celery/cucumber)", cal: 18, pro: 0.8, carb: 3.5, fat: 0.1, category: "Drinks", gramsPerServing: 250 },
  { name: "Matcha Green Tea", cal: 3, pro: 0.4, carb: 0.3, fat: 0, category: "Drinks", gramsPerPiece: 200, gramsPerServing: 200 },
  { name: "Espresso Shot (plain)", cal: 9, pro: 0.1, carb: 1.7, fat: 0.2, category: "Drinks", gramsPerPiece: 30, gramsPerServing: 30 },
  { name: "BCAA Drink (reconstituted)", cal: 4, pro: 1, carb: 0, fat: 0, category: "Drinks", gramsPerPiece: 300, gramsPerServing: 300 },
  { name: "Barley Water (cooked)", cal: 35, pro: 0.4, carb: 8, fat: 0.1, category: "Drinks", gramsPerServing: 250 },
  { name: "Watermelon Juice", cal: 33, pro: 0.6, carb: 7.2, fat: 0.2, category: "Drinks", gramsPerServing: 250 },
  { name: "Pomegranate Juice (fresh)", cal: 56, pro: 0.1, carb: 13.1, fat: 0.3, category: "Drinks", gramsPerServing: 250 },
  { name: "Iced Mocha (unsweetened)", cal: 35, pro: 1.8, carb: 3.2, fat: 1.7, category: "Drinks", gramsPerServing: 300 },
  { name: "Matcha Latte (toned milk, no sugar)", cal: 36, pro: 2, carb: 3, fat: 1.8, category: "Drinks", gramsPerServing: 240 },
  { name: "Cashew Butter", cal: 623, pro: 18.2, carb: 27.6, fat: 48.9, category: "Fats", gramsPerServing: 32 },
  { name: "Walnut Butter", cal: 701, pro: 15, carb: 14, fat: 65, category: "Fats", gramsPerServing: 32 },
  { name: "Soya Chaap Tikka (grilled)", cal: 147, pro: 17.5, carb: 9.2, fat: 4.5, category: "Protein", gramsPerServing: 150 },
  { name: "Soy Milk (chocolate flavored)", cal: 60, pro: 3, carb: 8, fat: 1.8, category: "Dairy", gramsPerServing: 240 },
  { name: "Tahini (sesame paste)", cal: 629, pro: 17, carb: 21, fat: 53, category: "Fats", gramsPerServing: 15 },
  { name: "Kombucha (plain)", cal: 12, pro: 0, carb: 3, fat: 0, category: "Drinks", gramsPerServing: 250 },
  { name: "Skyr (plain/Icelandic yogurt)", cal: 60, pro: 11, carb: 3.5, fat: 0.2, category: "Dairy", gramsPerServing: 150 },
  { name: "Makhana (roasted with ghee)", cal: 429, pro: 8.5, carb: 65, fat: 15, category: "Snacks", gramsPerServing: 25 },
  { name: "Coconut Milk (fresh/pure)", cal: 197, pro: 2, carb: 2.8, fat: 19.8, category: "Dairy", gramsPerServing: 240 },
  { name: "Soya Chaap Curry (cooked)", cal: 131, pro: 10, carb: 8, fat: 6.5, category: "Indian", gramsPerServing: 200 },
];

// ── Recent Foods localStorage helpers ────────────────────────────────────────
const RECENT_FOODS_KEY = "vaelor_recent_foods";
const RECENT_FOODS_MAX = 10;

interface RecentFoodEntry {
  food: NIFood;
  lastQty: number;
  lastUnit: "g" | "kg" | "serving" | "piece";
}

function loadRecentFoods(): RecentFoodEntry[] {
  try {
    const raw = localStorage.getItem(RECENT_FOODS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e: any) =>
      e && e.food &&
      typeof e.food.name === "string" &&
      typeof e.food.cal === "number" &&
      typeof e.food.pro === "number" &&
      typeof e.lastQty === "number" &&
      typeof e.lastUnit === "string"
    );
  } catch {
    return [];
  }
}

function saveRecentFood(food: NIFood, qty: number, unit: "g" | "kg" | "serving" | "piece") {
  try {
    const existing = loadRecentFoods().filter(e => e.food.name !== food.name);
    const updated: RecentFoodEntry[] = [{ food, lastQty: qty, lastUnit: unit }, ...existing].slice(0, RECENT_FOODS_MAX);
    localStorage.setItem(RECENT_FOODS_KEY, JSON.stringify(updated));
  } catch {
    // Non-fatal
  }
}

// g and kg are universal — piece and serving use food-specific values
const UNIT_SCALE_FALLBACK: Record<string, number> = {
  g: 1,
  kg: 1000,
  serving: 150, // fallback only — food.gramsPerServing takes priority
  piece: 100,   // fallback only — food.gramsPerPiece takes priority
};

export function resolveGrams(food: NIFood, qty: number, unit: string): number {
  if (unit === "g")       return qty;
  if (unit === "kg")      return qty * 1000;
  if (unit === "piece")   return qty * (food.gramsPerPiece   ?? 100);
  if (unit === "serving") return qty * (food.gramsPerServing ?? 150);
  return qty * (UNIT_SCALE_FALLBACK[unit] ?? 1);
}

export function calcNI(food: NIFood, qty: number, unit: string) {
  const grams = resolveGrams(food, qty, unit);
  const scale = grams / 100;
  return {
    calories: Math.round(food.cal  * scale),
    protein:  Math.round(food.pro  * scale * 10) / 10,
    carbs:    Math.round(food.carb * scale * 10) / 10,
    fat:      Math.round(food.fat  * scale * 10) / 10,
    grams:    Math.round(grams),
  };
}

export const NISearchBox = React.memo(({
  onSelect,
  niSelected,
  onSearchActiveChange,
  niSearchRef
}: {
  onSelect: (food: NIFood | null) => void;
  niSelected: NIFood | null;
  onSearchActiveChange: (active: boolean) => void;
  niSearchRef: React.RefObject<HTMLDivElement>;
}) => {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Sync query with external selection
  useEffect(() => {
    if (!niSelected) {
      setQuery("");
    } else {
      setQuery(niSelected.name);
    }
  }, [niSelected]);

  // Click outside handling for dropdown
  useEffect(() => {
    function handleClickOutside(e: MouseEvent | TouchEvent) {
      if (niSearchRef.current && !niSearchRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, [niSearchRef]);

  // Notify parent of active search state to hide/show manual entry
  const active = focused || dropdownOpen || !!(query && !niSelected);
  useEffect(() => {
    onSearchActiveChange(active);
  }, [active, onSearchActiveChange]);

  const results = React.useMemo(() => {
    if (!query.trim() || query.length < 2) return [];
    const q = query.toLowerCase().trim();
    const qSingular = q.endsWith("s") && q.length > 3 ? q.slice(0, -1) : q;

    // Standard regex escape helper
    const escapeRegExp = (str: string): string => {
      return str.replace(/[.*+?^${}()|[\\\]]/g, '\\$&');
    };

    // Safe regex test wrapper to prevent any unhandled SyntaxError crash
    const safeTestRegex = (pattern: string, text: string): boolean => {
      try {
        return new RegExp(pattern).test(text);
      } catch (e) {
        return false;
      }
    };

    const queryTokens = q.split(/\s+/).filter(Boolean);

    const matched = NI_DATABASE.filter(f => {
      const nameLower = f.name.toLowerCase();
      if ((q === "egg" || q === "eggs" || qSingular === "egg") && nameLower.includes("veggie")) {
        return false;
      }
      // 1. Check direct phrase match
      if (nameLower.includes(q) || nameLower.includes(qSingular)) {
        return true;
      }
      // 2. Check tokenized match (all search tokens must be present in the food name)
      if (queryTokens.length > 1) {
        return queryTokens.every(token => {
          const tokenSingular = token.endsWith("s") && token.length > 3 ? token.slice(0, -1) : token;
          return nameLower.includes(token) || nameLower.includes(tokenSingular);
        });
      }
      return false;
    });

    const scored = matched.map(f => {
      const nameLower = f.name.toLowerCase();
      const cleanName = nameLower.replace(/\s*\(.*?\)/g, "").trim();
      const cleanNameSingular = cleanName.endsWith("s") && cleanName.length > 3 ? cleanName.slice(0, -1) : cleanName;

      let score = 0;
      const escapedQ = escapeRegExp(q);
      const escapedQSingular = escapeRegExp(qSingular);

      if (cleanName === q || cleanName === qSingular || cleanNameSingular === q || cleanNameSingular === qSingular) {
        score += 100; // Exact Match
      } else if (cleanName.startsWith(q) || cleanName.startsWith(qSingular)) {
        score += 50;  // Word Match (Starts With)
      } else if (
        safeTestRegex(`\\b${escapedQ}\\b`, nameLower) ||
        safeTestRegex(`\\b${escapedQSingular}\\b`, nameLower)
      ) {
        score += 30;  // Full Phrase Word Boundary Match
      } else if (
        safeTestRegex(`\\b${escapedQ}`, nameLower) ||
        safeTestRegex(`\\b${escapedQSingular}`, nameLower)
      ) {
        score += 20;  // Full Phrase Prefix Match
      } else if (
        queryTokens.length > 1 &&
        queryTokens.every(token => {
          const tokenEsc = escapeRegExp(token);
          const tokenSing = token.endsWith("s") && token.length > 3 ? token.slice(0, -1) : token;
          const tokenSingEsc = escapeRegExp(tokenSing);
          return safeTestRegex(`\\b${tokenEsc}`, nameLower) || safeTestRegex(`\\b${tokenSingEsc}`, nameLower);
        })
      ) {
        score += 15;  // Token Word/Prefix Match
      } else {
        score += 10;  // Partial Match
      }

      if ((q === "egg" || q === "eggs" || qSingular === "egg") && (nameLower.includes("eggplant") || nameLower.includes("veggie"))) {
        score -= 40;
      }

      if (["Protein", "Carbs", "Dairy"].includes(f.category)) {
        score += 5;
      }

      score -= nameLower.length * 0.01;

      return { food: f, score };
    });

    scored.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.food.name.localeCompare(b.food.name);
    });

    return scored.map(s => s.food).slice(0, 8);
  }, [query]);

  return (
    <div className="relative" ref={niSearchRef}>
      <div className="relative flex items-center">
        <Search className="absolute left-3 w-3.5 h-3.5 text-zinc-500 pointer-events-none" />
        <input
          type="text"
          value={query}
          placeholder="Search food (e.g. Chicken Breast)"
          onChange={(e) => {
            setQuery(e.target.value);
            if (niSelected) onSelect(null);
            setDropdownOpen(true);
          }}
          onFocus={() => {
            setDropdownOpen(true);
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
            setTimeout(() => {
              if (niSearchRef.current && !niSearchRef.current.contains(document.activeElement)) {
                setDropdownOpen(false);
              }
            }, 150);
          }}
          className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-4 py-3 text-white text-sm outline-none focus:border-amber-500/40 transition-all font-sans placeholder:text-zinc-600"
        />
        {query && (
          <button
            onClick={() => {
              setQuery("");
              onSelect(null);
              setDropdownOpen(false);
            }}
            className="absolute right-3 text-zinc-500 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <AnimatePresence>
        {dropdownOpen && results.length > 0 && !niSelected && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            style={{ willChange: "transform, opacity" }}
            className="absolute left-0 right-0 top-full mt-1.5 z-[100] bg-white border border-zinc-200 rounded-xl overflow-y-auto max-h-[280px] shadow-2xl"
          >
            {results.map((food, i) => (
              <button
                key={i}
                onClick={() => {
                  onSelect(food);
                  setQuery(food.name);
                  setDropdownOpen(false);
                }}
                className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-zinc-100 active:bg-zinc-200 transition-colors text-left border-b border-zinc-100 last:border-b-0"
              >
                <div className="flex flex-col">
                  <span className="text-xs text-black font-medium">{food.name}</span>
                  <span className="text-[10px] text-zinc-600 font-mono">
                    {food.cal} kcal · {food.pro}g P · {food.carb}g C · {food.fat}g F per 100g
                  </span>
                </div>
                <span className="text-[9px] uppercase tracking-wider text-amber-700 bg-amber-100 rounded-full px-2 py-0.5 ml-2 shrink-0">
                  {food.category}
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

NISearchBox.displayName = "NISearchBox";


interface ProgressScreenProps {
  answers: OnboardingAnswers;
  foodLogs: FoodLog[];
  sleepLogs: SleepLog[];
  weightLogs: WeightLog[];
  onAddFoodLog: (log: FoodLog) => void;
  onAddSleepLog: (log: SleepLog) => void;
  onAddWeightLog: (log: WeightLog) => void;
  onDeleteWeightLog: (id: string) => void;
  onDeleteSleepLog: (id: string) => void;
  onDeleteFoodLog: (id: string) => void;
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  biomechanics: any;
}

export function ProgressScreen({ 
  answers, 
  foodLogs, 
  sleepLogs, 
  weightLogs, 
  onAddFoodLog, 
  onAddSleepLog, 
  onAddWeightLog, 
  onDeleteWeightLog, 
  onDeleteSleepLog, 
  onDeleteFoodLog,
  onScroll,
  biomechanics
}: ProgressScreenProps) {
  const [showModal, setShowModal] = useState(false);
  const [showSleepModal, setShowSleepModal] = useState(false);
  const [showWeightModal, setShowWeightModal] = useState(false);
  const [showFoodLog, setShowFoodLog] = useState(false);
  const [showSleepLogSection, setShowSleepLogSection] = useState(false);
  const [showWeightSection, setShowWeightSection] = useState(false);
  const [showWeeklySummary, setShowWeeklySummary] = useState(false);
  const [showSleepList, setShowSleepList] = useState(false);
  
  const foodLogRef = React.useRef<HTMLDivElement>(null);
  const sleepLogRef = React.useRef<HTMLDivElement>(null);
  const weightLogRef = React.useRef<HTMLDivElement>(null);
  const weeklySummaryRef = React.useRef<HTMLDivElement>(null);
  
  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState<number | "">("");
  const [protein, setProtein] = useState<number | "">("");
  const [carbs, setCarbs] = useState<number | "">("");
  const [fats, setFats] = useState<number | "">("");

  // ── Nutritional Intelligence state ────────────────────────────────────────
  const [niSelected, setNiSelected] = useState<NIFood | null>(null);
  const [niQty, setNiQty] = useState<number | string>(100);
  const [niUnit, setNiUnit] = useState<"g" | "kg" | "serving" | "piece">("g");
  const niSearchRef = useReactRef<HTMLDivElement>(null);
  const [niSearchActive, setNiSearchActive] = useState(false);
  const [niSuccessVisible, setNiSuccessVisible] = useState(false);

  // Tracks recent foods from localStorage; refreshed after each successful log
  const [recentFoods, setRecentFoods] = useState<RecentFoodEntry[]>(() => loadRecentFoods());

  // ── Meal Templates state ──────────────────────────────────────────────────
  const [templates, setTemplates] = useState<MealTemplate[]>(() => loadTemplates());
  const [activeTemplate, setActiveTemplate] = useState<MealTemplate | null>(null);
  const [templatePreviewVisible, setTemplatePreviewVisible] = useState(false);
  const [showTemplateBuilder, setShowTemplateBuilder] = useState(false);
  const [chipMenuTemplate, setChipMenuTemplate] = useState<MealTemplate | null>(null);
  const [templateToastVisible, setTemplateToastVisible] = useState(false);
  const [loggingTemplate, setLoggingTemplate] = useState(false);
  const templateToastTimerRef = useReactRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup toast timer on unmount to prevent setState after unmount
  useEffect(() => {
    return () => {
      if (templateToastTimerRef.current) clearTimeout(templateToastTimerRef.current);
    };
  }, []);

  // Ref flag: set to true before loading a recent food to suppress the
  // auto-reset effects that would otherwise overwrite qty/unit.
  const loadingFromRecentRef = useReactRef(false);

  // Automatically reset quantity when unit changes
  useEffect(() => {
    if (loadingFromRecentRef.current) return; // skip — loading from recent food
    if (niUnit === "g") {
      setNiQty(100);
    } else if (niUnit === "piece" || niUnit === "serving") {
      setNiQty(1);
    }
  }, [niUnit]);

  // Reset unit and quantity when selected food changes
  useEffect(() => {
    if (niSelected) {
      if (loadingFromRecentRef.current) {
        loadingFromRecentRef.current = false; // consume the flag
        return;
      }
      setNiUnit("g");
      setNiQty(100);
    }
  }, [niSelected]);

  const niPreview = React.useMemo(() => {
    if (!niSelected) return null;
    const qty = typeof niQty === "string" ? parseFloat(niQty) : niQty;
    if (!qty || isNaN(qty) || qty <= 0) return null;
    return calcNI(niSelected, qty, niUnit);
  }, [niSelected, niQty, niUnit]);

  const handleNiAdd = () => {
    if (niSuccessVisible) return;
    if (!niSelected || !niPreview) return;
    const qty = typeof niQty === "string" ? parseFloat(niQty) : niQty;
    if (!qty || isNaN(qty) || qty <= 0) return;
    const label = `${niSelected.name} (${qty}${niUnit})`;
    onAddFoodLog({
      id: Date.now().toString(),
      name: label,
      calories: niPreview.calories,
      protein: niPreview.protein,
      carbs: niPreview.carbs,
      fats: niPreview.fat,
      timestamp: Date.now()
    });
    // Persist to recent foods before resetting state
    saveRecentFood(niSelected, qty, niUnit);
    setRecentFoods(loadRecentFoods());
    setNiSuccessVisible(true);
    // No auto-close: user chooses "Add Another" or "Done"
  };

  const showTemplateToast = () => {
    if (templateToastTimerRef.current) clearTimeout(templateToastTimerRef.current);
    setTemplateToastVisible(true);
    templateToastTimerRef.current = setTimeout(() => {
      setTemplateToastVisible(false);
    }, 2200);
  };

  const handleLogTemplate = (template: MealTemplate) => {
    // Double-submit guard: first tap wins, second tap is a no-op
    if (loggingTemplate || niSuccessVisible) return;
    setLoggingTemplate(true);
    const sharedTs = Date.now();
    template.items.forEach((item, idx) => {
      const ni = calcNI(item.food, item.qty, item.unit);
      const label = `${item.food.name} (${item.qty}${item.unit})`;
      onAddFoodLog({
        id: `${sharedTs}_${idx}`,
        name: label,
        calories: ni.calories,
        protein: ni.protein,
        carbs: ni.carbs,
        fats: ni.fat,
        timestamp: sharedTs + idx,
      });
      saveRecentFood(item.food, item.qty, item.unit);
    });
    setRecentFoods(loadRecentFoods());
    setLoggingTemplate(false);
    closeModal();
    showTemplateToast();
  };

  const resetNiState = () => {
    setNiSelected(null);
    setNiQty(100);
    setNiUnit("g");
    setNiSearchActive(false);
  };

  /**
   * Centralized modal close — clears all transient template and NI state so
   * the food modal always reopens in a clean base state regardless of which
   * close path the user took (backdrop click, × button, "Done", log template).
   */
  const closeModal = () => {
    setShowModal(false);
    resetNiState();
    setTemplatePreviewVisible(false);
    setActiveTemplate(null);
    setChipMenuTemplate(null);
  };

  // Populate form from a recent food entry without triggering the auto-reset effects
  const handleSelectRecentFood = (entry: RecentFoodEntry) => {
    loadingFromRecentRef.current = true;
    setNiSelected(entry.food);
    setNiUnit(entry.lastUnit);
    setNiQty(entry.lastQty);
  };
  
  const [sleepHours, setSleepHours] = useState<number | "">(8);
  const [sleepMinutes, setSleepMinutes] = useState<number | "">(0);
  const [sleepQuality, setSleepQuality] = useState<'Poor' | 'Fair' | 'Good' | 'Optimal'>('Good');

  const [weightValue, setWeightValue] = useState<number | "">(Math.round(answers.weight) || 75);

  // ── Barcode Scanner state ──────────────────────────────────────────────────
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scannedProduct, setScannedProduct] = useState<OFFProduct | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [productNotFound, setProductNotFound] = useState(false);
  const [scannedQty, setScannedQty] = useState<number | string>(1);
  const [scannedUnit, setScannedUnit] = useState<"g" | "ml" | "serving" | "piece">("serving");
  const html5QrcodeRef = useReactRef<Html5Qrcode | null>(null);
  const activeBarcodeRef = useReactRef<string | null>(null);
  // Holds the AbortController for the current OFF fetch so Cancel can abort it immediately
  const lookupAbortControllerRef = useReactRef<AbortController | null>(null);
  const [lookupTimedOut, setLookupTimedOut] = useState(false);

  // Dynamically scale nutrition values based on entered amount
  const scannedPreview = React.useMemo(() => {
    if (!scannedProduct) return null;
    const parsedQty = typeof scannedQty === "string" ? parseFloat(scannedQty) : scannedQty;
    const qty = isNaN(parsedQty) || parsedQty <= 0 ? 0 : parsedQty;
    const scale = scannedUnit === "g" || scannedUnit === "ml"
      ? qty / 100
      : (qty * scannedProduct.servingSizeGrams) / 100;
      
    return {
      calories: Math.round(scannedProduct.calories * scale),
      protein: Number((scannedProduct.protein * scale).toFixed(1)),
      carbs: Number((scannedProduct.carbs * scale).toFixed(1)),
      fat: Number((scannedProduct.fat * scale).toFixed(1)),
      grams: Math.round(scale * 100)
    };
  }, [scannedProduct, scannedQty, scannedUnit]);

  // Reset quantity automatically when unit changes
  useEffect(() => {
    if (scannedUnit === "g" || scannedUnit === "ml") {
      setScannedQty(100);
    } else if (scannedUnit === "piece" || scannedUnit === "serving") {
      setScannedQty(1);
    }
  }, [scannedUnit]);

  // Manage scanner lifecycle with useEffect to avoid memory leaks, double instances, and race conditions
  useEffect(() => {
    let active = true;
    let scanner: Html5Qrcode | null = null;
    let cleanedUpInstance = false;

    const doCleanup = async (s: Html5Qrcode) => {
      if (cleanedUpInstance) return;
      cleanedUpInstance = true;
      try {
        if ((s as any).isScanning) {
          await s.stop();
        }
        s.clear();
      } catch (e) {
        console.error("Scanner cleanup error:", e);
      }
    };

    const initScanner = async () => {
      if (!isScanning) return;

      // Give React a frame to mount the barcode reader element in the DOM
      const element = document.getElementById("vaelor-barcode-reader");
      if (!element) {
        if (active) setCameraError("Scanner element not found");
        return;
      }

      try {
        scanner = new Html5Qrcode("vaelor-barcode-reader");
        html5QrcodeRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: (width, height) => {
              const size = Math.min(width, height) * 0.75;
              return { width: size, height: size };
            }
          },
          async (decodedText) => {
            if (!active) return;
            active = false;
            // Start lookup immediately so the spinner appears the same frame
            // the scanner closes — eliminates the visible dead-time gap.
            handleBarcodeScanned(decodedText);
            setIsScanning(false);
            // Cleanup runs in parallel; do not await so it never delays the UI.
            if (scanner) {
              doCleanup(scanner).catch(() => {});
            }
            html5QrcodeRef.current = null;
          },
          () => {}
        );

        // If the modal was canceled while start() was in progress/pending
        if (!active) {
          if (scanner) {
            await doCleanup(scanner);
          }
        }
      } catch (err) {
        console.error("Failed to start camera:", err);
        if (active) {
          setCameraError("Camera permission denied or camera not found");
        }
      }
    };

    initScanner();

    // Cleanup on unmount or when scanning ends
    return () => {
      active = false;
      if (scanner) {
        const s = scanner;
        html5QrcodeRef.current = null;
        // Run cleanup asynchronously so we don't block the React render thread
        setTimeout(() => {
          doCleanup(s);
        }, 0);
      }
    };
  }, [isScanning]);

  const handleBarcodeScanned = async (barcode: string) => {
    activeBarcodeRef.current = barcode;
    setIsLookingUp(true);
    setLookupTimedOut(false);
    setProductNotFound(false);
    setScannedProduct(null);
    setScannedQty(1);
    setScannedUnit("serving");

    const cached = getCachedProduct(barcode);
    if (cached) {
      if (activeBarcodeRef.current === barcode) {
        setScannedProduct(cached);
        setIsLookingUp(false);
      }
      return;
    }

    const controller = new AbortController();
    lookupAbortControllerRef.current = controller;
    // Hard 8-second timeout — aborts fetch and shows actionable message
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`,
        { signal: controller.signal }
      );
      if (!response.ok) throw new Error("Network response was not ok");
      const data = await response.json();

      if (activeBarcodeRef.current !== barcode) return; // Stale fetch guard

      const parsed = parseOFFProduct(data);
      if (parsed) {
        setCachedProduct(barcode, parsed);
        setScannedProduct(parsed);
      } else {
        setProductNotFound(true);
      }
    } catch (e) {
      if (activeBarcodeRef.current !== barcode) return;
      if (e instanceof Error && e.name === "AbortError") {
        // Covers both manual Cancel and 8-second hard timeout
        setLookupTimedOut(true);
      } else {
        console.error("Error fetching product details:", e);
        setProductNotFound(true);
      }
    } finally {
      clearTimeout(timeoutId);
      lookupAbortControllerRef.current = null;
      if (activeBarcodeRef.current === barcode) {
        setIsLookingUp(false);
      }
    }
  };

  const [currentTime, setCurrentTime] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (foodLogRef.current && !foodLogRef.current.contains(target)) setShowFoodLog(false);
      if (sleepLogRef.current && !sleepLogRef.current.contains(target)) setShowSleepLogSection(false);
      if (weightLogRef.current && !weightLogRef.current.contains(target)) setShowWeightSection(false);
      if (weeklySummaryRef.current && !weeklySummaryRef.current.contains(target)) setShowWeeklySummary(false);
      
      // Close NI search dropdown is handled internally by NISearchBox
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSave = () => {
    onAddFoodLog({
      id: Date.now().toString(),
      name: mealName || "Custom Meal",
      calories: calories === "" ? 0 : calories,
      protein: protein === "" ? 0 : protein,
      carbs: carbs === "" ? 0 : carbs,
      fats: fats === "" ? 0 : fats,
      timestamp: Date.now()
    });
    setMealName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFats("");
    closeModal();
  };

  const handleSaveSleep = () => {
    const hours = typeof sleepHours === "number" ? sleepHours : 0;
    const minutes = typeof sleepMinutes === "number" ? sleepMinutes : 0;
    const total = (hours * 60) + minutes;
    if (isNaN(total) || total < 30 || total > 960) {
      // Invalid length or NaNs - just close modal and ignore
      setShowSleepModal(false);
      return;
    }
    
    onAddSleepLog({
      id: Date.now().toString(),
      totalMinutes: total,
      quality: sleepQuality,
      timestamp: Date.now()
    });
    setSleepHours(8);
    setSleepMinutes(0);
    setSleepQuality('Good');
    setShowSleepModal(false);
  };

  const handleSaveWeight = () => {
    if (weightValue === "" || isNaN(weightValue) || weightValue < 20 || weightValue > 500) {
      setShowWeightModal(false);
      return;
    }
    onAddWeightLog({
      id: Date.now().toString(),
      weight: weightValue,
      timestamp: Date.now()
    });
    setShowWeightModal(false);
  };

  const metrics = biomechanics;

  if (!metrics) return <div className="flex flex-col h-full bg-[#050505]" />;

  const targetCals = metrics.targetCalories;
  const targetPro = metrics.macros.protein.grams;
  const targetCarbs = metrics.macros.carbs.grams;
  const targetFats = metrics.macros.fats.grams;

  // Filter food logs for today only (4:30 AM reset)
  const todayLogs = foodLogs.filter(log => isSameAdherenceDay(log.timestamp, currentTime));

  const consumedCals = todayLogs.reduce((acc, log) => acc + log.calories, 0);
  const consumedPro = todayLogs.reduce((acc, log) => acc + log.protein, 0);
  const consumedCarbs = todayLogs.reduce((acc, log) => acc + log.carbs, 0);
  const consumedFats = todayLogs.reduce((acc, log) => acc + log.fats, 0);

  const remainingCals = targetCals - consumedCals;
  const calPercent = Math.min(100, Math.round((consumedCals / targetCals) * 100));

  const proPercent = Math.min(100, Math.round((consumedPro / targetPro) * 100));
  const carbPercent = Math.min(100, Math.round((consumedCarbs / targetCarbs) * 100));
  const fatPercent = Math.min(100, Math.round((consumedFats / targetFats) * 100));

  const isOverCals = remainingCals < 0;
  const proteinBarColor = consumedPro > targetPro + 10 ? 'bg-red-500' : consumedPro > targetPro ? 'bg-orange-400' : 'bg-white';
  const carbBarColor = consumedCarbs > targetCarbs + 10 ? 'bg-red-500' : consumedCarbs > targetCarbs ? 'bg-orange-400' : 'bg-sky-400';
  const fatBarColor = consumedFats > targetFats + 10 ? 'bg-red-500' : consumedFats > targetFats ? 'bg-orange-400' : 'bg-indigo-400';

  const formatSleepTime = (mins: number) => {
    if (typeof mins !== 'number' || isNaN(mins)) return "0h 00m";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m < 10 ? '0' : ''}${m}m`;
  };

  const sleepGraphData = React.useMemo(() => {
    let firstLogTs = currentTime;
    if (sleepLogs.length > 0) {
      firstLogTs = Math.min(...sleepLogs.map(l => l.timestamp));
    }

    const startD = getAdherenceDate(firstLogTs);
    startD.setHours(0, 0, 0, 0);

    const currentD = getAdherenceDate(currentTime);
    currentD.setHours(0, 0, 0, 0);

    const msPerDay = 1000 * 60 * 60 * 24;
    const totalDays = Math.round((currentD.getTime() - startD.getTime()) / msPerDay);
    
    // Cycle starts every 7 days. If totalDays is negative (shouldn't happen), default to 0
    const cycleDayIndex = Math.max(0, totalDays) % 7;
    
    const cycleStartD = new Date(currentD.getTime());
    cycleStartD.setDate(cycleStartD.getDate() - cycleDayIndex);

    const arr = [];
    let maxMins = 0;
    let minMins = 9999;
    let hasData = false;
    
    for (let i = 0; i < 7; i++) {
      const dayD = new Date(cycleStartD.getTime());
      dayD.setDate(cycleStartD.getDate() + i);
      const targetDateStr = dayD.toDateString();
      const dayLabel = `Day ${i + 1}`;
      
      arr.push({ dateStr: targetDateStr, minutes: 0, dayOfWeek: dayLabel, isFuture: dayD.getTime() > currentD.getTime() });
    }
    
    sleepLogs.forEach(log => {
      const logDateStr = getAdherenceDateStr(log.timestamp);
      const match = arr.find(a => a.dateStr === logDateStr);
      if (match) {
        match.minutes += log.totalMinutes;
      }
    });

    arr.forEach(d => {
       if (d.minutes > 0) {
          if (d.minutes > maxMins) maxMins = d.minutes;
          if (d.minutes < minMins) minMins = d.minutes;
          hasData = true;
       }
    });

    if (!hasData) {
        maxMins = 480;
        minMins = 0;
    } else {
        let chartMinHours = Math.floor(minMins / 60) - 1;
        if (chartMinHours < 0) chartMinHours = 0;
        let chartMaxHours = Math.ceil(maxMins / 60) + 1;
        
        if (chartMaxHours <= chartMinHours) {
            chartMaxHours = chartMinHours + 2;
        }
        
        minMins = chartMinHours * 60;
        maxMins = chartMaxHours * 60;
    }

    return { arr, maxMins, minMins, hasData };
  }, [sleepLogs, currentTime]);

  const adherence = React.useMemo(() => {
    const todaySleep = sleepLogs.filter(s => isSameAdherenceDay(s.timestamp, currentTime));
    
    const loggedMeals = todayLogs.length > 0;
    const loggedSleep = todaySleep.length > 0;
    const hitProtein = consumedPro >= targetPro * 0.85; // 85% is reasonable
    const hitCalories = consumedCals > 0 && consumedCals <= targetCals * 1.1; // Cap at 10% over
    
    let score = 0;
    if (loggedMeals) score += 25;
    if (loggedSleep) score += 25;
    if (hitProtein) score += 25;
    if (hitCalories) score += 25;
    
    let pace = "Awaiting Data";
    let paceSub = "Log metrics to calculate physiological trajectory.";
    let paceColor = "text-zinc-400";
    
    if (loggedMeals || loggedSleep) {
      if (score >= 75) {
        pace = "Optimal Pace";
        paceSub = hitCalories ? "Energy balance strictly aligned with physique goals." : "Protein synthesis favored, excellent execution.";
        paceColor = "text-emerald-400";
      } else if (score >= 50) {
        pace = "On Track";
        paceSub = "Consistent, prioritize missing targets for acceleration.";
        paceColor = "text-blue-400";
      } else {
        pace = "Execution Deficit";
        paceSub = "Adherence low. Recalibrate daily habits.";
        paceColor = "text-amber-400";
      }
    }
    
    return { loggedMeals, loggedSleep, hitProtein, hitCalories, score, pace, paceSub, paceColor };
  }, [todayLogs, sleepLogs, consumedCals, consumedPro, targetCals, targetPro]);

  const weightGraphData = React.useMemo(() => {
    const arr: { weight: number; dayOfWeek: string }[] = [];
    let minW = 999;
    let maxW = 0;
    let hasData = false;
    
    // Sort logs chronologically to map by entry index
    const sortedLogs = [...weightLogs].sort((a, b) => a.timestamp - b.timestamp);
    
    // Deduplicate by calendar date using a Map — later entries overwrite earlier ones.
    const uniqueWeightsMap = new Map<string, number>();
    sortedLogs.forEach(log => {
      if (log.weight > 0) {
        uniqueWeightsMap.set(getAdherenceDateStr(log.timestamp), log.weight);
      }
    });
    const uniqueWeights = Array.from(uniqueWeightsMap.values());
    
    for (let i = 0; i < 7; i++) {
       const dayLabel = `Week ${i + 1}`;
       if (i < uniqueWeights.length) {
          arr.push({ weight: uniqueWeights[i], dayOfWeek: dayLabel });
          hasData = true;
       } else {
          arr.push({ weight: 0, dayOfWeek: dayLabel });
       }
    }

    arr.forEach(d => {
       if (d.weight > 0) {
           if (d.weight < minW) minW = d.weight;
           if (d.weight > maxW) maxW = d.weight;
       }
    });

    if (!hasData) {
        minW = 0;
        maxW = 0;
    } else {
        let chartMin = Math.floor(minW) - 1;
        let chartMax = Math.ceil(maxW) + 1;
        
        if (chartMax <= chartMin) {
            chartMax = chartMin + 2;
        }
        
        minW = chartMin;
        maxW = chartMax;
    }

    const entriesThisCycle = arr.filter(a => a.weight > 0).length;
    
    return { arr, minW, maxW, hasData, entriesThisCycle };
  }, [weightLogs, currentTime]);

  const calorieGraphData = React.useMemo(() => {
    let firstLogTs = currentTime;
    if (foodLogs.length > 0) {
      firstLogTs = Math.min(...foodLogs.map(l => l.timestamp));
    }

    const startD = getAdherenceDate(firstLogTs);
    startD.setHours(0, 0, 0, 0);

    const currentD = getAdherenceDate(currentTime);
    currentD.setHours(0, 0, 0, 0);

    const msPerDay = 1000 * 60 * 60 * 24;
    const totalDays = Math.round((currentD.getTime() - startD.getTime()) / msPerDay);
    
    // Cycle starts every 7 days. If totalDays is negative (shouldn't happen), default to 0
    const cycleDayIndex = Math.max(0, totalDays) % 7;
    
    const cycleStartD = new Date(currentD.getTime());
    cycleStartD.setDate(cycleStartD.getDate() - cycleDayIndex);

    const arr = [];
    let maxCals = targetCals;
    let totalSurplus = 0;
    
    for (let i = 0; i < 7; i++) {
      const dayD = new Date(cycleStartD.getTime());
      dayD.setDate(cycleStartD.getDate() + i);
      const targetDateStr = dayD.toDateString();
      const displayDate = `Day ${i + 1}`;
      
      arr.push({ dateStr: targetDateStr, calories: 0, displayDate, isFuture: dayD.getTime() > currentD.getTime() });
    }
    
    foodLogs.forEach(log => {
      const logDateStr = getAdherenceDateStr(log.timestamp);
      const match = arr.find(a => a.dateStr === logDateStr);
      if (match) {
        match.calories += log.calories;
      }
    });

    let activeDays = 0;
    arr.forEach(d => {
      if (d.calories > maxCals) maxCals = d.calories;
      if (d.calories > 0) {
        totalSurplus += (d.calories - targetCals);
        activeDays++;
      }
    });

    maxCals = Math.round(maxCals * 1.15); // pad the top

    return { arr, maxCals, avgSurplusDeficit: activeDays > 0 ? totalSurplus / activeDays : 0, activeDays };
  }, [foodLogs, currentTime, targetCals]);

  const projectedWeightChange = React.useMemo(() => {
    if (calorieGraphData.activeDays < 3) return "Insufficient data";
    
    const kgPerWeek = (calorieGraphData.avgSurplusDeficit * 7) / 7700;
    const absChange = formatScore(Math.abs(kgPerWeek));
    
    let text = "";
    if (Math.abs(kgPerWeek) < 0.05) {
      text = "Maintaining current weight";
    } else if (kgPerWeek < 0) {
      text = `Losing ~${absChange} kg/week`;
    } else {
      text = `Gaining ~${absChange} kg/week`;
    }

    if (calorieGraphData.activeDays < 7) {
      return `Preliminary estimate: ${text}`;
    }
    return text;
  }, [calorieGraphData.avgSurplusDeficit, calorieGraphData.activeDays]);

  const hasLoggedWeightThisWeek = React.useMemo(() => {
    if (weightLogs.length === 0) return false;
    
    let firstLogTs = currentTime;
    if (weightLogs.length > 0) {
      firstLogTs = Math.min(...weightLogs.map(l => l.timestamp));
    }

    const startD = getAdherenceDate(firstLogTs);
    startD.setHours(0, 0, 0, 0);

    const currentD = getAdherenceDate(currentTime);
    currentD.setHours(0, 0, 0, 0);

    const msPerDay = 1000 * 60 * 60 * 24;
    const totalDays = Math.round((currentD.getTime() - startD.getTime()) / msPerDay);
    
    const cycleDayIndex = Math.max(0, totalDays) % 7;
    
    const cycleStartD = new Date(currentD.getTime());
    cycleStartD.setDate(cycleStartD.getDate() - cycleDayIndex);
    
    const cycleStartTs = cycleStartD.getTime();
    
    // Check if any weight log is within the current 7-day cycle
    return weightLogs.some(l => {
      const logD = getAdherenceDate(l.timestamp);
      return logD.getTime() >= cycleStartTs;
    });
  }, [weightLogs, currentTime]);

  const hasLoggedSleepToday = React.useMemo(() => {
    return sleepLogs.some(s => isSameAdherenceDay(s.timestamp, currentTime));
  }, [sleepLogs, currentTime]);

  const dashboardBody = React.useMemo(() => (
    <div className="relative z-10 flex flex-col space-y-8 max-w-lg mx-auto w-full pt-4">

        {/* Header */}
        <div className="flex flex-col items-start gap-1">
          <motion.h1 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="text-3xl font-light tracking-tight text-white mb-2"
          >
            Progress & Macros
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="text-sm font-light text-zinc-500 max-w-sm"
          >
            Track your energy balance, macronutrient targets, and execution consistency.
          </motion.p>
        </div>

        {/* NEW SECTION: Goal Pace Indicator */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="flex flex-col border border-white/5 bg-[#0a0a0a]/80 p-5 rounded-2xl relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/[0.02] to-sky-500/[0.02] pointer-events-none" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] uppercase font-sans tracking-[0.2em] text-zinc-500">Biological Trajectory</span>
            <span className={`text-[10px] font-mono tracking-wider ${adherence.paceColor}`}>{adherence.pace}</span>
          </div>
          <p className="text-sm font-light text-zinc-300 leading-relaxed max-w-[90%]">
            {adherence.paceSub}
          </p>
        </motion.div>

        {/* NEW SECTION: Habit Completion Row */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="flex flex-col gap-3"
        >
          <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500">Daily Execution</span>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {[
              { label: "Logged Meals", hit: adherence.loggedMeals },
              { label: "Logged Sleep", hit: adherence.loggedSleep },
              { label: "Protein Goal", hit: adherence.hitProtein },
              { label: "Calorie Target", hit: adherence.hitCalories }
            ].map((habit, i) => (
              <div key={i} className={`flex items-center gap-2 p-3 rounded-xl border ${habit.hit ? 'border-white/10 bg-white/5 text-white' : 'border-white/5 bg-[#0a0a0a] text-zinc-500'}`}>
                <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${habit.hit ? 'bg-emerald-500/20 border-emerald-500/50' : 'bg-transparent border-zinc-700'}`}>
                  {habit.hit && <Check className="w-2.5 h-2.5 text-emerald-400" />}
                </div>
                <span className="text-[10px] font-sans tracking-wide truncate">{habit.label}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* SECTION 1: Daily Energy Status */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="relative rounded-3xl border border-white/10 bg-[#0C0C0C]/80 p-8 overflow-hidden flex flex-col items-center text-center group"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 blur-[80px] rounded-full pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/5">
            <motion.div 
              initial={{ width: 0 }} 
              animate={{ width: `${calPercent}%` }} 
              transition={{ duration: 1.5, ease: "easeOut" }}
              className={`h-full ${isOverCals ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' : 'bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]'}`} 
            />
          </div>

          <span className="text-[10px] uppercase font-sans tracking-[0.2em] text-zinc-500 mb-6 flex items-center gap-1.5">
            <Flame className="w-3 h-3" />
            Energy Balance
          </span>
          
          <div className="flex flex-col items-center justify-center mb-6 relative">
            <div className="text-5xl font-light tracking-tighter text-white flex items-baseline gap-1">
              {consumedCals}
              <span className="text-lg text-zinc-500">/ {targetCals}</span>
            </div>
            <span className="text-xs text-zinc-500 mt-2 font-sans tracking-wide">KCAL CONSUMED</span>
          </div>

          <div className={`px-4 py-1.5 rounded-full border border-white/5 backdrop-blur-sm text-[10px] font-sans tracking-wider uppercase flex items-center gap-1.5 ${isOverCals ? 'bg-red-500/10 text-red-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
            {isOverCals ? (
              <>OVER TARGET BY {Math.abs(remainingCals)} KCAL</>
            ) : (
              <>{remainingCals} KCAL REMAINING</>
            )}
          </div>
        </motion.div>

        {/* SECTION 1.5: 7-Day Calorie Adherence */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.35 }}
          className="flex flex-col gap-4"
        >
          <div className="flex justify-between items-end">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.06] px-4 py-2 text-[10px] font-sans font-semibold uppercase tracking-[0.16em] text-white shadow-[0_0_20px_rgba(255,255,255,0.06)]">
              7-Day Calorie Adherence
            </span>
          </div>
          
          <div className="rounded-[24px] border border-white/5 bg-[#0A0A0A] p-6 overflow-hidden relative group">
            <div className="relative h-40 pt-4 pb-8 flex items-end justify-between space-x-1">
              {/* Chart Coordinate Container */}
              <div className="absolute inset-x-0 bottom-8 top-4 flex items-end justify-between">
                {/* Target Line (properly aligned relative to bars) */}
                <div 
                  className="absolute left-0 right-0 border-t border-dashed border-red-500/0 z-0 pointer-events-none"
                  style={{ bottom: `${(targetCals / calorieGraphData.maxCals) * 100}%` }} 
                >
                  <div className="absolute -top-3.5 left-0 font-sans tracking-widest text-[8px] text-white/50">TARGET {targetCals}</div>
                  <div className="absolute top-0 left-0 right-0 border-t border-dashed border-white/30" />
                </div>
                
                {calorieGraphData.arr.map((day, i) => {
                   const heightPct = Math.min(100, Math.max(2, (day.calories / calorieGraphData.maxCals) * 100));
                   const isOver = day.calories > targetCals + 100;
                   return (
                     <div key={i} className="flex flex-col items-center flex-1 group relative z-10 h-full justify-end">
                        {day.calories > 0 ? (
                           <div 
                             className={`w-full max-w-[12px] rounded-t-sm transition-all duration-500 group-hover:scale-105 opacity-100 relative flex justify-center ${isOver ? 'bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.4)]' : 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.15)]'}`} 
                             style={{ height: `${heightPct}%` }}
                           >
                             <span className="absolute bottom-full mb-1.5 text-[9px] text-white font-sans whitespace-nowrap tracking-tighter">
                               {day.calories}
                             </span>
                           </div>
                        ) : (
                           <div className="w-[12px] h-[2px] bg-white/5 rounded-full" />
                        )}
                        <span className="absolute top-full mt-2 text-[9px] font-sans text-zinc-500 uppercase">{day.displayDate}</span>
                     </div>
                   )
                })}
              </div>
            </div>

            <div className="mt-2 pt-4 border-t border-white/5 flex items-center justify-between">
              <span className="text-[10px] font-sans uppercase tracking-wider text-zinc-500">Projected Trend</span>
              <span className={`font-sans tracking-wide ${projectedWeightChange === 'Insufficient data' ? 'text-sm font-semibold uppercase tracking-[0.12em] text-red-400' : 'text-[11px] text-white'}`}>
                {projectedWeightChange}
              </span>
            </div>
          </div>
        </motion.div>

        {/* SECTION 2: Daily Macro Tracker */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="flex flex-col gap-4"
        >
          <div className="flex justify-between items-end">
            <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.06] px-4 py-2 text-[10px] font-sans font-semibold uppercase tracking-[0.16em] text-white shadow-[0_0_20px_rgba(255,255,255,0.06)]">
              Macro Compliance
            </span>
          </div>
          
          <div className="flex flex-col gap-4">
            {/* Protein */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className="text-xs text-zinc-300 font-medium">Protein</span>
                <span className="text-xs text-zinc-400">
                  <span className="text-white font-medium">{formatScore(consumedPro)}g</span> / {formatScore(targetPro)}g
                </span>
              </div>
              <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden relative">
                <motion.div 
                  initial={{ width: 0 }} 
                  animate={{ width: `${proPercent}%` }} 
                  transition={{ duration: 1, delay: 0.5 }}
                  className={`h-full rounded-full ${proteinBarColor}`} 
                />
              </div>
            </div>

            {/* Carbs */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className="text-xs text-zinc-300 font-medium">Carbs</span>
                <span className="text-xs text-zinc-400">
                  <span className="text-white font-medium">{formatScore(consumedCarbs)}g</span> / {formatScore(targetCarbs)}g
                </span>
              </div>
              <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden relative">
                <motion.div 
                   initial={{ width: 0 }} 
                   animate={{ width: `${carbPercent}%` }} 
                   transition={{ duration: 1, delay: 0.6 }}
                  className={`h-full rounded-full ${carbBarColor}`} 
                />
              </div>
            </div>

            {/* Fats */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center font-sans">
                <span className="text-xs text-zinc-300 font-medium">Fats</span>
                <span className="text-xs text-zinc-400">
                  <span className="text-white font-medium">{formatScore(consumedFats)}g</span> / {formatScore(targetFats)}g
                </span>
              </div>
              <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden relative">
                <motion.div 
                   initial={{ width: 0 }} 
                   animate={{ width: `${fatPercent}%` }} 
                   transition={{ duration: 1, delay: 0.7 }}
                  className={`h-full rounded-full ${fatBarColor}`} 
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* SECTION 3: Food Log Preview */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="mt-2"
        >
          <div ref={foodLogRef} className="border border-white/10 rounded-[24px] overflow-hidden bg-[#0B0B0B]/90 shadow-[0_18px_40px_rgba(0,0,0,0.28),inset_0_1px_rgba(255,255,255,0.06)] relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-400/[0.12] via-sky-400/[0.08] to-cyan-300/[0.10] pointer-events-none" />
            <button 
              onClick={() => setShowFoodLog(!showFoodLog)}
              className="w-full flex justify-between items-center p-5 text-left bg-white/[0.06] hover:bg-white/[0.10] transition-colors duration-200 relative z-10"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] shadow-[0_0_20px_rgba(56,189,248,0.08)]">
                  <Apple className="w-4 h-4 text-sky-300" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs uppercase font-semibold tracking-[0.14em] text-white">Daily Food Log</span>
                  <p className="text-[10px] text-zinc-400 font-sans">{todayLogs.length} entries recorded today</p>
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 text-zinc-300 transition-transform duration-200 ${showFoodLog ? 'rotate-180' : ''}`} />
            </button>
            
            <AnimatePresence>
            {showFoodLog && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="p-4 border-t border-white/10 space-y-4 bg-black/40 relative z-10">
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500">Recorded Meals</span>
                    {todayLogs.length >= 20 && (
                       <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
                         Daily food entry limit reached
                       </span>
                    )}
                  </div>
                  {todayLogs.length < 20 && (
                    <div className="grid grid-cols-2 gap-3 w-full">
                      <button 
                        onClick={(e) => { e.stopPropagation(); setIsScanning(true); }}
                        className="w-full bg-white text-black text-[11px] uppercase font-sans tracking-[0.1em] font-bold flex items-center justify-center gap-2 py-3 rounded-xl transition-all hover:bg-zinc-200 border border-zinc-200"
                      >
                        <Scan className="w-3.5 h-3.5 text-black" />
                        Scan Barcode
                      </button>
                      <button 
                        onClick={(e) => { e.stopPropagation(); setShowModal(true); }}
                        className="w-full bg-white text-black text-[11px] uppercase font-sans tracking-[0.1em] font-bold flex items-center justify-center gap-2 py-3 rounded-xl transition-all hover:bg-zinc-200 border border-zinc-200"
                      >
                        <Plus className="w-3.5 h-3.5 text-black" />
                        Add Item
                      </button>
                    </div>
                  )}
                  
                  <div className="flex flex-col gap-2">
                    {todayLogs.length === 0 ? (
                       <div className="p-8 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex flex-col items-center justify-center text-center space-y-3">
                         <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                           <Apple className="w-5 h-5 text-zinc-600" />
                         </div>
                         <p className="text-xs text-zinc-500 font-light max-w-[200px]">
                           No meals logged today.
                         </p>
                       </div>
                    ) : todayLogs.map((log) => (
                      <div key={log.id} className="p-4 rounded-2xl bg-white/[0.02] border border-white/10 flex items-center justify-between gap-4 hover:bg-white/[0.04] transition-colors relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-r from-sky-400/[0.04] via-transparent to-transparent pointer-events-none" />
                        <div className="flex items-center gap-3 relative z-10 min-w-0">
                          <div className="w-11 h-11 rounded-2xl bg-black/30 border border-white/10 flex items-center justify-center shrink-0">
                            <Apple className="w-4 h-4 text-sky-300" />
                          </div>
                          <div className="flex min-w-0 flex-col gap-1">
                            <span className="text-sm text-white font-medium leading-tight truncate">{log.name}</span>
                            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-500">Logged Entry</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 relative z-10 shrink-0">
                           <div className="flex flex-col items-end gap-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
                             <span className="text-[9px] font-mono uppercase tracking-[0.16em] text-zinc-500">Calories</span>
                             <span className="text-sm font-light text-white">{log.calories} <span className="text-[10px] text-zinc-500 uppercase">kcal</span></span>
                           </div>
                           <button
                             id={`delete-food-${log.id}`}
                             onClick={(e) => { e.stopPropagation(); onDeleteFoodLog(log.id); }}
                             className="text-zinc-600 hover:text-red-400 transition-colors"
                             aria-label={`Delete ${log.name}`}
                           >
                             <Trash2 className="w-3.5 h-3.5" />
                           </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* SECTION 4: Sleep Log Preview */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.7 }}
          className="mt-2"
        >
          <div ref={sleepLogRef} className="border border-white/10 rounded-[24px] overflow-hidden bg-[#0B0B0B]/90 shadow-[0_18px_40px_rgba(0,0,0,0.28),inset_0_1px_rgba(255,255,255,0.06)] relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-400/[0.12] via-violet-400/[0.08] to-fuchsia-300/[0.10] pointer-events-none" />
            <button 
              onClick={() => setShowSleepLogSection(!showSleepLogSection)}
              className="w-full flex justify-between items-center p-5 text-left bg-white/[0.06] hover:bg-white/[0.10] transition-colors duration-200 relative z-10"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] shadow-[0_0_20px_rgba(192,132,252,0.08)]">
                  <Moon className="w-4 h-4 text-purple-300" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs uppercase font-semibold tracking-[0.14em] text-white">Daily Sleep Log</span>
                  <p className="text-[10px] text-zinc-400 font-sans">{sleepLogs.length} entries recorded total</p>
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 text-zinc-300 transition-transform duration-200 ${showSleepLogSection ? 'rotate-180' : ''}`} />
            </button>
            
            <AnimatePresence>
            {showSleepLogSection && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="p-4 border-t border-white/10 space-y-4 bg-black/40 relative z-10">
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500">Recorded Sessions</span>
                    {hasLoggedSleepToday ? (
                       <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
                         Sleep logged for cycle
                       </span>
                    ) : (
                       <button 
                         onClick={(e) => { e.stopPropagation(); setShowSleepModal(true); }}
                         className="text-[10px] uppercase font-sans tracking-[0.1em] text-white flex items-center gap-1 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-full transition-all border border-white/5 disabled:opacity-50"
                       >
                         <Plus className="w-3 h-3" />
                         Add Record
                       </button>
                    )}
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    <div className="flex items-end justify-between gap-1 h-32 pt-8 pb-2 mt-2 mb-4 border-b border-white/5">
                      {sleepGraphData.arr.map((day, i) => {
                         let heightPct = 0;
                         if (day.minutes > 0) {
                             if (sleepGraphData.maxMins === sleepGraphData.minMins) {
                                 heightPct = 50;
                             } else {
                                 const Math_max = Math.max;
                                 const range = sleepGraphData.maxMins - sleepGraphData.minMins;
                                 const ratio = (day.minutes - sleepGraphData.minMins) / range;
                                 heightPct = 10 + Math_max(0, ratio * 90);
                             }
                         }
                         return (
                           <div key={i} className="flex flex-col items-center gap-2 flex-1 group relative">
                             <div className="w-full relative flex items-end justify-center h-24">
                               {day.minutes > 0 ? (
                                  <div 
                                    className="w-full max-w-[12px] bg-gradient-to-t from-purple-500 to-fuchsia-300 rounded-t-sm transition-all duration-500 group-hover:scale-105 opacity-100 shadow-[0_0_15px_rgba(217,70,239,0.7)] relative flex justify-center" 
                                    style={{ height: `${heightPct}%` }}
                                  >
                                    <span className="absolute bottom-full mb-1.5 text-[9px] text-white font-sans whitespace-nowrap tracking-tighter">
                                      {formatSleepTime(day.minutes).replace(' 00m', '')}
                                    </span>
                                  </div>
                               ) : (
                                  <div className="w-[12px] h-[2px] bg-white/5 rounded-full" />
                               )}
                             </div>
                             <span className={`text-[9px] font-sans uppercase ${day.minutes > 0 ? 'text-white font-medium' : 'text-zinc-500'}`}>{day.dayOfWeek}</span>
                           </div>
                         )
                      })}
                    </div>

                    {sleepLogs.length > 0 && (
                      <div className="flex justify-center pb-2">
                        <button 
                          onClick={() => setShowSleepList(!showSleepList)}
                          className="flex items-center gap-1 text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500 hover:text-zinc-300 transition-colors py-1 px-3 rounded-full bg-white/5 hover:bg-white/10 border border-white/5"
                        >
                          <span>{showSleepList ? "Hide Sleep History" : "Show Sleep History"}</span>
                          <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showSleepList ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                    )}

                    <AnimatePresence>
                      {showSleepList && sleepLogs.length > 0 && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: "easeInOut" }}
                          className="overflow-hidden flex flex-col gap-2"
                        >
                          {sleepLogs.slice().reverse().map((log) => (
                            <div key={log.id} className="p-4 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex flex-col gap-2 relative overflow-hidden group">
                              <div className="absolute inset-0 bg-gradient-to-r from-purple-500/[0.015] to-transparent pointer-events-none" />
                              <div className="flex justify-between items-center relative z-10">
                                <div className="flex items-center gap-2">
                                  <Moon className="w-4 h-4 text-purple-400" />
                                  <span className="text-sm text-zinc-200 font-light">{new Date(log.timestamp).toLocaleDateString()}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="text-xs text-zinc-400 font-sans">{formatSleepTime(log.totalMinutes)}</span>
                                  <button onClick={() => onDeleteSleepLog(log.id)} className="text-zinc-600 hover:text-red-400 transition-colors">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                              <div className="flex justify-between items-center relative z-10">
                                <span className="text-[10px] uppercase font-sans tracking-widest text-zinc-500">Quality: {log.quality}</span>
                              </div>
                            </div>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {sleepLogs.length === 0 && (
                      <div className="p-8 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex flex-col items-center justify-center text-center space-y-3">
                        <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                          <Moon className="w-5 h-5 text-zinc-600" />
                        </div>
                        <p className="text-xs text-zinc-500 font-light max-w-[200px]">
                          No sleep records logged.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* NEW SECTION: Weekly Bodyweight Trend */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mt-2"
        >
          <div ref={weightLogRef} className="border border-white/10 rounded-[24px] overflow-hidden bg-[#0B0B0B]/90 shadow-[0_18px_40px_rgba(0,0,0,0.28),inset_0_1px_rgba(255,255,255,0.06)] relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-400/[0.12] via-teal-400/[0.08] to-cyan-300/[0.10] pointer-events-none" />
            <button 
              onClick={() => setShowWeightSection(!showWeightSection)}
              className="w-full flex justify-between items-center p-5 text-left bg-white/[0.06] hover:bg-white/[0.10] transition-colors duration-200 relative z-10"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] shadow-[0_0_20px_rgba(52,211,153,0.08)]">
                  <Scale className="w-4 h-4 text-emerald-300" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs uppercase font-semibold tracking-[0.14em] text-white">Weekly Weight Trend</span>
                  <p className="text-[10px] text-zinc-400 font-sans">{weightGraphData.entriesThisCycle} entries recorded this cycle</p>
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 text-zinc-300 transition-transform duration-200 ${showWeightSection ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>
            {showWeightSection && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden relative z-10"
              >
                <div className="p-4 bg-black/40 backdrop-blur-sm border-t border-white/10">
                  
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500">Recorded Sessions</span>
                    {hasLoggedWeightThisWeek ? (
                       <span className="text-[10px] uppercase font-sans tracking-[0.1em] text-zinc-500 bg-white/5 px-3 py-1.5 rounded-full border border-white/5">
                         Weight logged for cycle
                       </span>
                    ) : (
                       <button 
                         onClick={(e) => { e.stopPropagation(); setShowWeightModal(true); }}
                         className="text-[10px] uppercase font-sans tracking-[0.1em] text-white flex items-center gap-1 bg-white/5 hover:bg-white/10 px-3 py-1.5 rounded-full transition-all border border-white/5 disabled:opacity-50"
                       >
                         <Plus className="w-3 h-3" />
                         Add Record
                       </button>
                    )}
                  </div>
                  
                  <div className="flex flex-col gap-2">
                    <div className="flex items-end justify-between gap-1 h-32 pt-8 pb-2 mt-2 mb-4 border-b border-white/5">
                      {weightGraphData.arr.map((day, i) => {
                         let heightPct = 0;
                         if (day.weight > 0) {
                             if (weightGraphData.maxW === weightGraphData.minW) {
                                 heightPct = 50;
                             } else {
                                 const Math_max = Math.max;
                                 const range = weightGraphData.maxW - weightGraphData.minW;
                                 const ratio = (day.weight - weightGraphData.minW) / range;
                                 heightPct = 10 + Math_max(0, ratio * 90);
                             }
                         }
                         
                         return (
                           <div key={i} className="flex flex-col items-center gap-2 flex-1 group relative">
                             <div className="w-full relative flex items-end justify-center h-24">
                               {day.weight > 0 ? (
                                  <div 
                                    className="w-full max-w-[12px] bg-gradient-to-t from-emerald-500 to-emerald-300 rounded-t-sm transition-all duration-500 group-hover:scale-105 opacity-100 shadow-[0_0_15px_rgba(16,185,129,0.7)] relative flex justify-center" 
                                    style={{ height: `${heightPct}%` }}
                                  >
                                    <span className="absolute bottom-full mb-1.5 text-[9px] text-white font-sans whitespace-nowrap tracking-tighter">
                                      {formatWeight(day.weight)}
                                    </span>
                                  </div>
                               ) : (
                                  <div className="w-[12px] h-[2px] bg-white/5 rounded-full" />
                               )}
                             </div>
                             <span className={`text-[9px] font-sans uppercase ${i === (weightGraphData.entriesThisCycle > 0 ? weightGraphData.entriesThisCycle - 1 : 0) ? 'text-white font-medium' : 'text-zinc-500'}`}>{day.dayOfWeek}</span>
                           </div>
                         )
                      })}
                    </div>

                    {weightLogs.length === 0 ? (
                       <div className="p-8 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex flex-col items-center justify-center text-center space-y-3">
                         <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                           <Scale className="w-5 h-5 text-zinc-600" />
                         </div>
                         <p className="text-xs text-zinc-500 font-light max-w-[200px]">
                           No weight records logged.
                         </p>
                       </div>
                    ) : weightLogs.slice().reverse().map((log) => (
                      <div key={log.id} className="p-4 rounded-[16px] bg-[#0A0A0A] border border-white/5 flex flex-col gap-2 relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/[0.015] to-transparent pointer-events-none" />
                        <div className="flex justify-between items-center relative z-10">
                          <div className="flex items-center gap-2">
                            <Scale className="w-4 h-4 text-emerald-400" />
                            <span className="text-sm text-zinc-200 font-light">{new Date(log.timestamp).toLocaleDateString()}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-zinc-400 font-sans">{formatWeight(log.weight)}</span>
                            <button onClick={() => onDeleteWeightLog(log.id)} className="text-zinc-600 hover:text-red-400 transition-colors">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* NEW SECTION: Weekly Summary Card */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.7 }}
          className="mt-2"
        >
          <div ref={weeklySummaryRef} className="border border-white/10 rounded-[24px] overflow-hidden bg-[#0B0B0B]/90 shadow-[0_18px_40px_rgba(0,0,0,0.28),inset_0_1px_rgba(255,255,255,0.06)] relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-white/[0.10] via-zinc-300/[0.05] to-zinc-500/[0.10] pointer-events-none" />
            <button 
              onClick={() => setShowWeeklySummary(!showWeeklySummary)}
              className="w-full flex justify-between items-center p-5 text-left bg-white/[0.06] hover:bg-white/[0.10] transition-colors duration-200 relative z-10"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.08] shadow-[0_0_20px_rgba(255,255,255,0.06)]">
                  <Activity className="w-4 h-4 text-zinc-200" />
                </div>
                <div className="space-y-1">
                  <span className="text-xs uppercase font-semibold tracking-[0.14em] text-white">7-Day Aggregation</span>
                  <p className="text-[10px] text-zinc-400 font-sans">Performance & Adherence Averages</p>
                </div>
              </div>
              <ChevronDown className={`w-4 h-4 text-zinc-300 transition-transform duration-200 ${showWeeklySummary ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence>
            {showWeeklySummary && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden relative z-10"
              >
                <div className="p-4 bg-black/40 backdrop-blur-sm border-t border-white/10">
                  {sleepLogs.length > 0 || foodLogs.length > 0 || weightLogs.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="p-4 bg-[#0a0a0a] rounded-xl border border-white/5 flex flex-col gap-1">
                        <span className="text-[10px] uppercase font-sans tracking-wider text-zinc-500">Weekly Sleep</span>
                        <span className="text-lg font-light text-white">{sleepLogs.length > 0 ? formatSleepTime(Math.round(sleepLogs.reduce((acc, l) => acc + l.totalMinutes, 0) / Math.max(1, new Set(sleepLogs.map(l => getAdherenceDateStr(l.timestamp))).size))) : 'No Data'}</span>
                      </div>
                      <div className="p-4 bg-[#0a0a0a] rounded-xl border border-white/5 flex flex-col gap-1">
                        <span className="text-[10px] uppercase font-sans tracking-wider text-zinc-500">Energy Int.</span>
                        <span className="text-lg font-light text-white">{foodLogs.length > 0 ? Math.round(foodLogs.reduce((acc, l) => acc + l.calories, 0) / Math.max(1, new Set(foodLogs.map(l => getAdherenceDateStr(l.timestamp))).size)) : 'No Data'} <span className="text-xs text-zinc-500">kcal</span></span>
                      </div>
                      <div className="p-4 bg-[#0a0a0a] rounded-xl border border-white/5 flex flex-col gap-1">
                        <span className="text-[10px] uppercase font-sans tracking-wider text-zinc-500">Protein Syn.</span>
                        <span className="text-lg font-light text-white">{foodLogs.length > 0 ? Math.round(foodLogs.reduce((acc, l) => acc + l.protein, 0) / Math.max(1, new Set(foodLogs.map(l => getAdherenceDateStr(l.timestamp))).size)) : 'No Data'} <span className="text-xs text-zinc-500">g</span></span>
                      </div>
                      <div className="p-4 bg-[#0a0a0a] rounded-xl border border-white/5 flex flex-col gap-1">
                        <span className="text-[10px] uppercase font-sans tracking-wider text-zinc-500">Adherence</span>
                        <span className="text-lg font-light text-white">{adherence.score}%</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center p-6 bg-[#0a0a0a] rounded-xl border border-white/5">
                      <span className="text-xs font-light text-zinc-500 text-center">More data required to generate averages.</span>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </motion.div>

      </div>
  ), [
    answers,
    foodLogs,
    sleepLogs,
    weightLogs,
    onScroll,
    currentTime,
    showWeeklySummary,
    showFoodLog,
    showSleepLogSection,
    showWeightSection,
    showSleepList,
    hasLoggedWeightThisWeek,
    hasLoggedSleepToday,
    adherence,
    onDeleteWeightLog,
    onDeleteSleepLog,
    onDeleteFoodLog
  ]);

  return (
    <div onScroll={onScroll} className="flex flex-col h-full bg-[#050505] text-zinc-100 no-scrollbar relative overflow-y-auto w-full p-6" style={{ paddingBottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }}>
      {dashboardBody}

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={closeModal}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className={`relative w-full max-w-sm bg-[#0C0C0C] border border-white/10 rounded-3xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh] transition-all duration-200 ${
                niSearchActive && !niSelected ? 'min-h-[450px]' : ''
              }`}
            >
              {/* Modal Header */}
              <div className="flex justify-between items-center px-6 pt-6 pb-4 border-b border-white/5 shrink-0">
                <span className="text-sm font-light text-white tracking-wide">Log Food</span>
                <button onClick={closeModal} className="text-zinc-500 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="overflow-y-auto flex flex-col gap-0 flex-1 pb-6">

                {/* ── NUTRITIONAL INTELLIGENCE SECTION ── */}
                <div className="px-6 pt-5 pb-4 flex flex-col gap-4">
                  {/* Section label */}
                  <div className="inline-flex items-center gap-2 bg-gradient-to-r from-zinc-900 to-amber-900/20 border border-amber-500/20 rounded-full px-3 py-1.5 self-start shadow-[0_0_15px_rgba(245,158,11,0.1)]">
                    <Zap className="w-3.5 h-3.5 text-amber-400" />
                    <span className="text-[10px] uppercase font-mono tracking-[0.2em] text-amber-400/90 font-bold drop-shadow-[0_0_8px_rgba(245,158,11,0.5)]">Nutritional Intelligence</span>
                  </div>

                  {/* ── MEAL TEMPLATES ROW — shown when modal is in base state ── */}
                  {!niSelected && !niSearchActive && (
                    <div className="flex flex-col gap-2">
                      <span className="text-[10px] uppercase font-sans tracking-[0.15em] text-zinc-500">My Templates</span>
                      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                        {templates.map((t) => (
                          <div key={t.id} className="flex items-center shrink-0 rounded-xl border border-white/[0.10] bg-white/[0.04] overflow-hidden">
                            <button
                              onClick={() => { setActiveTemplate(t); setTemplatePreviewVisible(true); setChipMenuTemplate(null); }}
                              className="px-3 py-2 text-[11px] text-white font-sans max-w-[130px] truncate hover:text-amber-300 transition-colors"
                            >
                              {t.name}
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); setChipMenuTemplate(chipMenuTemplate?.id === t.id ? null : t); }}
                              className="px-2 py-2 text-zinc-600 hover:text-zinc-300 transition-colors border-l border-white/[0.06] text-[11px] font-bold leading-none"
                              aria-label={`Options for ${t.name}`}
                            >
                              ···
                            </button>
                          </div>
                        ))}
                        <button
                          onClick={() => { setChipMenuTemplate(null); setShowTemplateBuilder(true); }}
                          className="shrink-0 flex items-center gap-1 px-3 py-2 rounded-xl border border-dashed border-white/[0.12] text-[11px] text-zinc-500 hover:text-white hover:border-white/20 transition-all"
                        >
                          <span className="text-base leading-none pb-0.5">+</span>
                          <span>New</span>
                        </button>
                      </div>

                      {/* Chip delete menu — inline popover */}
                      {chipMenuTemplate && (
                        <div className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-red-500/20 bg-red-500/[0.04]">
                          <span className="text-[11px] text-zinc-400 font-sans">
                            Delete <span className="text-white">"{chipMenuTemplate.name}"</span>?
                          </span>
                          <div className="flex gap-2">
                            <button
                              onClick={() => setChipMenuTemplate(null)}
                              className="text-[10px] uppercase tracking-wider text-zinc-500 hover:text-white transition-colors px-2 py-1"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => {
                                const updated = deleteTemplate(chipMenuTemplate.id);
                                setTemplates(updated);
                                setChipMenuTemplate(null);
                              }}
                              className="text-[10px] uppercase tracking-wider text-red-400 hover:text-red-300 transition-colors px-2 py-1"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Recently Logged — shown when recents exist and no food is selected/searching */}
                  {recentFoods.length > 0 && !niSelected && !niSearchActive && (
                    <div className="flex flex-col gap-2">
                      <span className="text-[10px] uppercase font-sans tracking-[0.15em] text-zinc-500">Recently Logged</span>
                      <div className="flex flex-col gap-1.5">
                        {recentFoods.slice(0, 5).map((entry, i) => (
                          <button
                            key={i}
                            onClick={() => handleSelectRecentFood(entry)}
                            className="flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] hover:bg-white/[0.06] hover:border-white/[0.15] transition-all text-left"
                          >
                            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                              <span className="text-xs text-white font-light truncate">{entry.food.name}</span>
                              <span className="text-[10px] text-zinc-500 font-mono">{entry.food.cal} kcal · {entry.food.pro}g P per 100g</span>
                            </div>
                            <span className="text-[10px] text-zinc-500 font-sans ml-3 shrink-0 bg-white/5 px-2 py-1 rounded-lg border border-white/5">
                              {entry.lastQty}{entry.lastUnit}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Search */}
                  <NISearchBox
                    onSelect={setNiSelected}
                    niSelected={niSelected}
                    onSearchActiveChange={setNiSearchActive}
                    niSearchRef={niSearchRef}
                  />

                  {/* Quantity + Unit — only shown when a food is selected */}
                  <AnimatePresence>
                    {niSelected && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={{ duration: 0.22, ease: "easeOut" }}
                        style={{ willChange: "transform, opacity" }}
                        className="flex flex-col gap-3"
                      >
                        {/* Qty + Unit row */}
                        <div className="flex gap-3 items-end">
                          <div className="flex flex-col gap-1 flex-1">
                            <label className="text-[10px] uppercase font-mono tracking-widest text-zinc-500">Quantity</label>
                            <input
                              type="number"
                              step="any"
                              value={niQty}
                              placeholder={
                                niUnit === "g"
                                  ? "Enter grams"
                                  : niUnit === "piece"
                                  ? "Enter pieces"
                                  : "Enter servings"
                              }
                              onChange={(e) => setNiQty(e.target.value)}
                              onFocus={(e) => e.target.select()}
                              onBlur={(e) => {
                                const val = parseFloat(e.target.value);
                                if (isNaN(val) || val < 0) {
                                  setNiQty(niUnit === "g" ? 100 : 1);
                                } else {
                                  setNiQty(val);
                                }
                              }}
                              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-amber-500/40 transition-all font-sans"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <label className="text-[10px] uppercase font-mono tracking-widest text-zinc-500">Unit</label>
                            <div className="flex gap-1">
                              {(["g", "serving", "piece"] as const)
                                .filter((u) => {
                                  if (u === "g") return true;
                                  if (u === "serving") return !!(niSelected?.gramsPerServing && niSelected.gramsPerServing > 0);
                                  if (u === "piece") return !!(niSelected?.gramsPerPiece && niSelected.gramsPerPiece > 0);
                                  return false;
                                })
                                .map((u) => (
                                  <button
                                    key={u}
                                    onClick={() => setNiUnit(u)}
                                    className={`px-2.5 py-2 rounded-lg text-[10px] font-mono uppercase tracking-wide border transition-all ${
                                      niUnit === u
                                        ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                                        : "bg-white/5 border-white/10 text-zinc-500 hover:border-white/20 hover:text-zinc-300"
                                    }`}
                                  >
                                    {u}
                                  </button>
                                ))}
                            </div>
                          </div>
                        </div>

                        {/* Macro preview card */}
                        {niPreview && (
                          <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] p-4 flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] uppercase font-mono tracking-[0.15em] text-amber-400/70">Calculated Nutrition</span>
                              <span className="text-[10px] text-zinc-500 font-mono">{niQty}{niUnit} · ~{niPreview.grams}g</span>
                            </div>
                            <div className="grid grid-cols-4 gap-2">
                              {[
                                { label: "Calories", value: `${Math.round(niPreview.calories)}`, unit: "kcal", color: "text-white" },
                                { label: "Protein", value: `${formatScore(niPreview.protein)}`, unit: "g", color: "text-emerald-400" },
                                { label: "Carbs", value: `${formatScore(niPreview.carbs)}`, unit: "g", color: "text-sky-400" },
                                { label: "Fat", value: `${formatScore(niPreview.fat)}`, unit: "g", color: "text-indigo-400" },
                              ].map((m) => (
                                <div key={m.label} className="flex flex-col items-center gap-0.5 bg-black/30 rounded-xl py-2.5 px-1">
                                  <span className={`text-base font-light leading-none ${m.color}`}>{m.value}</span>
                                  <span className="text-[9px] text-zinc-600 font-mono uppercase">{m.unit}</span>
                                  <span className="text-[8px] text-zinc-600 font-mono uppercase tracking-wider mt-0.5">{m.label}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Add Food button */}
                        <button
                          onClick={handleNiAdd}
                          disabled={!niPreview}
                          className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-600/90 to-orange-600/90 hover:from-amber-500/90 hover:to-orange-500/90 text-white text-xs font-sans uppercase tracking-widest font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed border border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.15)]"
                        >
                          Add Food
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <AnimatePresence>
                  {!niSearchActive && !niSelected && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22, ease: "easeOut" }}
                      style={{ willChange: "transform, opacity" }}
                      className="overflow-visible"
                    >
                      {/* Divider */}
                      <div className="flex items-center gap-4 px-6 py-4">
                        <div className="flex-1 h-[2px] bg-gradient-to-r from-transparent to-white/10" />
                        <span className="text-xs font-bold uppercase font-mono tracking-[0.25em] text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]">or manual entry</span>
                        <div className="flex-1 h-[2px] bg-gradient-to-l from-transparent to-white/10" />
                      </div>

                      {/* ── MANUAL ENTRY SECTION (preserved) ── */}
                      <div className="px-6 pb-6 flex flex-col gap-4">
                  <label className="text-xs text-zinc-400 font-sans uppercase tracking-widest">Food Name</label>
                  <input 
                    type="text" 
                    value={mealName}
                    placeholder="Enter food name"
                    onChange={(e) => setMealName(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition-all font-sans"
                  />

                  <div className="grid grid-cols-2 gap-4">
                     <div>
                       <label className="text-xs text-zinc-400 font-sans uppercase tracking-widest">Calories</label>
                       <NumericInput 
                         min="0"
                         value={calories}
                         placeholder="Calories"
                         onChange={(val) => setCalories(val)}
                         className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition-all font-sans mt-2"
                       />
                     </div>
                     <div>
                       <label className="text-xs text-emerald-400/80 font-sans uppercase tracking-widest">Protein (g)</label>
                       <NumericInput 
                         min="0"
                          allowDecimals={true}
                         value={protein}
                         placeholder="Protein (g)"
                         onChange={(val) => setProtein(val)}
                         className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition-all font-sans mt-2"
                       />
                     </div>
                     <div>
                       <label className="text-xs text-sky-400/80 font-sans uppercase tracking-widest">Carbs (g)</label>
                       <NumericInput 
                         min="0"
                          allowDecimals={true}
                         value={carbs}
                         placeholder="Carbs (g)"
                         onChange={(val) => setCarbs(val)}
                         className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition-all font-sans mt-2"
                       />
                     </div>
                     <div>
                       <label className="text-xs text-indigo-400/80 font-sans uppercase tracking-widest">Fats (g)</label>
                       <NumericInput 
                         min="0"
                          allowDecimals={true}
                         value={fats}
                         placeholder="Fat (g)"
                         onChange={(val) => setFats(val)}
                         className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm outline-none focus:border-white/30 transition-all font-sans mt-2"
                       />
                     </div>
                  </div>

                  <button 
                    onClick={handleSave}
                    className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold"
                  >
                    Save Changes
                  </button>
                </div>
                    </motion.div>
                  )}
                </AnimatePresence>

              </div>{/* end scrollable body */}

              {/* ── TEMPLATE PREVIEW OVERLAY — absolute inset-0 z-50, same pattern as niSuccessVisible ── */}
              <AnimatePresence>
                {templatePreviewVisible && activeTemplate && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 12 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    style={{ willChange: "transform, opacity" }}
                    className="absolute inset-0 z-50 flex flex-col bg-[#0C0C0C] rounded-3xl overflow-hidden"
                  >
                    {/* Preview header */}
                    <div className="flex justify-between items-center px-6 pt-6 pb-4 border-b border-white/5 shrink-0">
                      <span className="text-sm font-light text-white tracking-wide truncate pr-4">{activeTemplate.name}</span>
                      <button
                        onClick={() => { setTemplatePreviewVisible(false); setActiveTemplate(null); }}
                        className="text-zinc-500 hover:text-white transition-colors shrink-0"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Items list */}
                    <div className="overflow-y-auto flex-1 px-6 py-4 flex flex-col gap-2">
                      {activeTemplate.items.map((item, i) => {
                        const ni = calcNI(item.food, item.qty, item.unit);
                        return (
                          <div key={i} className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                              <span className="text-xs text-white font-light truncate">{item.food.name}</span>
                              <span className="text-[10px] text-zinc-500 font-mono">{item.qty}{item.unit}</span>
                            </div>
                            <div className="flex items-center gap-3 ml-3 shrink-0">
                              <span className="text-[10px] text-zinc-400 font-mono">{ni.calories} kcal</span>
                              <span className="text-[10px] text-emerald-400 font-mono">{ni.protein}g P</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Macro totals */}
                    {(() => {
                      const totals = activeTemplate.items.reduce(
                        (acc, item) => {
                          const ni = calcNI(item.food, item.qty, item.unit);
                          return {
                            cal: acc.cal + ni.calories,
                            pro: acc.pro + ni.protein,
                            carb: acc.carb + ni.carbs,
                            fat: acc.fat + ni.fat,
                          };
                        },
                        { cal: 0, pro: 0, carb: 0, fat: 0 }
                      );
                      return (
                        <div className="px-6 py-3 border-t border-white/5 shrink-0">
                          <div className="grid grid-cols-4 gap-2">
                            {[
                              { label: "Cal", value: Math.round(totals.cal), color: "text-white" },
                              { label: "Protein", value: `${Math.round(totals.pro)}g`, color: "text-emerald-400" },
                              { label: "Carbs", value: `${Math.round(totals.carb)}g`, color: "text-sky-400" },
                              { label: "Fat", value: `${Math.round(totals.fat)}g`, color: "text-indigo-400" },
                            ].map((m) => (
                              <div key={m.label} className="flex flex-col items-center gap-0.5 bg-black/30 rounded-xl py-2 px-1">
                                <span className={`text-sm font-light leading-none ${m.color}`}>{m.value}</span>
                                <span className="text-[9px] text-zinc-600 font-mono uppercase">{m.label}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Log Meal CTA */}
                    <div className="px-6 pb-6 pt-3 shrink-0">
                      <button
                        onClick={() => handleLogTemplate(activeTemplate)}
                        disabled={loggingTemplate}
                        className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-600/90 to-orange-600/90 hover:from-amber-500/90 hover:to-orange-500/90 text-white text-xs font-sans uppercase tracking-widest font-semibold transition-all border border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.15)] disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Log Meal · {activeTemplate.items.length} {activeTemplate.items.length === 1 ? "item" : "items"}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {niSuccessVisible && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    style={{ willChange: "transform, opacity" }}
                    className="absolute inset-0 z-50 flex items-center justify-center bg-[#0C0C0C]/95"
                  >
                    <div className="flex flex-col items-center justify-center gap-6 px-8 w-full">
                      <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center border border-emerald-500/50 shadow-[0_0_30px_rgba(16,185,129,0.3)]">
                        <Check className="w-8 h-8 text-emerald-400" />
                      </div>
                      <span className="text-white font-sans text-sm tracking-wide font-medium">Food logged</span>
                      <div className="flex flex-col gap-2.5 w-full max-w-[220px]">
                        <button
                          onClick={() => { setNiSuccessVisible(false); resetNiState(); }}
                          className="w-full py-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.13] text-white text-xs font-sans uppercase tracking-widest font-semibold transition-all border border-white/10"
                        >
                          Add Another
                        </button>
                        <button
                          onClick={() => { setNiSuccessVisible(false); closeModal(); }}
                          className="w-full py-3 rounded-xl bg-emerald-600/80 hover:bg-emerald-500/80 text-white text-xs font-sans uppercase tracking-widest font-semibold transition-all border border-emerald-500/50"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSleepModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowSleepModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className="relative w-full max-w-sm bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col gap-6 group"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/[0.02] to-violet-500/[0.02] pointer-events-none rounded-3xl" />
              <div className="flex justify-between items-center relative z-10">
                <span className="text-sm font-light text-white tracking-wide">Log Sleep</span>
                <button onClick={() => setShowSleepModal(false)} className="text-zinc-500 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                <label className="text-xs text-purple-400/80 font-sans uppercase tracking-widest">Duration</label>
                <div className="flex gap-4">
                  <div className="flex-1 space-y-1">
                    <span className="text-[10px] uppercase font-sans tracking-widest text-zinc-500">Hours</span>
                    <NumericInput 
                      min="0" max="24"
                      value={sleepHours}
                      onChange={(val) => setSleepHours(val)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-light outline-none focus:border-purple-500/30 transition-all font-sans"
                    />
                  </div>
                  <div className="flex-1 space-y-1">
                    <span className="text-[10px] uppercase font-sans tracking-widest text-zinc-500">Minutes</span>
                    <NumericInput 
                      min="0" max="59"
                      value={sleepMinutes}
                      onChange={(val) => setSleepMinutes(val)}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-light outline-none focus:border-purple-500/30 transition-all font-sans"
                    />
                  </div>
                </div>

                <label className="text-xs text-zinc-400 font-sans uppercase tracking-widest mt-2">Quality</label>
                <div className="grid grid-cols-2 gap-2">
                  {['Poor', 'Fair', 'Good', 'Optimal'].map(q => (
                    <button 
                      key={q}
                      onClick={() => setSleepQuality(q as any)}
                      className={`py-2 text-xs font-sans rounded-xl border transition-all ${sleepQuality === q ? 'bg-purple-900/40 text-purple-200 border-purple-500/50' : 'bg-transparent text-zinc-400 border-white/10 hover:border-white/30'}`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              <button 
                onClick={handleSaveSleep}
                className="w-full py-3.5 bg-purple-600/80 hover:bg-purple-500/80 text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold mt-2 relative z-10 border border-purple-500/50"
              >
                Save Record
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Weight Modal */}
      <AnimatePresence>
        {showWeightModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "opacity, backdrop-filter" }}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setShowWeightModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              style={{ willChange: "transform, opacity" }}
              className="relative w-full max-w-sm bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col gap-6 group"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/[0.02] to-teal-500/[0.02] pointer-events-none rounded-3xl" />
              <div className="flex justify-between items-center relative z-10">
                <span className="text-sm font-light text-white tracking-wide">Log Bodyweight</span>
                <button onClick={() => setShowWeightModal(false)} className="text-zinc-500 hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex flex-col gap-4 relative z-10">
                <label className="text-xs text-emerald-400/80 font-sans uppercase tracking-widest">Weight (kg)</label>
                <div className="flex gap-4">
                  <NumericInput 
                    min="20" max="500"
                    allowDecimals={true}
                    value={weightValue}
                    onChange={(val) => setWeightValue(val)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-lg font-light outline-none focus:border-emerald-500/30 transition-all font-sans"
                  />
                </div>
              </div>

              <button 
                onClick={handleSaveWeight}
                className="w-full py-3.5 bg-emerald-600/80 hover:bg-emerald-500/80 text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold mt-2 relative z-10 border border-emerald-500/50"
              >
                Save Record
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Barcode Scanner Viewport Modal */}
      <AnimatePresence>
        {isScanning && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" />
            <div className="relative w-full max-w-sm bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col gap-4 items-center z-10">
              <div className="flex justify-between items-center w-full pb-2 border-b border-white/5">
                <span className="text-sm font-light text-white tracking-wide">Scan Barcode</span>
                <button 
                  onClick={() => setIsScanning(false)}
                  className="text-zinc-500 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Camera feed */}
              <div className="w-full max-w-[280px] aspect-square rounded-2xl border border-white/10 overflow-hidden relative bg-black/60 flex flex-col items-center justify-center">
                {cameraError ? (
                  <div className="p-4 text-center text-xs text-zinc-500">
                    {cameraError}
                  </div>
                ) : (
                  <div id="vaelor-barcode-reader" className="w-full h-full" />
                )}
                <div className="absolute left-0 right-0 h-[2px] bg-red-500/85 shadow-[0_0_10px_rgba(239,68,68,0.85)] animate-pulse top-1/2 pointer-events-none" />
              </div>

              <div className="text-[10px] text-zinc-500 font-sans tracking-wide text-center">
                Align barcode inside the frame to scan
              </div>

              <button 
                onClick={() => setIsScanning(false)}
                className="w-full py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold border border-white/5"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Looking up modal */}
      <AnimatePresence>
        {isLookingUp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
            <div className="relative w-full max-w-xs bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col items-center justify-center gap-5 z-10">
              <div className="w-10 h-10 border-2 border-zinc-700 border-t-blue-500 rounded-full animate-spin" />
              <span className="text-white font-sans text-xs tracking-wider uppercase font-semibold">
                Looking up product...
              </span>
              <button
                onClick={() => {
                  if (lookupAbortControllerRef.current) {
                    lookupAbortControllerRef.current.abort();
                  }
                }}
                className="text-zinc-500 hover:text-zinc-300 text-xs font-sans tracking-widest uppercase transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Lookup timed out / cancelled modal */}
      <AnimatePresence>
        {lookupTimedOut && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setLookupTimedOut(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 15 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="relative w-full max-w-sm bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col gap-5 items-center text-center z-10"
            >
              <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
                <svg className="w-6 h-6 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              </div>
              <div className="flex flex-col gap-1.5">
                <h3 className="text-white text-sm font-semibold tracking-wide">Lookup timed out</h3>
                <p className="text-zinc-500 text-xs font-light leading-relaxed max-w-[200px]">
                  The product database took too long to respond. Try scanning again or enter details manually.
                </p>
              </div>
              <div className="flex flex-col gap-2 w-full mt-1">
                <button
                  onClick={() => { setLookupTimedOut(false); setShowModal(true); }}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold"
                >
                  Manual Entry
                </button>
                <button
                  onClick={() => setLookupTimedOut(false)}
                  className="w-full py-3.5 bg-transparent hover:bg-white/5 text-zinc-400 hover:text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold border border-white/5"
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Product Found modal */}
      <AnimatePresence>
        {scannedProduct && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setScannedProduct(null)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              className="relative w-full max-w-sm bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col gap-6 z-10"
            >
              <div className="flex justify-between items-start gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase font-mono tracking-widest text-zinc-500">Product Scanned</span>
                  <h3 className="text-white text-base font-medium tracking-wide leading-tight">
                    {scannedProduct.name}
                  </h3>
                  <span className="text-[10px] text-zinc-400 font-light mt-0.5">
                    Serving Size: {scannedProduct.servingSizeDisplay} ({scannedProduct.servingSizeGrams}g)
                  </span>
                </div>
                <button 
                  onClick={() => setScannedProduct(null)}
                  className="text-zinc-500 hover:text-white transition-colors shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Nutrition grid or missing message */}
              {scannedProduct.nutritionUnavailable ? (
                <div className="flex items-center justify-center p-6 bg-red-500/[0.03] border border-red-500/10 rounded-2xl">
                  <span className="text-sm font-light text-red-400">Nutrition data unavailable.</span>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 bg-white/[0.02] border border-white/5 rounded-2xl p-4">
                  {[
                    { 
                      label: "Calories", 
                      value: scannedPreview ? Math.round(scannedPreview.calories) : 0, 
                      unit: "kcal", 
                      color: "text-white" 
                    },
                    { 
                      label: "Protein", 
                      value: scannedPreview ? formatScore(scannedPreview.protein) : 0, 
                      unit: "g", 
                      color: "text-emerald-400" 
                    },
                    { 
                      label: "Carbs", 
                      value: scannedPreview ? formatScore(scannedPreview.carbs) : 0, 
                      unit: "g", 
                      color: "text-sky-400" 
                    },
                    { 
                      label: "Fat", 
                      value: scannedPreview ? formatScore(scannedPreview.fat) : 0, 
                      unit: "g", 
                      color: "text-indigo-400" 
                    },
                  ].map((m) => (
                    <div key={m.label} className="flex flex-col items-center gap-0.5 bg-black/30 rounded-xl py-2 px-1">
                      <span className={`text-sm font-light leading-none ${m.color}`}>{m.value}</span>
                      <span className="text-[8px] text-zinc-600 font-mono uppercase mt-1">{m.unit}</span>
                      <span className="text-[8px] text-zinc-500 font-mono uppercase tracking-wider mt-0.5">{m.label}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Quantity and Unit controls */}
              <div className="flex gap-3 items-end">
                <div className="flex flex-col gap-1 flex-1">
                  <label className="text-[10px] uppercase font-mono tracking-widest text-zinc-500">Quantity</label>
                  <input
                    type="number"
                    step="any"
                    value={scannedQty}
                    placeholder={
                      scannedUnit === "g"
                        ? "Enter grams"
                        : scannedUnit === "ml"
                        ? "Enter ml"
                        : scannedUnit === "piece"
                        ? "Enter pieces"
                        : "Enter servings"
                    }
                    onChange={(e) => setScannedQty(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    onBlur={(e) => {
                      const val = parseFloat(e.target.value);
                      if (isNaN(val) || val < 0) {
                        setScannedQty(scannedUnit === "g" || scannedUnit === "ml" ? 100 : 1);
                      } else {
                        setScannedQty(val);
                      }
                    }}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm outline-none focus:border-amber-500/40 transition-all font-sans"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase font-mono tracking-widest text-zinc-500">Unit</label>
                  <div className="flex gap-1">
                    {(["g", "ml", "serving", "piece"] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setScannedUnit(u)}
                        className={`px-2.5 py-2 rounded-lg text-[10px] font-mono uppercase tracking-wide border transition-all ${
                          scannedUnit === u
                            ? "bg-amber-500/20 border-amber-500/50 text-amber-300"
                            : "bg-white/5 border-white/10 text-zinc-500 hover:border-white/20 hover:text-zinc-300"
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 mt-2">
                <button
                  disabled={!!scannedProduct.nutritionUnavailable}
                  onClick={() => {
                    if (scannedProduct.nutritionUnavailable) return;
                    const parsedQty = typeof scannedQty === "string" ? parseFloat(scannedQty) : scannedQty;
                    const qty = isNaN(parsedQty) || parsedQty <= 0 ? 0 : parsedQty;
                    const label = `${scannedProduct.name} (${qty}${scannedUnit})`;

                    onAddFoodLog({
                      id: Date.now().toString(),
                      name: label,
                      calories: scannedPreview ? scannedPreview.calories : 0,
                      protein: scannedPreview ? scannedPreview.protein : 0,
                      carbs: scannedPreview ? scannedPreview.carbs : 0,
                      fats: scannedPreview ? scannedPreview.fat : 0,
                      timestamp: Date.now()
                    });

                    // Save to recent foods — synthesise an NIFood-shaped entry from
                    // the per-100g OFFProduct values so it can be recalled from the
                    // NI search modal. "ml" maps to "g" since the scale is identical.
                    const recentUnit = (scannedUnit === "ml" ? "g" : scannedUnit) as "g" | "kg" | "serving" | "piece";
                    const syntheticNIFood: NIFood = {
                      name: scannedProduct.name,
                      cal: Math.round(scannedProduct.calories),
                      pro: scannedProduct.protein,
                      carb: scannedProduct.carbs,
                      fat: scannedProduct.fat,
                      category: "Barcode",
                      gramsPerServing: scannedProduct.servingSizeGrams > 0
                        ? scannedProduct.servingSizeGrams
                        : undefined,
                    };
                    saveRecentFood(syntheticNIFood, qty, recentUnit);
                    setRecentFoods(loadRecentFoods());

                    setScannedProduct(null);
                  }}
                  className={`w-full py-3.5 text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold ${
                    scannedProduct.nutritionUnavailable
                      ? "bg-zinc-800 text-zinc-500 cursor-not-allowed border border-white/5"
                      : "bg-blue-600 hover:bg-blue-500 text-white"
                  }`}
                >
                  Log Item
                </button>
                <button
                  onClick={() => setScannedProduct(null)}
                  className="w-full py-3.5 bg-transparent hover:bg-white/5 text-zinc-400 hover:text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold border border-white/5"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Product Not Found modal */}
      <AnimatePresence>
        {productNotFound && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setProductNotFound(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: 15 }}
              className="relative w-full max-w-sm bg-[#0C0C0C] border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col gap-6 items-center text-center z-10"
            >
              <div className="w-12 h-12 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20 shadow-[0_0_20px_rgba(239,68,68,0.2)]">
                <X className="w-6 h-6 text-red-500" />
              </div>

              <div className="flex flex-col gap-1">
                <h3 className="text-white text-base font-bold tracking-widest uppercase">
                  Product not found
                </h3>
                <p className="text-zinc-500 text-xs font-light max-w-[200px] leading-relaxed">
                  We couldn't retrieve this item from the barcode database.
                </p>
              </div>

              <div className="flex flex-col gap-2 w-full mt-2">
                <button
                  onClick={() => {
                    setProductNotFound(false);
                    setShowModal(true);
                  }}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold"
                >
                  Manual Entry
                </button>
                <button
                  onClick={() => setProductNotFound(false)}
                  className="w-full py-3.5 bg-transparent hover:bg-white/5 text-zinc-400 hover:text-white text-xs font-sans uppercase tracking-widest rounded-xl transition-all font-semibold border border-white/5"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── TEMPLATE BUILDER — fixed inset-0 z-[60], above food modal ── */}
      <AnimatePresence>
        {showTemplateBuilder && (
          <TemplateBuilderOverlay
            onSave={(template) => {
              const updated = saveTemplate(template);
              setTemplates(updated);
              setShowTemplateBuilder(false);
            }}
            onCancel={() => setShowTemplateBuilder(false)}
          />
        )}
      </AnimatePresence>

      {/* ── MEAL LOGGED TOAST ── */}
      <AnimatePresence>
        {templateToastVisible && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            style={{ willChange: "transform, opacity", bottom: "calc(6rem + env(safe-area-inset-bottom))" }}
            className="fixed left-1/2 -translate-x-1/2 z-[70] flex items-center gap-2 bg-[#1a1a1a] border border-white/10 rounded-full px-5 py-3 shadow-2xl"
          >
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-xs font-sans text-white tracking-wide">Meal Logged</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
