import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["1 percent Milk",44.0,3.6,5.2,1.0,"Dairy",100.0],["1% partly skimmed milk M.F",44.0,3.6,4.8,10.0,"Dairy",100.0],["1% Partly Skimmed Milk",44.0,3.6,4.8,1.0,"Dairy",100.0]]`);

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
