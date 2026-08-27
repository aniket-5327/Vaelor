import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["2x steack a griller",154.0,23.0,0.0,1.8,"Beverages",100.0],["2x1/2 haricots verts exra fins d'aucy lot familial",23.0,1.9,1.8,0.3,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
