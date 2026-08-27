import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["YL Vytalyte Drops",70.5,0.1,24.9,0.4,"Carbs",100.0],["YL - Gourmet",199.0,20.2,4.6,5.2,"Carbs",65.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
