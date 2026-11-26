import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 tortini al cioccolato Senza latte e uova",399.0,5.5,57.0,15.0,"Carbs",100.0],["6 tortillas nature",334.0,9.1,52.0,9.6,"Carbs",100.0],["6 tulipes",407.0,5.8,84.8,4.4,"Carbs",100.0],["6 tranche de haut de cuisse de poulet",135.0,20.0,0.0,6.2,"Carbs",100.0],["6 tomates farcies",138.0,5.6,4.3,11.1,"Beverages",100.0]]`);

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
