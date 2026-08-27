import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["2u Food - Chicken And Bacon Sub",228.5,17.2,23.6,7.1,"Protein",260.0],["2u Food - Breakfast Wrap",242.6,11.0,26.0,10.0,"Carbs",100.0],["2u Food - Chicken And Bacon Salad",111.0,12.9,1.2,6.0,"Protein",100.0],["2U Foods - Tuna Mayo Pasta",37.9,5.1,0.5,1.7,"Protein",285.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
