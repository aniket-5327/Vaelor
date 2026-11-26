import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Zé Do Espeto - Pao De Alho",408.0,14.0,26.0,28.0,"Carbs",50.0],["'zdlnsxijpnvphfncknce",554.0,7.9,53.0,34.0,"Carbs",100.0],["Zdenka - Sport Sir",330.0,23.0,1.0,26.0,"Carbs",100.0],["z'dežele - Premium klobasa za kuhanje",282.0,18.2,1.3,23.7,"Carbs",25.0],["z’dežele - Pečena Šunka v MR VP",90.0,16.0,2.2,1.8,"Carbs",100.0],["Zádor - Füstölt főtt, kötözött sonka",126.0,16.0,0.2,6.7,"Carbs",100.0]]`);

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
