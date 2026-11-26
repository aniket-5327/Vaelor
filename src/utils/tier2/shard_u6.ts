import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["U - 6 filet de poulet blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 6 fillets de poulet blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 6 cuisses de poulet blanc",198.0,18.0,0.0,14.0,"Protein",100.0],["U - 6 cuisses de poulet",198.0,18.0,0.0,14.0,"Protein",100.0],["U - 6 filets de Poulet jaune",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 6 Filets de poulet",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 6 cuisses de Poulet jaune",212.0,18.0,0.0,14.0,"Protein",100.0],["U - 6 aiguillettes de poulet blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 6 aiguillettes de poulet jaune",104.0,23.0,0.0,1.3,"Protein",100.0],["U - 6 gros oeufs datés du jour de ponte",141.0,12.0,0.7,9.9,"Protein",100.0]]`);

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
