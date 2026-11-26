import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Nve Stacker 2",0.0,0.0,0.0,0.0,"Carbs",100.0],["Nvisionu - LUX Coffee Gold",294.7,0.0,36.4,13.6,"Beverages",11.0],["Néva - Bagels",160.0,4.0,28.0,4.0,"Carbs",55.0],["Nvidia - M And M Cookie",444.4,5.1,60.6,21.2,"Snacks",99.0],["Núvols zero",128.0,6.5,0.0,9.0,"Carbs",100.0]]`);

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
