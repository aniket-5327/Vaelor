import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Eexcel - Nutrifresh",60.0,3.0,9.0,1.0,"Fats & Nuts",13.5],["Eeizenkeimöl",899.0,0.0,0.0,99.9,"Fats & Nuts",100.0],["Eelavi - Birthday Cake Brownie",387.8,20.4,44.9,16.3,"Carbs",49.0],["Eel River - Chorizo",352.7,12.3,2.6,31.7,"Carbs",113.4],["Eeeka - Hirtenröllchen",236.0,18.0,1.4,17.5,"Carbs",485.0],["E.eleclerc - Eco+",364.0,28.0,0.5,28.0,"Dairy",100.0]]`);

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
