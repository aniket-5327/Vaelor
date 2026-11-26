import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Ihop - Cold Foam Pumpkin Spice Latte Mix",429.0,7.1,75.0,10.7,"Carbs",100.0],["ihop",120.0,0.0,29.0,0.0,"Carbs",30.0],["Ihop - Flavored Syrup",91.7,0.0,22.9,0.0,"Snacks",60.0],["Ihm - Collagen drink",50.0,5.0,2.0,2.5,"Beverages",1.0],["I Heart Macros - Cookie Dough Protein Powder",375.0,71.4,14.3,3.6,"Protein",28.0],["I Heart Keenwah - Quinoa puffs",429.0,17.9,64.3,8.9,"Snacks",28.0]]`);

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
