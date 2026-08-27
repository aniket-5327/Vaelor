import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["48 Lazy M - Original Beef Jerky",296.4,39.0,17.4,7.5,"Protein",25.0],["48 escargots de bourgogne sauvage",346.0,10.0,1.9,33.0,"Carbs",100.0],["48 Casse-croûtes, 350 Grammes, Marque BN",394.0,7.1,79.1,4.9,"Carbs",100.0],["48 petits fours mirlitons",414.0,7.0,39.0,25.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
