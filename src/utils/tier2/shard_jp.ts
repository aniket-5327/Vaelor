import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["JP. Chenet - Merlot",77.0,0.0,0.0,0.0,"Carbs",187.0],["Jp Vegan Protein",157.0,75.0,7.0,6.9,"Protein",100.0],["Jp nutrition - Cream of rice",344.0,7.2,76.0,0.8,"Dairy",25.0],["J. Pocoví - Carne Picada Vacuno",126.0,17.0,1.0,5.7,"Carbs",100.0],["J.P. Chenet - Cabernet-Syrah 2014",82.1,0.1,2.6,0.0,"Beverages",250.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
