import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["5 Doony's Sucre",419.0,6.1,44.0,24.0,"Snacks",100.0],["5 donuts choco/noisettes",412.0,5.5,49.0,21.0,"Fats & Nuts",100.0],["5 double chocolate chip cookies",461.0,5.8,61.6,20.6,"Snacks",100.0],["5 Dejeunettes",218.0,7.2,44.0,1.1,"Carbs",100.0]]`);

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
