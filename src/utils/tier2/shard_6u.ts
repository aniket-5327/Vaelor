import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6uova fresche",123.0,12.4,0.5,8.7,"Carbs",100.0],["6 uova XL da galline allevate a yerra",126.0,12.0,0.0,8.7,"Carbs",100.0],["6 unsmoked dry cured back bacon rashers",263.0,32.0,0.7,14.6,"Protein",100.0],["6 œufs de poules",145.0,12.3,0.7,10.3,"Protein",100.0],["6 uova fresche da allevamento a terra",156.0,13.0,1.0,11.1,"Protein",100.0]]`);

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
