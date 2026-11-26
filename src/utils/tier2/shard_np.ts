import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["NPA 4PK everything bagels",324.1,10.2,55.6,6.5,"Beverages",100.0],["NPG - Light Soy Sauce",100.0,10.0,0.0,0.0,"Carbs",10.0],["NPG - Dark Soy Sauce",100.0,12.0,0.0,0.0,"Carbs",10.0]]`);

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
