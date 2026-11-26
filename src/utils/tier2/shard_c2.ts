import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["C2O - Coconut Water the Original Flavor",20.8,0.0,5.2,0.0,"Beverages",480.0],["C2O - Coconut water",20.8,0.0,5.0,0.0,"Beverages",240.0],["C2O coconut watwer",16.8,0.0,4.4,0.0,"Fats & Nuts",100.0],["C 2 O - Coconut water",16.1,0.0,3.9,0.0,"Beverages",310.0],["C20 - Passionfruit Punch Infusions",22.6,0.3,5.5,0.0,"Fruits",310.0],["C2O - Citrus Sunrise",22.6,0.3,5.2,0.0,"Carbs",310.0],["C2O - Watermelon Wave Infusions",25.8,0.3,5.8,0.0,"Beverages",310.0],["C2O - Coconut Water with Pulp",41.7,0.8,9.2,0.0,"Beverages",120.0]]`);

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
