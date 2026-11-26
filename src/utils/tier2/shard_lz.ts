import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ölz - Super Soft Sandwich",258.0,7.9,47.0,3.7,"Beverages",750.0],["Lízatko s malinovým práškom",348.0,0.0,87.0,0.0,"Snacks",100.0],["Ölz - Mini Schnecken",288.4,5.3,42.1,10.4,"Snacks",100.0]]`);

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
