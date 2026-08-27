import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["D - Ketchup Potato Chips",540.0,6.0,54.0,34.0,"Beverages",50.0],["Dksskdi",1.0,1.0,1.0,1.0,"Carbs",100.0],["DK-Deutschland GmbH - Danbo 45 % (Käse)",321.0,23.0,0.1,25.0,"Carbs",100.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
