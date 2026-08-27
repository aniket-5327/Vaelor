import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["マルエツ - mチキ",242.0,11.6,17.4,14.0,"Carbs",100.0],["MΕΛΙ ΑΝΘΕΩΝ & ΚΩΝΟΦΟΡΩΝ",337.0,0.2,84.1,0.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
