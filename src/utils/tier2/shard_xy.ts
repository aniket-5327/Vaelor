import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Xylitol",240.0,0.0,100.0,0.0,"Carbs",100.0],["Xyngular - Complete collagen",267.9,80.4,0.0,0.0,"Carbs",11.0],["xy - warheads",344.8,0.0,82.8,0.0,"Carbs",29.0],["XyloSweet",300.0,0.0,100.0,0.0,"Snacks",100.0],["XyloBurst - Chewing Gum - Bubble Gum",133.3,0.0,1.0,0.0,"Snacks",100.0],["Xylit Dental chewing gum",166.0,0.0,66.0,1.0,"Carbs",100.0],["Xylit Dental Kaugummi",160.0,0.0,68.0,0.0,"Carbs",100.0],["Xylit",240.0,0.0,100.0,0.0,"Carbs",100.0],["xylitol oral care",154.0,0.0,10.0,0.0,"Carbs",100.0],["Xylit24",147.0,0.0,61.0,0.0,"Snacks",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
