import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["Όλυμπος - Στραγγιστό γιαούρτι 2%",36.0,4.8,2.0,1.0,"Carbs",200.0],["Родна стряха - Кисело краве млѣко 2%",48.0,3.2,4.2,2.0,"Dairy",100.0],["Вкусвилл - Айран 2%",32.4,1.4,2.2,2.0,"Carbs",100.0]]`);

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
