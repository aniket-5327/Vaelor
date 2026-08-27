import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["MQWI - Salmon (Tuscan Herb Atlantic)",221.2,19.5,1.8,15.0,"Protein",113.0],["MQWI - Smoked Salmon",309.7,20.4,0.0,24.8,"Protein",113.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
