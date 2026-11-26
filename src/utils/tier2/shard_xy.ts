import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Xyngular - Complete collagen",267.9,80.4,0.0,0.0,"Carbs",11.0],["xy - warheads",344.8,0.0,82.8,0.0,"Carbs",29.0],["XyloSweet",300.0,0.0,100.0,0.0,"Snacks",100.0],["Xylit Dental chewing gum",166.0,0.0,66.0,1.0,"Carbs",100.0],["Xylit Dental Kaugummi",160.0,0.0,68.0,0.0,"Carbs",100.0],["Xylit24",147.0,0.0,61.0,0.0,"Snacks",100.0]]`);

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
