import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Fs - Chopped Garlic",100.0,0.0,20.0,0.0,"Carbs",5.0],["FSTN - Natural Chocolate Fasting Electrolytes",178.6,17.9,17.9,0.0,"Snacks",5.6],["FSB - San Francisco Style Sourdough Bread",240.0,8.0,48.0,0.8,"Carbs",50.0],["FSTA SAUMON FUMÉ TR",183.3,20.0,0.0,6.7,"Carbs",100.0],["FS-Greens",17.0,0.8,1.7,0.5,"Beverages",100.0],["FSU Nitrum - Non-Stim Preworkout",300.0,0.0,66.7,0.0,"Carbs",15.0],["Fsef",86.0,6.0,6.3,3.8,"Carbs",100.0],["FSK GmbH - Munster g.U.",330.0,20.0,1.0,27.0,"Carbs",100.0],["Féstillant Pêche de Vignes Sans Alcool",32.0,0.5,7.5,0.5,"Carbs",100.0]]`);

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
