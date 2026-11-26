import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3 ore senza fame",485.0,2.0,43.5,28.3,"Carbs",100.0],["3 olive fougasse bread",268.0,7.1,44.6,6.2,"Beverages",56.0],["3 Ore Senza Fame Arancia Bio",477.0,10.0,51.0,24.0,"Carbs",100.0],["3ore senza fame",444.0,15.0,41.0,23.0,"Carbs",100.0]]`);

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
