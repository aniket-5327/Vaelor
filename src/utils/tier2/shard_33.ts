import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["333 Nutrition - Essence",0.0,0.0,0.0,0.0,"Fats & Nuts",14.2],["33 Export,",40.0,0.5,3.7,0.6,"Beverages",100.0],["33 boulettes de boeuf",268.0,16.0,4.5,20.0,"Carbs",100.0]]`);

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
