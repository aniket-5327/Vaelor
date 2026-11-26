import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Pzazz - All Dressed Chip Covered Peanuts",500.0,16.7,40.0,33.3,"Snacks",30.0],["Pzazz - Crunchy Nuts Salt And Vinegar",500.0,16.7,40.0,33.3,"Fats & Nuts",30.0],["PZAZZ Crunchy Nuts",500.0,16.7,40.0,33.3,"Fats & Nuts",100.0],["Pz maestro - Panzani maestro riz rond de camargue 5kg",354.0,6.0,80.0,1.0,"Beverages",100.0],["Pz maestro - PZ RIZ BASM TA 5kg MAESTRO",351.0,8.7,77.0,0.8,"Beverages",100.0],["Pz maestro - PZ RIZ THAI TA 5kg MAESTRO",348.0,7.5,78.0,0.6,"Beverages",100.0],["Pz maestro - Panzani maestro riz parfume thai 2.5kg",348.0,7.5,78.0,0.6,"Beverages",100.0],["Pz maestro - Panzani riz basmati maestro 2,5kg",351.0,8.7,77.0,0.8,"Carbs",100.0]]`);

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
