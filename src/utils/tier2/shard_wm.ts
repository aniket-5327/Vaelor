import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Wm Clark - Beans",203.1,9.4,39.1,2.3,"Carbs",100.0],["WM - Sourdough Sandwich Bread",244.9,8.2,46.9,3.1,"Beverages",49.0],["W. Mestemacher Gmbh - Muesli Bread",233.0,6.7,35.0,5.0,"Beverages",60.0],["W. Mestemacher Gmbh - Mestemacher, organic flax seed + chia bread",200.0,4.3,30.0,3.6,"Beverages",70.0],["WM Grocery - Raspberry Jalapeno Jam",277.8,0.0,66.7,0.0,"Fruits",18.0]]`);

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
