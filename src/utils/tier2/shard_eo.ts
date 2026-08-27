import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["eooklES BlSeUlTS",120.0,2.0,18.0,5.0,"Snacks",100.0],["Eori",6.0,7.4,45.6,43.2,"Carbs",100.0],["Eυ - Olives vertes",138.0,1.0,1.7,13.4,"Fats & Nuts",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
