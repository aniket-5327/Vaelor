import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["U - 3 filets de blanc de poulet",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 3 filets de poulet",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 3 filets de poulet blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 3 filet de poulet blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 3 x Filet de poulet",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 3 filets de poulet jaune",104.0,23.0,0.0,1.3,"Protein",100.0]]`);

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
