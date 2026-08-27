import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["BX - Tri Tip Steak",169.6,20.5,0.0,9.8,"Beverages",112.0],["BX - Tip Steak",151.8,20.5,0.0,7.1,"Beverages",112.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
