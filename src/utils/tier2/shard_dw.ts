import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["D - Whole Mushrooms",20.0,1.6,3.2,0.0,"Beverages",125.0],["D - Whole Baby Corn",16.0,0.8,3.2,0.0,"Beverages",125.0],["D - Walnut Halves & Pieces",733.3,16.7,13.3,66.7,"Beverages",30.0],["Dwaraka Organic - Castor Oil",800.0,0.0,0.0,100.0,"Fats & Nuts",5.0],["DWS - Preworkout Blue Raspberry",0.0,0.0,0.0,0.0,"Fruits",8.6],["DWD - Pretzel",270.0,2.0,51.0,6.0,"Carbs",100.0,100.0],["Dwantas HOLIDAY PUNCH - Zoa Energy",2.8,0.0,0.6,0.0,"Carbs",100.0],["Dwan - Sirop de glucose",314.0,0.1,79.0,0.1,"Snacks",100.0]]`);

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
