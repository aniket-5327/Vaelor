import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["5-hour Energy",7.0,0.0,0.0,0.0,"Carbs",100.0],["5-hour ENERGY Extra Strength",0.0,0.0,0.0,0.0,"Beverages",57.1],["5-hour Energy raisin",0.0,0.0,0.0,0.0,"Carbs",100.0],["5-hour energy - arôme pêche mangue",0.0,0.0,0.0,0.0,"Beverages",57.0],["5 hour energy extra strength blue raspberry single",0.0,0.0,0.0,0.0,"Fruits",100.0],["5 hour Energy",8.8,0.0,0.0,0.0,"Carbs",100.0],["5htp",0.0,0.0,0.0,0.0,"Carbs",100.0],["5 Honey Roast Scottish Ham Slices",137.0,23.0,3.3,3.4,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
