import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["V11",19.0,0.4,4.2,0.2,"Carbs",100.0],["V1 Pro - Mint Cookie Slamwhich",388.9,66.7,13.9,8.3,"Snacks",36.0],["V1 blanquette de veau",118.0,10.0,5.6,6.1,"Protein",100.0]]`);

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
