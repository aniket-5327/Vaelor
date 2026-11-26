import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["QLANTINATELY CAT - Pizza Mac & Cheese (XP)",126.2,12.5,11.1,3.5,"Dairy",368.5],["Q - Light ginger beer",36.0,0.0,9.5,0.0,"Beverages",222.0],["Q'licious - Vanilla Protein Pancake Mix",390.0,29.0,53.0,6.0,"Protein",100.0],["QLF - Taste Whey",379.0,74.0,6.3,5.9,"Protein",100.0]]`);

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
