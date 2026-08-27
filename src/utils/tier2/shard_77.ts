import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["77 Heritage - Jus de pomme frais",48.0,0.2,11.2,0.0,"Carbs",100.0],["77 Heritage - Limonade du verger",40.0,0.0,8.0,0.0,"Carbs",100.0],["77 lemonade",39.4,0.0,8.5,0.0,"Carbs",100.0],["7 7 boisson pétillante",39.4,0.0,8.5,0.0,"Carbs",100.0],["77 heritage - Half&Half limonade and iced tea",24.0,0.0,5.6,0.0,"Beverages",250.0],["777 - Spicy Ginger Pickle",200.0,0.0,30.0,10.0,"Carbs",10.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
