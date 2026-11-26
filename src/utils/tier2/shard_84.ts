import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["844 JINNY'S DRUMSHANBO BAKERY IT'S A FAMILY THING",366.0,15.5,56.3,7.5,"Carbs",100.0],["846, Origin 846 - Unfiltered Extra Virgin Olive Oil",800.0,0.0,0.0,93.3,"Fats & Nuts",15.0],["846 - Unfiltered Organic Olive Oil",821.0,0.0,0.0,91.0,"Fats & Nuts",15.0],["84 Cuisines - Pahadi taichin Red Beaten Rice",335.0,13.0,71.0,3.1,"Carbs",100.0]]`);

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
