import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Z2 - Energy Gel Pitaya",250.0,0.0,62.5,0.0,"Carbs",40.0],["Z2 - Carb Iced Cofee",250.0,0.0,62.5,0.0,"Carbs",40.0],["Z2 - Gel Z2 - Sabor Pitaya",255.0,0.0,62.5,0.0,"Carbs",40.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
