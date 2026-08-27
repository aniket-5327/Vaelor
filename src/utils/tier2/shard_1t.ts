import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["1 tournedos dans le filet",206.0,20.0,0.0,14.0,"Carbs",100.0],["1 to 1 flour blend",368.0,6.6,74.0,1.8,"Carbs",100.0],["1 tranche de foie de veau",135.0,20.0,29.0,4.8,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
