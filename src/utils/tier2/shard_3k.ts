import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["3 Korochki - Croutons Bacon Flavored",400.0,10.0,63.3,10.0,"Carbs",30.0],["3 Korn Bread - ThriftyFoods",253.3,10.7,38.7,8.0,"Carbs",75.0],["3K Protein Müsli Schoko-Nuss",424.0,0.0,0.0,16.0,"Protein",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
