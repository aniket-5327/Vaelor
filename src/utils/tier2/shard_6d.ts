import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 donuts au sucre decongeles",417.0,6.1,44.0,24.0,"Snacks",100.0],["6 donuts chocolat decongeles",468.0,5.9,44.0,29.0,"Snacks",100.0],["6d Nutrition - Protéine Barre",395.0,31.7,36.2,14.8,"Fats & Nuts",60.0]]`);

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
