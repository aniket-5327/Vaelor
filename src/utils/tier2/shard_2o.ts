import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["2 ore senza fame",515.0,13.0,28.0,37.0,"Carbs",100.0],["2 oreilles superieures cuite au bouillon",161.0,18.7,0.8,9.2,"Carbs",100.0],["2 oreilles supérieures cuites au bouillon VPF 0,368kg",161.0,18.7,0.8,9.2,"Carbs",100.0]]`);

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
