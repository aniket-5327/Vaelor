import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["VDC - Chicken Wings VDC",190.0,15.0,3.0,14.0,"Protein",100.0],["V de Navarra - Queso de oveja madurado Leumbe",402.0,23.0,1.0,34.0,"Dairy",100.0],["Vídeňske mini parecky",273.0,12.8,0.5,24.8,"Carbs",100.0],["Védrenne - Sirop de Fraise",50.0,0.0,12.0,0.0,"Beverages",100.0]]`);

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
