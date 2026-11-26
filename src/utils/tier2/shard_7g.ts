import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["7-grain with sea salt sprouted mash bread crisps, 7-grain with sea salt",381.0,14.3,71.4,4.8,"Beverages",21.0],["7 Grains",355.6,11.1,75.6,2.2,"Carbs",100.0],["7-grain bread",302.0,9.3,55.8,3.5,"Beverages",43.0],["7 grain bread",256.0,9.3,51.2,3.5,"Beverages",43.0],["7 grain loaf",295.0,9.1,52.3,5.7,"Beverages",44.0],["7 grain porridge",371.0,12.2,70.0,2.4,"Carbs",100.0]]`);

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
