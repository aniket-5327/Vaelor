import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["GP Charlotte fraise",196.0,1.9,19.0,12.0,"Carbs",100.0],["GPN - Whey Protein",393.9,75.8,12.1,6.1,"Protein",33.0],["Gü - Pâte à tartiner Gu",619.0,5.9,41.0,47.0,"Carbs",100.0],["GP - Queso Edam Aleman",314.0,26.0,0.5,23.0,"Carbs",100.0]]`);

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
