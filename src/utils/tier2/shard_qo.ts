import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Q organics - strawberry vanilla granola",403.5,8.8,70.2,14.0,"Fruits",57.0],["Q organics - light brown sugar",375.0,0.0,100.0,0.0,"Snacks",8.0],["Q organics - mango chunks",58.0,0.7,15.2,0.4,"Beverages",138.0],["Qorma",770.0,9.0,61.0,8.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
