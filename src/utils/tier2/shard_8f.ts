import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["8 Flavor Gummi Bears - Albanede",307.7,5.1,69.2,0.0,"Carbs",39.0],["8 farcis de poulet légumes",790.0,16.0,0.0,14.0,"Carbs",100.0],["8 feuilletés champignons",279.0,4.5,24.0,18.0,"Carbs",100.0],["8 feuilletés viande",301.0,6.6,25.0,19.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
