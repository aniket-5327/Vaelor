import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["3 Angry Cats - Black Cat BBQ Sauce",133.3,0.0,30.0,0.3,"Carbs",30.0],["3A - Handmade Celery Shrimp Pork Wonton",188.2,11.8,11.8,11.8,"Protein",85.0,28.3],["3A - Handmade Shrimp & Pork Dumpling",152.9,9.4,21.2,3.5,"Protein",85.0,28.3],["3A Food Products - Handmade Shrimp And Pork Wonton",152.9,10.6,15.3,5.3,"Protein",85.0,28.3],["3 andouillettes supérieures",179.0,19.0,1.4,11.0,"Carbs",100.0],["3 andouillette aux herbes",229.0,18.0,1.0,17.0,"Carbs",100.0],["3 andouillettes aux herbes pur porc",229.0,18.0,1.0,17.0,"Carbs",100.0],["3 agrumes",47.0,0.5,10.7,0.5,"Carbs",150.0]]`);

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
