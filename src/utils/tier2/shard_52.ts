import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["52usa - Rice Paper",340.0,1.0,83.0,0.0,"Carbs",100.0],["52USA - Premium Rice Paper",340.0,1.0,83.0,0.0,"Carbs",100.0],["52 USA - Konjac Noodles Spaghetti",6.0,0.0,1.3,0.0,"Beverages",200.0],["52USA - Thai Rice Flour",360.0,7.0,82.0,0.5,"Carbs",100.0],["52 USA - Black Tapioca Pearls",240.0,0.0,60.0,0.0,"Carbs",25.0]]`);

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
