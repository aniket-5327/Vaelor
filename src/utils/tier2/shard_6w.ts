import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["6 wraps",293.0,9.1,47.8,6.0,"Carbs",100.0],["6 whole wheat rolls",226.0,7.1,45.2,0.0,"Beverages",42.0],["6 wraps blé complet",289.0,9.3,46.0,6.0,"Beverages",100.0],["6 White Morning Rolls",258.0,10.3,49.8,1.5,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
