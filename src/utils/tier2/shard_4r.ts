import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["4 rebanadas pan 100% integral trigo",245.1,10.8,43.9,0.4,"Carbs",100.0],["4 rostis burgers",195.0,6.7,15.0,12.0,"Fast Food / Rest.",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
