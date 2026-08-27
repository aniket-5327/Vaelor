import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["YQ by Yoplait Strawberry Yogurt-Made with Cultured Ultra-Filtered Milk",81.7,10.0,6.7,1.7,"Dairy",150.0],["YQ by Yoplait Plain Yogurt-Made with Cultured Ultra-Filtered Milk",68.6,11.3,1.3,2.0,"Dairy",150.0],["YQ by Yoplait Lime Yogurt-Made with Cultured Ultra-Filtered Milk",81.7,10.0,6.7,1.7,"Dairy",150.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
