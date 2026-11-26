import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 authentic french petits pains",248.0,7.2,52.2,1.0,"Beverages",50.0],["4 Acient grain muffins",303.0,10.7,49.4,5.2,"Carbs",100.0],["4 active electolytes",160.0,0.0,40.0,0.0,"Carbs",100.0],["4 andouillettes au canard",172.0,24.6,0.1,8.2,"Carbs",100.0],["4 Andouillettes Pur Porc",212.0,15.0,0.5,17.0,"Carbs",100.0],["4 Avocats",205.0,1.6,0.8,20.6,"Beverages",100.0]]`);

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
