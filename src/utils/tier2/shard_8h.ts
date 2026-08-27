import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["8 hamburger buns",256.0,9.3,48.8,3.5,"Beverages",43.0],["8 hot dog buns",256.0,7.0,48.8,3.5,"Beverages",43.0],["8 honey & oat brain burger buns",261.0,10.9,43.5,5.4,"Beverages",46.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
