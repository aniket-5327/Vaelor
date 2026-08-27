import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["K2Nutrition - BCAA",301.0,56.1,7.8,0.5,"Fats & Nuts",14.0],["K2 nutrition - 100% isolat native",380.0,88.0,3.7,2.2,"Fats & Nuts",30.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
