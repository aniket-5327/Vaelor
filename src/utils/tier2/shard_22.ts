import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["22 Grains & Seeds",262.5,11.2,43.8,4.4,"Fats & Nuts",100.0],["220 volt",44.0,0.0,10.0,44.0,"Carbs",100.0],["220 volt Energy Drink",45.0,0.4,10.4,0.1,"Beverages",100.0],["226ers - Race day italian taste, salty trail",338.5,7.3,52.6,10.8,"Carbs",100.0],["220398",365.0,15.0,2.0,33.0,"Carbs",100.0],["221 - TABOULET",165.0,3.4,20.0,8.0,"Carbs",221.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
