import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Ojh - Steamed Bread",307.0,6.7,69.3,1.3,"Beverages",75.0],["Ojaldras",451.0,8.8,8.8,7.7,"Carbs",100.0],["OJ with Pulp",45.4,2.0,26.0,0.1,"Beverages",240.0],["O! jajo - Jaja Świeże L",139.0,12.5,0.6,9.7,"Protein",100.0],["Ojo De Agua - Beef Entrecôte",138.6,22.0,0.0,5.1,"Protein",200.0],["O'jus citron",27.0,0.5,6.5,0.5,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
