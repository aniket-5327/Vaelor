import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Zéro sauce",40.0,0.4,4.7,0.5,"Carbs",350.0],["Zéro protein snack prozis framboise - Prozis - Prozis",355.0,38.0,21.0,12.0,"Protein",35.0],["Zéro protein nachos",393.0,45.0,20.0,11.0,"Protein",25.0]]`);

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
