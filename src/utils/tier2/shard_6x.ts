import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["6x aiguillettes de poulettes",440.0,23.0,0.0,1.3,"Carbs",100.0],["6X33CL7UP ZERO CAN SLEEK",0.1,0.0,0.0,0.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
