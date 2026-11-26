import { NIFood } from "../../types";

type RawTuple = [string, number, number, number, number, string, number, number?];

const RAW: RawTuple[] = JSON.parse(`[["6 french rolls",244.0,8.5,47.6,1.2,"Beverages",82.0],["6 fork split wheat english muffins",210.5,8.8,38.6,1.8,"Beverages",57.0],["6 fork split cinnamon raisin english muffins",210.5,7.0,45.6,0.9,"Beverages",57.0],["6 Filets de Poulet Blanc",104.0,23.0,0.0,1.3,"Protein",100.0],["6 filets de poulets",105.0,23.0,0.4,1.3,"Protein",100.0],["6 filet de poulet U bleu blanc coeur",104.0,23.0,0.0,1.3,"Protein",100.0],["6 filets de poulet",104.0,23.0,0.0,1.3,"Protein",100.0],["6 filets de poulet jaune",104.0,23.0,0.0,1.3,"Protein",100.0],["6 free range british chicken drumsticks",174.0,30.1,0.0,6.0,"Protein",100.0],["6 frische Eier aus Freilandhaltung",153.0,13.1,0.6,11.2,"Carbs",100.0]]`);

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
