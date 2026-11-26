import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["75% vegetable oil margarine",700.0,1.0,0.0,80.0,"Vegetables",100.0],["751 Smokehouse - Black Forest Ham - Sliced",171.4,14.3,0.0,11.4,"Carbs",70.0],["75% fondente con fave di cacao",522.0,9.3,22.8,46.7,"Carbs",100.0],["751 Smokehouse - Bacon: Double Smoked, Sugar-free",380.0,16.0,0.0,34.0,"Carbs",50.0]]`);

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
