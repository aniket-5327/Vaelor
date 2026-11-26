import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["RNF Vanilla whey Isolate",367.6,79.4,8.8,2.9,"Protein",34.0],["Örnu - Skyr vanille",79.0,9.8,9.0,0.3,"Dairy",150.0],["Rántott sajt - tk",278.0,14.0,22.0,15.0,"Carbs",83.0]]`);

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
