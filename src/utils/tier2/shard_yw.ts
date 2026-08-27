import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Żywiec Zdrój z Nutą, zero cukru. Napój niegazowany o smaku truskawkowym",0.4,0.0,0.0,0.0,"Beverages",100.0],["Żywiec Zdrój z Nutą, zero cukru. Napój niegazowany o smaku arbuza",0.8,0.0,0.0,0.0,"Beverages",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
