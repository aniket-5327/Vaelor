import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["N°4 Herbe de Provence",340.0,27.0,5.0,24.0,"Carbs",100.0],["N47 - Black pearl sweet-waxy corn on the cob",190.0,4.0,37.0,3.0,"Snacks",150.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
