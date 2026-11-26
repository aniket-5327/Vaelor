import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["México lindo - Black Hot Sauce &quot;Capitan Gourmet&quot;",31.2,1.4,6.4,0.0,"Carbs",100.0],["México Lindo - Salsa de chile Habanero Rojo",0.0,0.0,0.0,0.0,"Carbs",5.0],["Mx3 - Compote de Pomme",154.9,0.6,37.0,0.5,"Beverages",40.0],["Mxennedy - Bagels Classic",276.0,8.7,54.2,2.0,"Beverages",100.0]]`);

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
