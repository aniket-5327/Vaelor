import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["6 Vegan cocktail sausages",173.0,13.9,8.3,8.5,"Carbs",100.0],["6 varietà",275.0,22.0,23.3,2.3,"Carbs",100.0],["6 verrines aperitives",166.0,8.0,2.7,13.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
