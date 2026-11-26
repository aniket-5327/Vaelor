import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["QFC - Spicy California Roll with Spicy Mayo",174.9,4.0,24.7,6.7,"Carbs",223.0],["QF - Whole wheat bread",130.0,5.0,25.0,1.5,"Carbs",100.0],["Qf - Zacusca",48.0,1.3,7.1,2.3,"Carbs",100.0]]`);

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
