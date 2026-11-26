import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["XL MARSHMALLOW",341.0,4.2,81.0,0.0,"Carbs",100.0],["XL popvolumen - Premium popcorn mais",360.0,10.0,74.0,2.6,"Beverages",100.0],["XL Sausage",188.7,15.1,18.9,11.3,"Carbs",100.0],["XL gingerbread man cookie mix",364.0,4.9,83.9,1.7,"Snacks",100.0]]`);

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
