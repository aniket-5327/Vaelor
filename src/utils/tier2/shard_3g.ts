import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["3 Glocken Genuss Pur Kokzieher",352.0,12.0,71.0,1.5,"Carbs",100.0],["3 galettes de blé noir",169.0,5.8,31.0,1.6,"Carbs",100.0],["3 graines au lait de chèvre",90.0,3.7,6.6,4.7,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
