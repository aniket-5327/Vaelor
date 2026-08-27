import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Vöner - Original sliced",223.0,28.0,4.0,11.0,"Carbs",100.0],["VNDL - Clean greens",28.7,2.5,4.1,0.0,"Carbs",122.0],["V ÉNERGY - V energy",21.0,0.0,4.7,0.0,"Beverages",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
