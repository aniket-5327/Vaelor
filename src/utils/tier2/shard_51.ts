import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["51% Whole Grain Plain Bagel",276.9,10.8,53.8,1.5,"Beverages",100.0],["5150 - Pre-workout",0.0,0.0,0.0,0.0,"Carbs",14.8],["5:15pm Pistachio Kunafa Cholotate",540.0,5.0,54.5,31.0,"Snacks",100.0],["5 / 1 Cassoulet Christ",108.0,7.6,7.5,4.6,"Carbs",100.0]]`);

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
