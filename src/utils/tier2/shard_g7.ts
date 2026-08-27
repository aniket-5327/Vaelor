import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["G7 designer - Bar peanut caramel",375.0,31.1,30.0,16.7,"Fats & Nuts",100.0],["G7 - Coffeemix 3in1 Instant Coffee",388.9,6.2,75.0,12.5,"Beverages",16.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
