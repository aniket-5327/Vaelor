import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["J&W Farms - Beet Balsamic Dip",233.3,3.3,6.7,23.3,"Carbs",30.0],["JW Farms - Garlic Chive Dip",233.3,0.0,6.7,23.3,"Carbs",30.0],["J&W Farms - Dill Pickle Dip",233.3,3.3,6.7,23.3,"Carbs",30.0],["J&W Farms - Sweet Heat Dip",233.3,3.3,6.7,23.3,"Snacks",30.0]]`);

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
