import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["V coquillette",0.0,0.0,0.0,0.0,"Carbs",100.0],["VC (verveine curvuma)",4.0,0.1,1.2,0.1,"Carbs",100.0],["vcgjhuh - Tortilla chips nature drizz",472.0,6.6,64.0,20.0,"Snacks",100.0]]`);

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
