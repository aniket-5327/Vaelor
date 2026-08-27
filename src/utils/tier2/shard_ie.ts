import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["I eria - baby corn",25.0,1.4,3.6,0.0,"Carbs",140.0],["I eat my greens - Carrot sweet potato with tumeric soup",39.2,0.4,4.7,2.4,"Snacks",255.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
