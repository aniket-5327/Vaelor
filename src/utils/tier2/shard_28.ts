import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["28 Days Teatox",0.0,0.0,0.0,0.0,"Beverages",100.0],["28 black - Sour mango-kiwi",48.0,0.0,11.2,0.0,"Beverages",100.0],["28 boulettes natures viande charolaise",229.0,16.0,2.9,17.0,"Carbs",100.0],["28 boulettes goût Ketchup",235.0,16.0,4.5,17.0,"Carbs",100.0]]`);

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
