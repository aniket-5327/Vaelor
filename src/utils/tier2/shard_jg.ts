import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Jägersauce",35.0,1.3,6.9,0.2,"Carbs",100.0],["Jäger Sauce",29.0,0.7,5.4,0.4,"Carbs",100.0],["Jägersauce mit champignons",17.0,0.6,3.1,0.5,"Carbs",100.0],["J. García Carrión - Salmorejo",87.0,0.6,8.0,5.5,"Carbs",100.0]]`);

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
