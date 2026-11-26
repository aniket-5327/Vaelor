import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["G Zero - Gatorade zero",1.0,0.0,0.2,0.0,"Beverages",591.0],["G Zero,Gatorade - Glacier Cherry Electrolyte Beverage",1.4,0.0,0.3,0.0,"Beverages",710.0],["G Zero,Gatorade - Berry Electrolyte Beverage",0.0,0.0,0.3,0.0,"Beverages",375.0],["G Zero,Gatorade - Cool Blue Electrolyte Beverage",1.3,0.0,0.3,0.0,"Beverages",375.0],["G Zero,Gatorade - Grape Electrolyte Beverage",0.0,0.0,0.3,0.0,"Beverages",375.0]]`);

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
