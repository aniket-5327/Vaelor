import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Rm - Dried Mango",345.2,2.4,83.3,0.0,"Fruits",42.0],["Römerbraten",275.0,14.0,0.5,24.0,"Carbs",100.0],["Rémi Ramon - Aiguillettes poulet thym citron",97.0,20.0,3.0,1.0,"Carbs",100.0]]`);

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
