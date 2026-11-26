import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["X-Gear - Barra De Proteína Sabor Vainilla",264.1,36.2,32.8,4.8,"Carbs",58.0],["X-Gear - Barra de proteína chocolate",264.1,36.2,32.8,4.8,"Beverages",58.0],["X-GEAR - Barra De Proteína Sabor Crema De Cacahuate",268.9,38.2,30.9,5.6,"Protein",55.0],["X-GEAR - Proteína Bebible Sabor Fresa",45.0,7.9,2.0,0.6,"Carbs",330.0]]`);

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
