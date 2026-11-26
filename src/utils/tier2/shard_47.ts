import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["47° North - Organic Marple Sirup Amber",271.0,0.0,67.0,0.0,"Carbs",100.0],["47°north - Organic Maple Syrup Amber",271.0,0.0,67.0,0.0,"Carbs",100.0],["47 North - Organic Maple Syrup",271.0,0.0,67.0,0.0,"Snacks",100.0],["47 - Sciroppo d’Acero organico",271.0,0.0,67.0,0.0,"Carbs",100.0],["47°north, 47 North foods, 47° North Foods - Organic Maple Syrup Sehr dunkel",271.0,0.0,67.0,0.0,"Snacks",100.0],["4719 girafe lait 280g",545.0,6.7,54.0,34.0,"Carbs",100.0]]`);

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
