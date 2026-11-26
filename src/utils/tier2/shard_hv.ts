import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["HVIDLØG I CHILIOLIE",296.0,3.4,2.6,29.0,"Carbs",100.0],["Hvid chokolade",540.0,3.6,59.0,31.0,"Carbs",100.0],["Hvid chocolate",540.0,6.3,59.0,31.0,"Snacks",100.0],["H-vollmilch",64.0,3.3,4.8,3.5,"Carbs",1000.0],["H-Vollmilch 3,8% Fett laktosefrei",68.0,3.4,4.9,3.9,"Carbs",100.0],["H-Vollmilch Laktosefrei 3,8% Fett",67.0,3.3,4.8,3.8,"Carbs",100.0],["Hvidløgssalami",393.0,19.0,0.5,35.0,"Carbs",5.0],["Hv - Gerookte Kipfilet",130.0,19.0,3.0,4.7,"Carbs",100.0],["Hvitost",315.0,27.0,0.1,23.0,"Carbs",100.0],["Hv - Roasted Porc",242.0,18.5,2.0,17.8,"Carbs",100.0]]`);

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
