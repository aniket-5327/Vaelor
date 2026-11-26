import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Kgrissini",444.0,40.2,3.2,24.0,"Carbs",100.0],["KG CHEDDAR",401.0,24.0,2.0,33.0,"Carbs",100.0],["KGW - Kettle Corn",533.3,6.7,53.3,33.3,"Carbs",15.0],["Kägi - Fret",560.0,6.5,57.0,35.0,"Carbs",100.0]]`);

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
