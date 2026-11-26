import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["LKK Chilli Oil With Dried Shrimp & Bl;ack Beans",496.0,9.2,6.6,47.0,"Protein",100.0],["Lökkö - La Kombu",400.0,0.0,6.7,33.3,"Carbs",100.0],["Ülker - Kat kat tat",535.0,5.2,55.8,31.9,"Carbs",100.0],["LKBI DISTRIBUTEUR - Saucisse cocktail",266.0,15.0,0.0,23.0,"Carbs",100.0]]`);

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
