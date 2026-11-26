import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 Varieties Salted Peanuts",566.7,23.3,13.3,53.3,"Fats & Nuts",100.0],["4 Évier Fit - Hydro Clear",346.2,76.9,7.7,0.0,"Carbs",26.0],["4 véritables knack d'Alsace",271.0,13.0,0.9,24.0,"Carbs",100.0],["4 véritables knacks d alsace",270.0,13.0,0.6,24.0,"Carbs",100.0],["4 Vol au vent feuilletés à garnir",508.0,7.3,42.0,33.4,"Beverages",100.0]]`);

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
