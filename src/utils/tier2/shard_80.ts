import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["80 Whey Essential",327.5,80.0,9.2,1.3,"Protein",100.0],["80% cacao des Îles Salomon",576.0,8.9,39.7,47.6,"Carbs",100.0],["80 Acres Farms - Rockin’ Ranchero Salad Kit",169.8,5.2,12.3,11.8,"Vegetables",212.0],["80 Acres Farms - Feelin’ Gouda",242.7,4.9,24.3,14.6,"Carbs",103.0],["80 acres - Mediterranean salad",119.3,3.7,9.2,7.3,"Vegetables",218.0],["80 acres farm - Zing n zen salad kit",200.0,4.0,13.0,15.0,"Vegetables",100.0],["80 ACRES FARMS - HAIL, CAESAR! SALAD KIT",210.9,6.8,12.9,15.0,"Vegetables",147.0],["80 Acres Farm - Creamy Balsamic",200.0,0.0,20.0,13.3,"Dairy",30.0],["80 Acres Farms - Organic Sesame Ginger Japanese Style Vinaigrette & Marinade",366.7,0.0,10.0,36.7,"Carbs",30.0],["80 Acres Farms - Roasted Garlic Caesar",333.3,3.3,6.7,33.3,"Carbs",30.0],["80 Acres Farms - Organic Roasted Garlic Caesar Vinaigrette",340.9,4.5,4.5,34.1,"Carbs",44.0],["80 lite yogurt",47.0,4.1,9.4,0.0,"Dairy",170.0],["80Million Kimchi - vegan kimchi",35.7,3.6,3.6,0.0,"Carbs",28.0],["80% Lean Ground Beef - Weis Market",258.9,17.9,0.0,20.5,"Protein",112.0],["800G Tomate Entiere Pelee Basilic Caserta",27.0,1.2,4.0,0.4,"Beverages",100.0],["804 soupe",298.0,4.0,58.3,0.8,"Carbs",100.0],["80 feuilletes aperitifs",305.0,6.9,26.0,19.0,"Carbs",100.0],["80 feuilletes apéritifs",305.0,6.9,26.0,19.0,"Carbs",100.0]]`);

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
