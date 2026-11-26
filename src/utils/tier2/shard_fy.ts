import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Fynd - Wizz Fizz",373.1,0.0,91.1,0.0,"Carbs",18.0],["Fyffes Bananas - Banana, Organic, 94011",90.5,1.1,19.7,0.2,"Beverages",100.0],["Fynbo Gelée Pomme Sureau (Noz)",267.0,0.5,65.0,0.5,"Carbs",100.0],["Fyllda - Kycklingben Kryddade",130.0,18.0,0.5,6.2,"Carbs",100.0],["fyffes - Bananen",90.5,1.1,19.7,0.2,"Beverages",100.0]]`);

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
