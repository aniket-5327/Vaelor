import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["5% Nutrition - Strawberry Shortcake Protein Shake",370.4,77.2,3.1,7.7,"Protein",32.4],["5% Nutrition Kill It",0.0,0.0,0.0,0.0,"Fats & Nuts",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
