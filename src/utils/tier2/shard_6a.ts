import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 andouillettes aux herbes (pur porc)",229.0,18.0,1.0,17.0,"Carbs",100.0],["6 aiguillettes de poulet blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["6 aiguillettes de pouleut blanc",104.0,23.0,0.0,1.3,"Carbs",100.0],["6 aiguillettes de poulet jaune",104.0,23.0,0.0,1.3,"Protein",100.0],["6 aiguillettes poulet jaune",104.0,23.0,0.0,1.3,"Protein",100.0],["6 Aiguilettes de poulet jaune",103.7,23.0,0.0,1.3,"Protein",100.0],["6 authentic french rolls",248.0,7.2,52.2,1.0,"Beverages",50.0],["6 andouillettes table campagnarde",222.0,19.0,0.5,16.0,"Carbs",100.0]]`);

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
