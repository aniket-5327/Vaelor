import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Z’s - Cilantro Lime Hummis",100.0,3.0,10.0,50.0,"Carbs",57.0],["Zsírszegény joghurt",32.0,3.9,3.8,0.1,"Dairy",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
