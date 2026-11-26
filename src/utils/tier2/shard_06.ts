import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["06038365367 - Cranberry juice",56.0,0.0,13.6,0.0,"Beverages",100.0],["069065009229",18.0,0.6,3.6,1.8,"Carbs",100.0],["0687910005839",0.0,0.0,0.0,0.0,"Beverages",355.0]]`);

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
