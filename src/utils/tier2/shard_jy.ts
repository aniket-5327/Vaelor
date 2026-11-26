import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Jyoti Indian Cuisine - Jyoti Natural Foods, Punjabi Chhole",141.0,4.7,16.4,7.0,"Carbs",128.0],["JYK - Kimchi",50.0,1.8,7.1,0.9,"Carbs",100.0],["Jyothi - Mixed Snack",392.9,10.7,28.6,25.0,"Snacks",28.0],["Jym - Pro Protein",388.9,66.7,11.1,8.3,"Protein",36.0],["Jym Greens",172.4,13.8,27.6,0.0,"Carbs",14.5],["Jyc Enterprise Inc. - Vegetable Egg Roll",186.8,4.4,27.5,6.6,"Protein",91.0],["J’y - Brochette dinde marinée thym citron",143.0,21.8,0.8,5.9,"Carbs",100.0]]`);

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
