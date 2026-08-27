import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["2 Vegan Croissants",400.0,8.3,44.9,20.1,"Carbs",100.0],["2 véritables andouillettes",220.0,19.0,0.0,16.0,"Carbs",100.0],["2 véritables andouillettes de Troyes",220.0,19.0,0.0,16.0,"Carbs",100.0],["2 véritables andouillettesde Troyes",220.0,19.0,0.0,16.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
