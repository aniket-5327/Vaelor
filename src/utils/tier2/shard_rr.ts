import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["R. Rrookvlees L.Gez",113.0,21.1,0.2,3.1,"Carbs",100.0],["Rørosmeieriet - Hushållsost",337.0,25.0,0.0,26.0,"Carbs",100.0],["R&R, Sans marque - Ravioli à la sauce tomate",73.0,3.0,11.8,1.2,"Protein",400.0]]`);

export const SHARD: NIFood[] = RAW.map(t => {
  const food: NIFood = {
    name: t[0],
    cal: t[1],
    pro: t[2],
    carb: t[3],
    fat: t[4],
    category: t[5],
    gramsPerServing: t[6]
  };
  if (t[7] !== undefined && t[7] > 0) {
    food.gramsPerPiece = t[7];
  }
  return food;
});
