import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["JK. DU PREEZ Sparkling Blanc Alkohlfrei",26.0,0.1,6.1,0.1,"Carbs",100.0],["J&k Beef Jersey Prime Rib",285.7,42.9,14.3,7.1,"Protein",28.3],["Jkaoak - Gfluglglsamali",241.0,21.0,1.0,17.0,"Carbs",100.0]]`);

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
