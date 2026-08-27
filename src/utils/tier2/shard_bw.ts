import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Bwfo - Aleppo Pepper Chilli Flakes",174.6,0.7,4.0,16.8,"Carbs",100.0],["BWFO - Hemp seeds",598.0,32.4,3.5,45.5,"Fats & Nuts",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
