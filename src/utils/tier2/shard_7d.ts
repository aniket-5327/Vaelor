import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["7 days - Mini croissants",448.0,6.0,46.0,26.0,"Carbs",100.0],["7D - Mangoes",333.3,2.4,83.3,0.0,"Fruits",42.0],["7D - Dried Mangoes",333.3,2.4,83.3,0.0,"Beverages",42.0],["7 Days - Bagel Chips Sea Salt",464.0,14.3,64.3,17.9,"Snacks",32.0],["7 Days - Croissant Double",413.3,5.3,48.0,24.0,"Snacks",75.0],["7 days - Hazelnut croissant",474.0,7.0,43.0,30.0,"Fats & Nuts",60.0]]`);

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
