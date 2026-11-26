import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["R1 Délix - Rainbow Cables",375.0,2.5,85.0,2.5,"Carbs",40.0],["R1 Protein - Whey Protein Isolate",354.8,80.6,6.5,0.0,"Protein",31.0],["R1 WHEY BLEND",393.9,72.7,12.1,4.5,"Protein",100.0]]`);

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
