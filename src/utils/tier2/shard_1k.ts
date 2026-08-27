import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["1KG Pulpe Ail",135.0,6.0,27.5,0.1,"Beverages",100.0],["1KG240 Cigarette Buhler",240.0,3.0,40.0,7.0,"Snacks",100.0],["1KG Blanc D'oeuf Pâtissier",47.0,11.0,0.8,0.1,"Protein",100.0],["1KG Melange Exotique Happy Nuts",391.0,2.4,69.2,10.8,"Beverages",100.0],["1KG Cafe Plein Tonus 30a70 Rations Moulu P2 Quotidien",1.0,0.2,0.3,0.0,"Carbs",100.0],["1KG Morue Dessalee",70.0,16.8,0.0,0.3,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
