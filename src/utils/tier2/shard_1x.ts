import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["1x Lidl 01.25, 2x Lidl 01.25, Lidl, XXL Lidl - Erdbeeren",35.0,0.7,5.4,0.4,"Beverages",100.0],["1x Lidl 06.23, Alesto - Haselnusskerne, Naturbelassen",667.0,15.0,5.0,62.9,"Beverages",100.0],["1 x 1 minis - Mini Premium Bananen",27.0,0.3,6.8,0.1,"Carbs",30.0],["1X2 Quen.volail.trad.mack,",177.0,4.0,13.7,11.7,"Carbs",100.0]]`);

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
