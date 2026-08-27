import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Ybarra - Mayonesa ecologica",37.0,1.1,3.0,80.0,"Carbs",100.0],["YBARRA - Aceite Extra Virg",928.6,0.0,0.0,100.0,"Fats & Nuts",100.0],["Ybarra - Salsa suave casera",391.0,0.5,4.6,41.0,"Carbs",100.0],["Ybarra - Vinagre de vino",19.0,0.5,0.5,0.0,"Carbs",100.0],["Ybarra - Brotes de ajo",34.0,1.4,5.9,0.5,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
