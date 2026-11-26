import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ijsthee Perziksmaak (Thé Glacé saveur Pêche)",0.0,0.0,0.0,0.0,"Carbs",100.0],["Ijspaleis, Penny - Fürst-Pückler-Art",191.0,3.6,23.0,9.0,"Dairy",100.0],["Ijspaleis, Penny - Bourbon Vanille Eis",188.0,3.6,23.0,8.9,"Dairy",100.0]]`);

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
