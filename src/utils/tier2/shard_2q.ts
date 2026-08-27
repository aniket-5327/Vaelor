import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["2 queues de langouste blanche crues",85.0,19.0,0.5,0.7,"Carbs",100.0],["2 Quiches cheddar moutarde à l'ancienne",271.0,9.5,13.0,20.0,"Fast Food / Rest.",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
