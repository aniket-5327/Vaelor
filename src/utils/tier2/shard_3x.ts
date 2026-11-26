import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3x par jour - Boulettes de porc à l asiatique",230.0,13.0,15.0,13.0,"Carbs",140.0],["3xProtein Balls",390.0,23.0,32.0,17.0,"Protein",100.0],["3x Breze",278.0,10.0,51.0,3.1,"Carbs",100.0]]`);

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
