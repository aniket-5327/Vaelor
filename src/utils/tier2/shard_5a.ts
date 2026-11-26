import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["5 aiguillettes de poulet plein champ",109.0,24.0,0.0,1.4,"Carbs",100.0],["5 aiguillettes poulet plein champ",138.0,20.0,1.1,5.7,"Carbs",100.0],["5 aiguillettes poulet",138.0,20.0,1.1,5.7,"Carbs",100.0],["5 aiguillettes",109.0,24.0,0.0,1.4,"Carbs",100.0]]`);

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
