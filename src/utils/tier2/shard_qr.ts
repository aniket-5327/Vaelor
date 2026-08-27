import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Q-Rapha - Korean BBQ Marinade",236.4,0.0,54.5,0.0,"Carbs",11.0],["Qrsini - Dried Turkish Figs",300.0,2.5,70.0,0.0,"Carbs",40.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
