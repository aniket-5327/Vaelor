import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 quenelles de saumon",107.0,3.4,9.2,6.1,"Carbs",100.0],["6 quenelles de saumon sauce crevettr",147.0,3.9,11.8,9.2,"Protein",100.0],["6 quenelles de volaille sauce madere",145.0,3.6,11.0,9.4,"Protein",100.0],["6 quenelles volaille avec morceaux de champignons",132.0,3.5,11.4,7.7,"Carbs",100.0],["6 quenelles de veau",144.0,3.6,12.0,9.0,"Carbs",100.0]]`);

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
