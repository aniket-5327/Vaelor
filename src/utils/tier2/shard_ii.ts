import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["İçim - Labneh",181.8,3.3,3.3,16.7,"Carbs",30.0],["iicing",0.0,0.0,0.0,0.0,"Carbs",100.0],["Iiorgute integral com morango - Serramar",172.0,6.3,26.0,6.3,"Carbs",170.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
