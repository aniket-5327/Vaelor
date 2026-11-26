import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["D - Ketchup Potato Chips",540.0,6.0,54.0,34.0,"Beverages",50.0],["Dksskdi",1.0,1.0,1.0,1.0,"Carbs",100.0],["DK-Deutschland GmbH - Danbo 45 % (Käse)",321.0,23.0,0.1,25.0,"Carbs",100.0]]`);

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
