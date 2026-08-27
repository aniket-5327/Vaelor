import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["3-way Cook franchement fries",135.0,2.1,23.0,3.0,"Fast Food / Rest.",100.0],["3Wahl, Penny - Champignons",19.0,2.1,0.2,0.4,"Beverages",100.0],["3.wahl Champignons",18.0,2.1,0.5,0.5,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
