import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Bdkfk",388.0,6.0,12.0,2.0,"Carbs",100.0],["BD - Dates Molasses",308.0,1.0,75.0,0.2,"Carbs",100.0],["Bédouin - Labneh",163.6,9.1,14.5,8.2,"Carbs",55.0],["BDG+, Bretagne Desserts - Galettes Pur Beurre",488.0,4.7,73.7,19.2,"Snacks",19.0],["Büdner Bergkäse rezent",401.0,0.0,0.0,33.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
