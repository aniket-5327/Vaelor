import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Jp nutrition - Cream of rice",344.0,7.2,76.0,0.8,"Dairy",25.0],["J. Pocoví - Carne Picada Vacuno",126.0,17.0,1.0,5.7,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
