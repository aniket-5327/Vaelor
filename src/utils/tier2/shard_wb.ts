import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["W.B. Mason's - Blizzard Spring Water",0.0,0.0,0.0,0.0,"Beverages",500.0],["WB - Rückenspeck",818.0,1.0,1.0,90.0,"Fats & Nuts",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
