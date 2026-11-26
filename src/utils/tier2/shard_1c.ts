import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["1% chocolate milk",64.0,3.2,10.4,1.0,"Dairy",100.0],["1% Chocolate milk beverage",64.0,3.2,10.4,1.0,"Dairy",100.0],["1 Choco + 1 croissant bridor",403.0,6.6,44.0,22.0,"Carbs",100.0],["1 cuisse de poulet",165.0,21.0,0.5,8.8,"Protein",100.0],["1 cuisse de canard bio",180.0,20.0,0.0,11.0,"Carbs",100.0],["1 cuisse de canard",156.0,21.0,0.0,8.2,"Carbs",100.0]]`);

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
