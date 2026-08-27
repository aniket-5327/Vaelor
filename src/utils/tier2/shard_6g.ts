import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["6-grain bread",293.1,8.6,51.7,5.2,"Carbs",100.0],["6 gros oeufs bio extra frais",0.0,0.0,0.0,0.0,"Protein",100.0],["6 godiveaux sans colorant",185.0,12.0,4.8,13.0,"Carbs",100.0],["6 galettes bretonnes",169.0,5.8,31.2,1.4,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
