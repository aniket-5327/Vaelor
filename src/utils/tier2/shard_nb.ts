import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number];

const RAW: RawTuple[] = JSON.parse(`[["Nbpure - Daily Multi Fiber",381.7,0.0,95.4,0.0,"Carbs",5.2],["N - Black-Forest-ham",90.9,18.2,0.0,1.8,"Carbs",55.0],["Nbn - Orchard Valley Harvest Cocoa Dusted Peanuts",551.7,13.8,51.7,34.5,"Fats & Nuts",29.0]]`);

export const SHARD: NIFood[] = RAW.map(t => ({
  name: t[0],
  cal: t[1],
  pro: t[2],
  carb: t[3],
  fat: t[4],
  category: t[5],
  gramsPerServing: t[6]
}));
