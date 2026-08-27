import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["F2go - Montreal smoke meat wrap",610.0,1.0,1.0,1.0,"Carbs",100.0],["F2C - Pharma Pure Natural",383.3,86.7,3.3,3.3,"Carbs",30.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
