import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["5KG Creme Patissiere a Chaud Moench",350.0,0.5,87.0,0.0,"Carbs",100.0],["5KG Seau Moutarde Dijon",149.0,7.2,3.2,11.5,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
