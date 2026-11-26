import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["4 Ore senza fame",443.9,15.0,41.2,22.6,"Carbs",100.0],["4 oz split lobster tail",80.0,17.0,0.0,0.9,"Carbs",113.4],["4 Oranais abricots",338.0,27.0,16.0,16.0,"Carbs",100.0],["4 oeufs de poules élevées au sol",1.0,1.0,1.0,1.0,"Protein",100.0]]`);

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
