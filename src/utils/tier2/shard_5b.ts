import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["5 BAIES",14.0,0.0,55.0,10.0,"Carbs",100.0],["5 barres bio sucrées aux cacahuètes",527.0,18.4,39.6,31.4,"Carbs",100.0],["5 Blüemli",399.0,25.0,0.5,33.0,"Carbs",25.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
