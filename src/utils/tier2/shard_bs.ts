import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["BSA - Orange White Craft Beer",17.8,0.4,4.0,0.0,"Beverages",473.0],["B Sides - Jalapeño Flavored Crunch Puffs",428.6,17.9,57.1,16.1,"Carbs",28.0],["B&S - Pépites chocolat noir Grand frais B/S",620.0,20.0,27.0,45.0,"Carbs",15.0],["BSF Nutrition - Haferriegel Choco Croco",441.0,6.3,57.2,19.7,"Fats & Nuts",120.0],["B-spicy - Red Curry Paste",333.3,2.0,26.7,23.3,"Carbs",15.0],["Bsmart",0.0,0.0,0.0,0.0,"Carbs",100.0],["BSN - SYNTHA-6 Ultra Premium Protein Matrix Chocolate Milkshake",404.3,46.8,29.8,10.6,"Protein",47.0],["BSN True Mass 1200 (4.710G)",392.0,15.9,70.0,5.0,"Protein",100.0],["BSN - Protein Crisp Chocolate Crunch",365.4,38.5,42.3,11.5,"Protein",52.0],["BSN - Protein Crisp",327.3,32.7,43.6,10.9,"Protein",55.0],["BSN - SYNTHA-6 ULTRA PREMIUM PROTEIN MATRIX",404.3,46.8,29.8,10.6,"Protein",47.0],["BSN - SYNTHA-6 BLUEBERRY PANCAKE PROTEIN POWDER DRINK MIX",425.5,46.8,34.0,10.6,"Protein",47.0],["BSN - True Mass (2,6 KG) BSN Nutrition Parfum Chocolat",425.0,27.9,51.4,11.2,"Fats & Nuts",100.0],["BSN Pot True Mass Vanille - 2,64KG",430.0,28.5,50.6,11.8,"Carbs",100.0],["BSCI",552.6,7.9,52.6,36.8,"Carbs",100.0],["Bsissa Breakfast Mix",400.0,17.8,64.4,7.8,"Carbs",100.0],["Büsch - Kerniger Bergmann",282.0,8.2,35.0,11.0,"Carbs",75.0],["Bästisar pâtes alimentaires",349.0,12.0,70.0,1.6,"Beverages",100.0],["Bösch Boden Spies, Naturgut, Penny - Bio-Cranberries",334.0,0.6,75.9,1.1,"Beverages",100.0],["Bösch Boden Spies, Naturgut - Bio-Apfelchips",347.9,1.4,77.0,0.7,"Beverages",100.0],["B saveur sève de pin",382.0,0.5,95.5,0.5,"Carbs",100.0],["Bsnc - 150G Cacahuètes aromatisées et grillées à sec",621.0,27.0,10.0,51.0,"Beverages",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => {
  const food: NIFood = {
    name: t[0],
    cal: t[1],
    pro: t[2],
    carb: t[3],
    fat: t[4],
    category: t[5],
    gramsPerServing: t[6]
  };
  if (t[7] !== undefined && t[7] > 0) {
    food.gramsPerPiece = t[7];
  }
  return food;
});
