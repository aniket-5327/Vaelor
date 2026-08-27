import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["37PROTEIN",402.0,37.0,4.0,17.0,"Protein",100.0],["37deux - Bonbons sans sucre avec édulcorant arôme menthe",229.0,0.0,95.3,0.8,"Snacks",100.0],["375G Bledicao Bledina",379.0,2.2,91.0,0.7,"Carbs",100.0],["375G Sables 6 Juin 1944 Biscuiterie Du Contentin",470.0,7.0,69.0,19.0,"Snacks",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
