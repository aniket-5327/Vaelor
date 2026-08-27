import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Jägermeister - Jäegermeister",377.4,2.3,42.9,2.3,"Carbs",100.0],["Jägersauce",35.0,1.3,6.9,0.2,"Carbs",100.0],["Jäger Sauce",29.0,0.7,5.4,0.4,"Carbs",100.0],["Jägersauce mit champignons",17.0,0.6,3.1,0.5,"Carbs",100.0],["J. García Carrión - Salmorejo",87.0,0.6,8.0,5.5,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
