import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["ZzzQuil - Vicks ZzzQuil",714.3,0.0,57.1,0.0,"Carbs",100.0],["Zézette La Belle Époque - Les langues d'oc",483.0,6.8,67.0,20.9,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
