import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["5th Season - Freeze-Dried Sensational Strawberries",312.5,12.5,62.5,0.0,"Carbs",8.0],["5th Season - Freeze Dried Mango and Strawberries",285.7,7.1,71.4,0.0,"Fruits",14.0],["5 to go - Five to go",180.0,2.6,19.0,9.6,"Carbs",40.0],["5T Eistee",19.0,0.0,4.8,0.0,"Beverages",100.0],["5 tranches de jambon fumee avec couennes",171.0,25.2,1.1,7.3,"Carbs",100.0]]`);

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
