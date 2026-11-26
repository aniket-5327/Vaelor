import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Dátiles Medjoul",282.0,2.4,75.0,0.4,"Carbs",100.0],["Dátiles en rama",282.0,2.5,75.0,4.0,"Carbs",100.0],["Dátiles",277.0,1.8,75.0,0.2,"Carbs",100.0],["DTX Drink",0.0,0.0,0.0,0.0,"Beverages",100.0],["Dátiles sin hueso",282.0,2.3,65.5,0.2,"Beverages",100.0],["Détox Scandinave",1.0,0.1,1.0,1.0,"Carbs",100.0],["Dátiles Selkya",322.0,3.2,74.0,0.0,"Beverages",100.0],["Dátiles con bacon",292.0,9.5,37.2,10.7,"Carbs",100.0],["Dátiles confitados sin hueso",306.0,2.0,69.0,0.5,"Beverages",100.0],["Détox Japonaise",1.0,0.1,0.2,0.0,"Carbs",100.0],["Détox brésilienne",1.0,0.1,0.0,0.0,"Carbs",100.0],["Détox Brésilenne",1.0,0.1,0.1,0.1,"Carbs",100.0],["Détox Sud-Africaine",1.0,0.1,0.0,0.0,"Beverages",100.0],["Détox balinaise",3.0,0.0,6.0,0.0,"Carbs",100.0],["DT Pâté Campagne",322.0,8.8,2.7,30.7,"Carbs",100.0],["Détox Fruits Rouges - La Tisanière",4.0,0.5,0.5,0.0,"Beverages",100.0]]`);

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
