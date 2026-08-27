import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["L. 2 4 / 4 Choucrout. Garn. WS",84.0,3.7,1.4,6.5,"Carbs",100.0],["L. 2 Lit Frial Promo",900.0,0.0,0.0,100.0,"Fats & Nuts",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
