import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["1 bifteck",115.0,23.0,0.6,2.3,"Carbs",100.0],["1 Bifteck tendre et savoureux",115.0,23.0,0.6,2.3,"Carbs",100.0],["#1 Betteraves",66.7,0.0,13.3,0.0,"Carbs",100.0],["1 Basse Côte",229.0,19.0,0.0,17.0,"Protein",100.0]]`);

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
