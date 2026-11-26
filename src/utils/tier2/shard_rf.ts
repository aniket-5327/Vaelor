import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["R.Fortin",300.0,5.0,80.0,0.0,"Carbs",100.0],["R&F - Costco Arrachera",141.6,16.8,0.0,8.0,"Carbs",113.4],["R&F - Marinated Skirt Steak",141.6,16.8,0.0,8.0,"Beverages",113.0],["RF - Street Taco Inspired Al Pastor & Pineapple Pork Stick",357.1,28.6,17.9,17.9,"Protein",28.0]]`);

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
