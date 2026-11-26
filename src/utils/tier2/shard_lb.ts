import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["L.B. Maple Treat - Maple Treat Candies",400.0,0.0,90.0,0.0,"Snacks",100.0],["L B Maple Treat Maple Ice Wine Herbal Tea",1.2,0.0,0.4,0.0,"Beverages",100.0],["LB6 Nature sucré",68.0,2.7,11.0,1.4,"Carbs",100.0],["Lübecker edelmarzipan",486.0,9.8,43.3,28.8,"Carbs",100.0],["LB&C, Lactalis, Sans marque - Léger à tartiner",260.0,0.5,8.3,25.0,"Dairy",100.0],["LB&C - Bocage végétal",522.0,0.0,0.0,58.0,"Beverages",100.0],["LB&C - Tartine doux",495.0,0.0,0.0,55.0,"Carbs",100.0]]`);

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
