import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["6 huevos frescos de gallinas camperas",154.0,12.5,0.7,11.2,"Protein",100.0],["6 hojaldres rellenos de queso de cabra y espinacas",274.0,6.7,25.0,16.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
