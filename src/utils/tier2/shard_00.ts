import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["0070074575414",67.6,1.4,7.4,3.6,"Carbs",148.0],["0072310001978",1.9,0.0,0.3,0.0,"Carbs",100.0],["00199 - Pineapple Chunks",50.0,0.7,12.9,0.1,"Fruits",140.0]]`);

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
